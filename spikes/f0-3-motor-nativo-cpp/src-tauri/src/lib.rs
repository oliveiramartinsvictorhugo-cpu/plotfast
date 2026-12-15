//! Backend do Spike F0-3 — casca Tauri 2 do motor nativo C++ (sidecar).
//!
//! Tarefa 5: `start_job` spawna o sidecar, lê o frame binário PFS1 do stdout
//! (ver `native/include/plotfast_frame.h`), confere magic/versão/contagem/
//! checksum e repassa o PAYLOAD CRU ao webview por um `Channel<&[u8]>` — que
//! chega no JS como `ArrayBuffer`, sem JSON (Seção 4). O progresso e o status
//! viajam por um canal JSON separado, para não contaminar os bytes.
//!
//! O ciclo de vida não bloqueia a UI: a leitura dos eventos do processo roda em
//! `tauri::async_runtime::spawn`, e o payload é enviado em blocos à medida que
//! chega do stdout (streaming), então o webview continua respondendo.
//!
//! Tarefa 6: `cancel_job` marca uma flag por `jobId` e encerra o processo com
//! `child.kill()`. A flag faz o loop de leitura descartar qualquer `chunk`/
//! `status` que chegue depois e nunca publicar `Finished` de um job cancelado
//! (resultado de tarefa cancelada nunca é publicado, Seção 4). Alvo: < 1 s.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::ipc::{Channel, InvokeResponseBody};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

/// Layout do frame PFS1 (espelha `native/include/plotfast_frame.h`).
const FRAME_MAGIC: [u8; 4] = *b"PFS1";
const FRAME_VERSION: u32 = 1;
const FRAME_HEADER_BYTES: usize = 32;

/// Estado de um job vivo: o processo sidecar e uma flag de cancelamento
/// compartilhada com o loop de leitura.
struct JobEntry {
    child: CommandChild,
    cancelled: Arc<AtomicBool>,
}

/// Registro dos jobs vivos, por `jobId`. `cancel_job` usa isto para
/// `child.kill()` e para marcar o job como cancelado. Estado gerenciado do Tauri.
#[derive(Default)]
pub struct JobRegistry {
    jobs: Mutex<HashMap<String, JobEntry>>,
}

/// Mensagens de status/progresso enviadas ao frontend por um canal JSON
/// separado do canal binário (o binário carrega só o payload de pontos).
#[derive(Clone, Serialize)]
#[serde(
    rename_all = "camelCase",
    rename_all_fields = "camelCase",
    tag = "event",
    content = "data"
)]
enum JobStatus {
    /// Cabeçalho validado; a UI já sabe quantos pontos virão.
    Started {
        job_id: String,
        n_points: u64,
        byte_count: u64,
        checksum: String, // u64 como string (JSON não tem u64 seguro)
    },
    /// Progresso de geração relatado pelo sidecar (stderr).
    Progress {
        job_id: String,
        produced: u64,
        total: u64,
    },
    /// Todos os bytes do payload foram enviados pelo canal binário.
    Finished {
        job_id: String,
        n_points: u64,
        checksum: String,
    },
    /// Job cancelado: o processo foi encerrado e nenhum resultado é publicado.
    Cancelled { job_id: String },
    /// Falha (sidecar, parsing do frame ou validação).
    Error { job_id: String, message: String },
}

/// Erros de leitura do frame.
#[derive(Debug)]
enum FrameError {
    BadMagic,
    BadVersion(u32),
    InconsistentByteCount { header: u64, expected: u64 },
}

impl std::fmt::Display for FrameError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            FrameError::BadMagic => write!(f, "magic do frame inválido (esperava PFS1)"),
            FrameError::BadVersion(v) => write!(f, "versão de frame não suportada: {v}"),
            FrameError::InconsistentByteCount { header, expected } => write!(
                f,
                "byte_count do cabeçalho ({header}) != n_points*8 ({expected})"
            ),
        }
    }
}

/// Cabeçalho PFS1 já decodificado.
struct FrameHeader {
    n_points: u64,
    byte_count: u64,
    checksum: u64,
}

fn parse_header(buf: &[u8]) -> Result<FrameHeader, FrameError> {
    if buf[0..4] != FRAME_MAGIC {
        return Err(FrameError::BadMagic);
    }
    let version = u32::from_le_bytes(buf[4..8].try_into().unwrap());
    if version != FRAME_VERSION {
        return Err(FrameError::BadVersion(version));
    }
    let n_points = u64::from_le_bytes(buf[8..16].try_into().unwrap());
    let byte_count = u64::from_le_bytes(buf[16..24].try_into().unwrap());
    let checksum = u64::from_le_bytes(buf[24..32].try_into().unwrap());
    if byte_count != n_points.saturating_mul(8) {
        return Err(FrameError::InconsistentByteCount {
            header: byte_count,
            expected: n_points.saturating_mul(8),
        });
    }
    Ok(FrameHeader {
        n_points,
        byte_count,
        checksum,
    })
}

/// FNV-1a 64 bits — mesma fórmula de `pf_job_checksum`/`plotfast_frame.h`.
/// Usado para revalidar o payload recebido (fronteira de confiança, Seção 4).
struct Fnv1a(u64);
impl Fnv1a {
    fn new() -> Self {
        Fnv1a(1469598103934665603)
    }
    fn update(&mut self, bytes: &[u8]) {
        for &b in bytes {
            self.0 ^= b as u64;
            self.0 = self.0.wrapping_mul(1099511628211);
        }
    }
}

/// Leitor de frame por streaming: os blocos do stdout podem fatiar o cabeçalho
/// e o payload em qualquer ponto. Acumula o cabeçalho até 32 bytes, valida-o, e
/// a partir daí trata o resto como payload (checksum incremental + repasse).
/// Isolado aqui para ser testável sem o runtime do Tauri.
struct FrameReader {
    header_buf: Vec<u8>,
    header: Option<FrameHeader>,
    payload_seen: u64,
    hasher: Fnv1a,
}

/// O que o leitor produz ao consumir um bloco de stdout.
enum FramePart {
    /// Cabeçalho acabou de ser validado (contém n_points/byte_count/checksum).
    HeaderReady {
        n_points: u64,
        byte_count: u64,
        checksum: u64,
    },
    /// Bytes de payload a repassar ao webview (fatia do bloco atual).
    Payload(Vec<u8>),
}

impl FrameReader {
    fn new() -> Self {
        FrameReader {
            header_buf: Vec::with_capacity(FRAME_HEADER_BYTES),
            header: None,
            payload_seen: 0,
            hasher: Fnv1a::new(),
        }
    }

    /// Consome um bloco de stdout. Devolve as partes a tratar (no máximo um
    /// `HeaderReady` seguido de um `Payload`), ou um erro de frame.
    fn push(&mut self, mut data: &[u8]) -> Result<Vec<FramePart>, FrameError> {
        let mut out = Vec::new();

        if self.header.is_none() {
            let need = FRAME_HEADER_BYTES - self.header_buf.len();
            let take = need.min(data.len());
            self.header_buf.extend_from_slice(&data[..take]);
            data = &data[take..];
            if self.header_buf.len() == FRAME_HEADER_BYTES {
                let h = parse_header(&self.header_buf)?;
                out.push(FramePart::HeaderReady {
                    n_points: h.n_points,
                    byte_count: h.byte_count,
                    checksum: h.checksum,
                });
                self.header = Some(h);
            }
        }

        if self.header.is_some() && !data.is_empty() {
            self.hasher.update(data);
            self.payload_seen += data.len() as u64;
            out.push(FramePart::Payload(data.to_vec()));
        }

        Ok(out)
    }

    /// Validação final: contagem e checksum batem com o cabeçalho?
    fn verify(&self) -> Option<(bool, bool, &FrameHeader)> {
        self.header.as_ref().map(|h| {
            let ok_count = self.payload_seen == h.byte_count;
            let ok_sum = self.hasher.0 == h.checksum;
            (ok_count, ok_sum, h)
        })
    }
}

/// Lê uma linha de controle do stderr e emite o status correspondente.
/// Formatos: "progress <feitos> <total>", "done <n> <checksum>",
/// "error <msg>", "version <...>".
fn handle_stderr_line(line: &str, job_id: &str, status: &Channel<JobStatus>) {
    let mut parts = line.split_whitespace();
    match parts.next() {
        Some("progress") => {
            if let (Some(p), Some(t)) = (parts.next(), parts.next()) {
                if let (Ok(produced), Ok(total)) = (p.parse::<u64>(), t.parse::<u64>()) {
                    let _ = status.send(JobStatus::Progress {
                        job_id: job_id.to_string(),
                        produced,
                        total,
                    });
                }
            }
        }
        Some("error") => {
            let msg: String = line.strip_prefix("error ").unwrap_or(line).to_string();
            let _ = status.send(JobStatus::Error {
                job_id: job_id.to_string(),
                message: format!("sidecar: {msg}"),
            });
        }
        // "version" e "done" não precisam de ação aqui: o "done" real da UI é
        // emitido quando terminamos de repassar o payload pelo canal binário.
        _ => {}
    }
}

/// Inicia um job: spawna o sidecar, lê o frame PFS1 e repassa o payload ao
/// webview como `ArrayBuffer` (canal binário), com progresso/status no canal
/// JSON. Retorna assim que o processo é spawnado; o resto é assíncrono.
#[tauri::command]
async fn start_job(
    app: AppHandle,
    registry: State<'_, JobRegistry>,
    job_id: String,
    n_points: u64,
    seed: u64,
    on_data: Channel<InvokeResponseBody>,
    on_status: Channel<JobStatus>,
) -> Result<(), String> {
    let sidecar = app
        .shell()
        .sidecar("plotfast-sidecar")
        .map_err(|e| format!("não achei o sidecar: {e}"))?
        .args([n_points.to_string(), seed.to_string()])
        // ESSENCIAL: sem isto o plugin shell lê o stdout POR LINHAS (quebra em
        // '\n' e descarta o byte), o que corrompe e trunca o payload binário.
        // `set_raw_out` entrega blocos crus de bytes. (plugin shell: raw_out.)
        .set_raw_out(true);

    let (mut rx, child) = sidecar
        .spawn()
        .map_err(|e| format!("falha ao spawnar o sidecar: {e}"))?;

    // Flag de cancelamento compartilhada com o loop de leitura. `cancel_job`
    // seta isto antes (ou junto de) `child.kill()`; o loop para de repassar
    // dados/status e nunca publica `Finished` de um job cancelado.
    let cancelled = Arc::new(AtomicBool::new(false));

    registry.jobs.lock().unwrap().insert(
        job_id.clone(),
        JobEntry {
            child,
            cancelled: cancelled.clone(),
        },
    );

    let app_handle = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut reader = FrameReader::new();

        while let Some(event) = rx.recv().await {
            // Resultado de job cancelado nunca é publicado: assim que a flag
            // está marcada, paramos de repassar qualquer coisa à UI.
            if cancelled.load(Ordering::SeqCst) {
                break;
            }

            match event {
                CommandEvent::Stdout(bytes) => match reader.push(&bytes) {
                    Ok(parts) => {
                        let mut send_failed = false;
                        for part in parts {
                            // Rechecagem: o cancelamento pode chegar no meio dos
                            // blocos de um mesmo evento.
                            if cancelled.load(Ordering::SeqCst) {
                                send_failed = true;
                                break;
                            }
                            match part {
                                FramePart::HeaderReady {
                                    n_points,
                                    byte_count,
                                    checksum,
                                } => {
                                    let _ = on_status.send(JobStatus::Started {
                                        job_id: job_id.clone(),
                                        n_points,
                                        byte_count,
                                        checksum: checksum.to_string(),
                                    });
                                }
                                // Raw => chega no JS como ArrayBuffer, sem JSON (Seção 4).
                                FramePart::Payload(chunk) => {
                                    if on_data.send(InvokeResponseBody::Raw(chunk)).is_err() {
                                        send_failed = true;
                                        break;
                                    }
                                }
                            }
                        }
                        if send_failed {
                            break; // webview sumiu ou job cancelado
                        }
                    }
                    Err(e) => {
                        let _ = on_status.send(JobStatus::Error {
                            job_id: job_id.clone(),
                            message: e.to_string(),
                        });
                        break;
                    }
                },
                CommandEvent::Stderr(bytes) => {
                    let text = String::from_utf8_lossy(&bytes);
                    for line in text.lines() {
                        handle_stderr_line(line, &job_id, &on_status);
                    }
                }
                CommandEvent::Terminated(payload) => {
                    // Se foi cancelado, não publica nem Finished nem Error de
                    // frame: o cancelamento é o resultado.
                    if cancelled.load(Ordering::SeqCst) {
                        break;
                    }
                    // Confere integridade do que chegou (fronteira de confiança).
                    match reader.verify() {
                        Some((ok_count, ok_sum, h)) => {
                            if ok_count && ok_sum && payload.code == Some(0) {
                                let _ = on_status.send(JobStatus::Finished {
                                    job_id: job_id.clone(),
                                    n_points: h.n_points,
                                    checksum: h.checksum.to_string(),
                                });
                            } else {
                                let _ = on_status.send(JobStatus::Error {
                                    job_id: job_id.clone(),
                                    message: format!(
                                        "frame incompleto/corrompido \
                                         (bytes {}/{}, checksum_ok={ok_sum}, exit={:?})",
                                        reader.payload_seen, h.byte_count, payload.code
                                    ),
                                });
                            }
                        }
                        None => {
                            let _ = on_status.send(JobStatus::Error {
                                job_id: job_id.clone(),
                                message: format!(
                                    "processo encerrou sem frame completo (exit={:?})",
                                    payload.code
                                ),
                            });
                        }
                    }
                    break;
                }
                _ => {}
            }
        }

        // Se o job foi cancelado, publica exatamente um `Cancelled` (a UI
        // encerra o estado "ocupado"). Isso cobre todos os caminhos de `break`
        // acima que viram a flag ligada, sem publicar nenhum dado do job.
        if cancelled.load(Ordering::SeqCst) {
            let _ = on_status.send(JobStatus::Cancelled {
                job_id: job_id.clone(),
            });
        }

        // Limpa o registro: o processo acabou (sucesso, erro ou kill).
        if let Some(reg) = app_handle.try_state::<JobRegistry>() {
            reg.jobs.lock().unwrap().remove(&job_id);
        }
    });

    Ok(())
}

/// Cancela um job: marca a flag (para o loop descartar o que chegar) e encerra
/// o processo sidecar com `child.kill()`. Como `kill()` consome o filho e
/// espera o processo sair, roda num thread bloqueante para `cancel_job`
/// retornar sem travar o runtime. Alvo: idle em < 1 s (Seção 4).
#[tauri::command]
async fn cancel_job(registry: State<'_, JobRegistry>, job_id: String) -> Result<(), String> {
    // Remove e pega a posse do filho (kill consome `self`). Marca cancelado
    // ANTES, para o loop nunca publicar resultado deste job.
    let entry = {
        let mut jobs = registry.jobs.lock().unwrap();
        jobs.remove(&job_id)
    };

    match entry {
        Some(entry) => {
            entry.cancelled.store(true, Ordering::SeqCst);
            // kill() faz send_kill + wait; isola num thread bloqueante.
            tauri::async_runtime::spawn_blocking(move || entry.child.kill())
                .await
                .map_err(|e| format!("falha ao aguardar o kill: {e}"))?
                .map_err(|e| format!("falha ao encerrar o sidecar: {e}"))?;
            Ok(())
        }
        // Job já terminou/limpou: cancelar é no-op idempotente.
        None => Ok(()),
    }
}

/// Modo de medição (Tarefa 7): o frontend pergunta se deve rodar o benchmark
/// automático ao abrir a janela. Ligado por `PLOTFAST_AUTOBENCH`, sem depender
/// de query/hash na URL. Espelha o padrão do Spike F0-1.
#[tauri::command]
fn bench_requested() -> bool {
    std::env::var("PLOTFAST_AUTOBENCH").is_ok()
}

/// Grava o JSON do benchmark medido no WebView2 em `bench/<name>.json`, na raiz
/// do spike. Usado pela Tarefa 7 para persistir as medições reais.
#[tauri::command]
fn save_bench(name: String, json: String) -> Result<String, String> {
    // Sanitiza o nome (evita path traversal): só letras, dígitos, '-' e '_'.
    let safe: String = name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if safe.is_empty() {
        return Err("nome de arquivo inválido".into());
    }
    // Raiz do spike = diretório-pai de `src-tauri` (CARGO_MANIFEST_DIR).
    let manifest = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
    let spike_root = manifest.parent().unwrap_or(manifest);
    let dir = spike_root.join("bench");
    std::fs::create_dir_all(&dir).map_err(|e| format!("criar bench/: {e}"))?;
    let path = dir.join(format!("{safe}.json"));
    std::fs::write(&path, json).map_err(|e| format!("gravar {path:?}: {e}"))?;
    Ok(path.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(JobRegistry::default())
        .invoke_handler(tauri::generate_handler![
            start_job,
            cancel_job,
            bench_requested,
            save_bench
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar a aplicação Tauri");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_header(n_points: u64, checksum: u64) -> Vec<u8> {
        let mut h = Vec::new();
        h.extend_from_slice(&FRAME_MAGIC);
        h.extend_from_slice(&FRAME_VERSION.to_le_bytes());
        h.extend_from_slice(&n_points.to_le_bytes());
        h.extend_from_slice(&(n_points * 8).to_le_bytes());
        h.extend_from_slice(&checksum.to_le_bytes());
        h
    }

    #[test]
    fn parse_header_valido() {
        let buf = make_header(1_000_000, 0xDEADBEEF);
        let h = parse_header(&buf).expect("cabeçalho válido");
        assert_eq!(h.n_points, 1_000_000);
        assert_eq!(h.byte_count, 8_000_000);
        assert_eq!(h.checksum, 0xDEADBEEF);
    }

    #[test]
    fn parse_header_magic_errado() {
        let mut buf = make_header(10, 1);
        buf[0] = b'X';
        assert!(matches!(parse_header(&buf), Err(FrameError::BadMagic)));
    }

    #[test]
    fn parse_header_versao_errada() {
        let mut buf = make_header(10, 1);
        buf[4] = 9; // versão 9
        assert!(matches!(parse_header(&buf), Err(FrameError::BadVersion(9))));
    }

    #[test]
    fn parse_header_byte_count_inconsistente() {
        let mut buf = make_header(10, 1);
        // Corrompe byte_count (offset 16) para não bater com n*8.
        buf[16] = 0xFF;
        assert!(matches!(
            parse_header(&buf),
            Err(FrameError::InconsistentByteCount { .. })
        ));
    }

    /// Monta um frame PFS1 completo (cabeçalho + payload) com checksum correto.
    fn make_frame(payload: &[u8]) -> Vec<u8> {
        let mut sum = Fnv1a::new();
        sum.update(payload);
        let n_points = (payload.len() / 8) as u64;
        let mut frame = make_header(n_points, sum.0);
        // corrige o checksum do cabeçalho (make_header usa o passado)
        frame[24..32].copy_from_slice(&sum.0.to_le_bytes());
        frame.extend_from_slice(payload);
        frame
    }

    #[test]
    fn frame_reader_reassembla_com_cabecalho_e_payload_fatiados() {
        // Payload de 40 doubles (320 bytes) com conteúdo arbitrário.
        let mut payload = Vec::new();
        for i in 0..40u64 {
            payload.extend_from_slice(&(i as f64 * 1.5).to_le_bytes());
        }
        let frame = make_frame(&payload);

        // Alimenta em blocos pequenos e irregulares, cortando no meio do
        // cabeçalho (5) e no meio do payload.
        let chunk_sizes = [5usize, 11, 16, 3, 100, 200, frame.len()];
        let mut reader = FrameReader::new();
        let mut header_seen = false;
        let mut reassembled = Vec::new();
        let mut pos = 0;
        for &sz in &chunk_sizes {
            if pos >= frame.len() {
                break;
            }
            let end = (pos + sz).min(frame.len());
            let parts = reader.push(&frame[pos..end]).expect("sem erro de frame");
            for part in parts {
                match part {
                    FramePart::HeaderReady { n_points, .. } => {
                        header_seen = true;
                        assert_eq!(n_points, 40);
                    }
                    FramePart::Payload(bytes) => reassembled.extend_from_slice(&bytes),
                }
            }
            pos = end;
        }

        assert!(header_seen, "cabeçalho foi validado apesar de fatiado");
        assert_eq!(reassembled, payload, "payload remontado byte a byte");
        let (ok_count, ok_sum, h) = reader.verify().expect("tem cabeçalho");
        assert!(ok_count, "contagem de bytes bate");
        assert!(ok_sum, "checksum incremental bate com o cabeçalho");
        assert_eq!(h.n_points, 40);
    }

    #[test]
    fn frame_reader_detecta_magic_invalido() {
        let mut frame = make_frame(&[0u8; 16]);
        frame[0] = b'Z';
        let mut reader = FrameReader::new();
        assert!(reader.push(&frame).is_err(), "magic inválido vira erro");
    }

    #[test]
    fn fnv1a_reproduz_a_formula_do_frame() {
        // Vetor conhecido: FNV-1a de "" é o offset basis.
        let h = Fnv1a::new();
        assert_eq!(h.0, 1469598103934665603);
        // Um byte 0x00 aplica xor+mul uma vez.
        let mut h2 = Fnv1a::new();
        h2.update(&[0x00]);
        assert_eq!(h2.0, 1469598103934665603u64.wrapping_mul(1099511628211));
    }
}
