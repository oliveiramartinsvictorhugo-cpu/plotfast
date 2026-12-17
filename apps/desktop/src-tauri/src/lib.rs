//! Núcleo Rust do PlotFast Desktop (casca Tauri 2, atrás da ponte PlotFastHost).
//!
//! Tarefa 4 (F1-1): scaffold Tauri com o comando de ponte `ping`. Tarefa 5: o
//! esquema de produção v1 (`schema`), a abertura com WAL + `synchronous=NORMAL`
//! (`project`) e a conexão quente por projeto (`state`). A árvore de metadados,
//! o desfazer/refazer e a recuperação entram nas Tarefas 6–8. O webview nunca
//! fala SQL nem chama `invoke` fora da ponte (requirements.md R2; ADR-0001).

pub mod dataset_import;
pub mod history;
pub mod png_export;
pub mod project;
pub mod recovery;
pub mod schema;
pub mod state;
pub mod tree;

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::ipc::{Channel, InvokeResponseBody};
use tauri::Manager;
use tauri::State;

static FIT_RUNNING: AtomicBool = AtomicBool::new(false);
static FIT_CANCELLED: AtomicBool = AtomicBool::new(false);

/// Encaminha o frame PFF2 ao sidecar Ceres configurado e devolve PFR2 cru.
/// Configure PLOTFAST_FIT_SIDECAR para o executável distribuído junto ao app.
#[tauri::command]
fn execute_fit(
    app: tauri::AppHandle,
    request: tauri::ipc::Request<'_>,
) -> Result<tauri::ipc::Response, String> {
    if FIT_RUNNING
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("já existe um ajuste em execução".into());
    }
    FIT_CANCELLED.store(false, Ordering::SeqCst);
    let _running = FitRunningGuard;
    let tauri::ipc::InvokeBody::Raw(payload) = request.body() else {
        return Err("ajuste exige payload binário PFF2".into());
    };
    if payload.len() < 56 || &payload[..4] != b"PFF2" {
        return Err("payload PFF2 inválido ou truncado".into());
    }
    let name = if cfg!(windows) {
        "plotfast_sidecar.exe"
    } else {
        "plotfast_sidecar"
    };
    let sidecar = if let Some(path) = std::env::var_os("PLOTFAST_FIT_SIDECAR") {
        std::path::PathBuf::from(path)
    } else {
        app.path()
            .resource_dir()
            .ok()
            .map(|path| path.join(name))
            .filter(|path| path.is_file())
            .or_else(|| {
                std::env::current_dir()
                    .ok()
                    .map(|path| path.join("native").join("build").join(name))
                    .filter(|path| path.is_file())
            })
            .or_else(|| {
                std::env::current_exe()
                    .ok()
                    .and_then(|path| path.parent().map(|parent| parent.join(name)))
            })
            .unwrap_or_else(|| std::path::PathBuf::from(name))
    };
    let mut child = std::process::Command::new(&sidecar)
        .arg("--fit-v2")
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .spawn()
        .map_err(|error| {
            format!(
                "não foi possível iniciar sidecar de ajuste '{}': {error}",
                sidecar.display()
            )
        })?;
    use std::io::{Read, Write};
    child
        .stdin
        .take()
        .ok_or_else(|| "stdin do sidecar indisponível".to_string())?
        .write_all(payload)
        .map_err(|error| format!("falha ao enviar payload ao sidecar: {error}"))?;
    // Drain both pipes while the solver writes. Waiting before consuming stdout
    // deadlocks once a residual frame exceeds the operating system pipe buffer.
    let mut stdout = child
        .stdout
        .take()
        .ok_or_else(|| "stdout do sidecar indisponível".to_string())?;
    let stdout_reader = std::thread::spawn(move || {
        let mut bytes = Vec::new();
        stdout.read_to_end(&mut bytes).map(|_| bytes)
    });
    let mut stderr = child
        .stderr
        .take()
        .ok_or_else(|| "stderr do sidecar indisponível".to_string())?;
    let stderr_reader = std::thread::spawn(move || {
        let mut bytes = Vec::new();
        stderr.read_to_end(&mut bytes).map(|_| bytes)
    });
    loop {
        if FIT_CANCELLED.load(Ordering::SeqCst) {
            let _ = child.kill();
            let _ = child.wait();
            let _ = stdout_reader.join();
            let _ = stderr_reader.join();
            return Err("cancelled".into());
        }
        if child
            .try_wait()
            .map_err(|error| format!("falha ao verificar sidecar: {error}"))?
            .is_some()
        {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(25));
    }
    let status = child
        .wait()
        .map_err(|error| format!("falha ao aguardar sidecar: {error}"))?;
    let stdout = stdout_reader
        .join()
        .map_err(|_| "thread de leitura stdout do sidecar falhou".to_string())?
        .map_err(|error| format!("falha ao ler stdout do sidecar: {error}"))?;
    let stderr = stderr_reader
        .join()
        .map_err(|_| "thread de leitura stderr do sidecar falhou".to_string())?
        .map_err(|error| format!("falha ao ler stderr do sidecar: {error}"))?;
    if !status.success() {
        let detail = String::from_utf8_lossy(&stderr);
        return Err(format!(
            "sidecar de ajuste encerrou com {}: {}",
            status,
            detail.trim()
        ));
    }
    if stdout.len() < 12 || &stdout[..4] != b"PFR2" {
        return Err("sidecar retornou frame PFR2 inválido".into());
    }
    Ok(tauri::ipc::Response::new(stdout))
}

struct FitRunningGuard;
impl Drop for FitRunningGuard {
    fn drop(&mut self) {
        FIT_RUNNING.store(false, Ordering::SeqCst);
    }
}

#[tauri::command]
fn cancel_fit() -> bool {
    if FIT_RUNNING.load(Ordering::SeqCst) {
        FIT_CANCELLED.store(true, Ordering::SeqCst);
        true
    } else {
        false
    }
}

// Reexporta as constantes do formato pelo nível raiz do crate (compat).
pub use schema::{PLOTFAST_APPLICATION_ID, PLOTFAST_SCHEMA_VERSION};

/// Teste básico da ponte para confirmar que o webview alcança o núcleo Rust.
#[tauri::command]
fn ping() -> String {
    "pong".to_string()
}

#[tauri::command]
fn open_project(
    state: State<'_, state::ProjectRegistry>,
    path: String,
) -> Result<tree::OpenResult, String> {
    state.open_project(&path).map_err(|error| error.to_string())
}

#[tauri::command]
fn create_project(
    state: State<'_, state::ProjectRegistry>,
    path: String,
) -> Result<tree::OpenResult, String> {
    project::create_new_project(&path)?;
    state
        .open_project(&path)
        .map_err(|error| format!("O projeto foi criado, mas não pôde ser aberto: {error}"))
}

#[tauri::command]
fn close_project(state: State<'_, state::ProjectRegistry>, handle: String) -> Result<(), String> {
    state
        .close_project(&handle)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn project_tree(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
) -> Result<tree::ProjectTree, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| tree::build_tree(conn).map_err(|error| error.to_string()))
}

#[tauri::command]
fn figure_spec(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    figure_id: String,
) -> Result<Option<String>, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| history::figure_spec(conn, &figure_id).map_err(|error| error.to_string()))
}

/// Transmite os bytes do bloco solicitado em um payload IPC cru.
#[tauri::command]
fn read_chunk(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    dataset_id: String,
    chunk_index: i64,
    on_chunk: Channel<InvokeResponseBody>,
) -> Result<usize, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    let bytes = hot
        .with_conn(|conn| tree::read_dataset_chunk(conn, &dataset_id, chunk_index))
        .map_err(|error| error.to_string())?;
    let byte_count = bytes.len();
    on_chunk
        .send(InvokeResponseBody::Raw(bytes))
        .map_err(|error| error.to_string())?;
    Ok(byte_count)
}

#[tauri::command]
fn dataset_cell_edits(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    dataset_id: String,
) -> Result<Vec<history::DatasetCellEdit>, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| {
        history::dataset_cell_edits(conn, &dataset_id).map_err(|error| error.to_string())
    })
}

#[tauri::command]
fn dataset_chunk_row_counts(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    dataset_id: String,
) -> Result<Vec<u32>, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| {
        tree::read_dataset_chunk_row_counts(conn, &dataset_id).map_err(|error| error.to_string())
    })
}

#[tauri::command]
fn begin_text_import(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    session: dataset_import::BeginTextImportSession,
) -> Result<(), String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() {
        return Err("projeto está somente leitura".into());
    }
    hot.with_conn(|conn| dataset_import::begin(conn, session))
}

#[tauri::command]
fn write_import_chunk(
    state: State<'_, state::ProjectRegistry>,
    request: tauri::ipc::Request<'_>,
) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(payload) = request.body() else {
        return Err("bloco de importação exige payload IPC cru".into());
    };
    let chunk = dataset_import::parse_raw_chunk(payload)?;
    let hot = state
        .get(&chunk.handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() {
        return Err("projeto está somente leitura".into());
    }
    hot.with_conn(|conn| dataset_import::write_chunk(conn, chunk))
}

/// Transfere arquivo local escolhido no diálogo ou recebido por drag-and-drop
/// sem converter bytes em um array JSON.
#[tauri::command]
fn read_import_file(path: String, on_chunk: Channel<InvokeResponseBody>) -> Result<u64, String> {
    use std::io::Read;

    const CHUNK_BYTES: usize = 256 * 1024;
    const MAX_IMPORT_BYTES: u64 = 1_073_741_824;
    let metadata = std::fs::metadata(&path)
        .map_err(|error| format!("não foi possível acessar o arquivo: {error}"))?;
    if !metadata.is_file() {
        return Err("o caminho selecionado não é um arquivo".into());
    }
    if metadata.len() > MAX_IMPORT_BYTES {
        return Err("arquivo bruto excede o limite de 1 GiB".into());
    }

    let mut file = std::fs::File::open(&path)
        .map_err(|error| format!("não foi possível abrir o arquivo: {error}"))?;
    let mut buffer = vec![0_u8; CHUNK_BYTES];
    let mut transferred = 0_u64;
    loop {
        let read = file
            .read(&mut buffer)
            .map_err(|error| format!("falha ao ler o arquivo: {error}"))?;
        if read == 0 {
            break;
        }
        transferred = transferred.saturating_add(read as u64);
        if transferred > MAX_IMPORT_BYTES {
            return Err("arquivo bruto excede o limite de 1 GiB".into());
        }
        on_chunk
            .send(InvokeResponseBody::Raw(buffer[..read].to_vec()))
            .map_err(|error| format!("falha ao transmitir arquivo: {error}"))?;
    }
    Ok(transferred)
}

#[tauri::command]
fn abort_text_import(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    session_id: String,
) -> Result<(), String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| dataset_import::abort(conn, &session_id))
}

/// Rasteriza SVG validado e retorna o PNG pelo canal IPC binário cru.
#[tauri::command]
fn export_png(
    svg: String,
    width: Option<u32>,
    height: Option<u32>,
    dpi: Option<f32>,
    on_png: Channel<InvokeResponseBody>,
) -> Result<usize, png_export::PngExportError> {
    let bytes = png_export::rasterize_svg(&svg, width, height, dpi)?;
    let byte_count = bytes.len();
    on_png
        .send(InvokeResponseBody::Raw(bytes))
        .map_err(|error| png_export::PngExportError::IpcSendFailed(error.to_string()))?;
    Ok(byte_count)
}

#[tauri::command]
fn save_export_file(path: String, format: String, bytes: Vec<u8>) -> Result<(), String> {
    if !matches!(format.as_str(), "png" | "svg") {
        return Err("Formato de exportação inválido".into());
    }
    let destination = std::path::Path::new(&path);
    if !destination
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case(&format))
    {
        return Err("A extensão do arquivo não corresponde ao formato".into());
    }
    if bytes.is_empty() || bytes.len() > 256 * 1024 * 1024 {
        return Err("Tamanho de exportação inválido".into());
    }
    if format == "png" && !bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("Arquivo PNG inválido".into());
    }
    if format == "svg" && !std::str::from_utf8(&bytes).is_ok_and(|text| text.contains("<svg")) {
        return Err("Arquivo SVG inválido".into());
    }
    std::fs::write(destination, bytes).map_err(|error| format!("Falha ao salvar figura: {error}"))
}

// O armazenamento e a semântica do histórico vivem em history.rs; estes
// comandos mantêm o handle opaco da conexão quente no registro.
#[tauri::command]
fn apply_command(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    cmd: serde_json::Value,
) -> Result<history::CommandResult, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() {
        return Err("projeto está somente leitura".into());
    }
    let command: history::Command = serde_json::from_value(cmd).map_err(|e| e.to_string())?;
    hot.with_conn_mut(|conn| {
        let import_session = match &command {
            history::Command::ImportTextDataset { session_id, .. } => Some(session_id.clone()),
            _ => None,
        };
        let result = history::apply_command(conn, &command).map_err(|e| e.to_string())?;
        if let Some(session_id) = import_session {
            dataset_import::abort(conn, &session_id)?;
        }
        Ok(result)
    })
}
#[tauri::command]
fn undo(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
) -> Result<history::UndoRedoResult, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() {
        return Err("projeto está somente leitura".into());
    }
    hot.with_conn_mut(|conn| history::undo(conn).map_err(|e| e.to_string()))
}
#[tauri::command]
fn redo(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
) -> Result<history::UndoRedoResult, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() {
        return Err("projeto está somente leitura".into());
    }
    hot.with_conn_mut(|conn| history::redo(conn).map_err(|e| e.to_string()))
}
#[tauri::command]
fn history_state(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
) -> Result<history::HistoryState, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| history::history_state(conn).map_err(|e| e.to_string()))
}

#[tauri::command]
fn create_checkpoint(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    name: String,
) -> Result<i64, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() {
        return Err("projeto está somente leitura".into());
    }
    hot.with_conn_mut(|conn| {
        history::create_checkpoint(conn, &name).map_err(|error| error.to_string())
    })
}
#[tauri::command]
fn recovery_report(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
) -> Option<recovery::RecoveryReport> {
    state.recovery_report(&handle)
}

/// Ponto de entrada da aplicação Tauri. Mantido fino: só registra os comandos
/// que a ponte chama. Sem plugins de rede/shell nesta fase (§7).
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(state::ProjectRegistry::new())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if let Err(error) = window
                    .app_handle()
                    .state::<state::ProjectRegistry>()
                    .close_all_projects()
                {
                    eprintln!("Falha ao consolidar projetos antes de fechar: {error}");
                    api.prevent_close();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            ping,
            execute_fit,
            cancel_fit,
            create_project,
            open_project,
            close_project,
            project_tree,
            figure_spec,
            read_chunk,
            dataset_cell_edits,
            dataset_chunk_row_counts,
            begin_text_import,
            write_import_chunk,
            read_import_file,
            abort_text_import,
            export_png,
            save_export_file,
            apply_command,
            undo,
            redo,
            history_state,
            create_checkpoint,
            recovery_report
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o aplicativo Tauri do PlotFast Desktop");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn application_id_is_plft() {
        // "PLFT" em ASCII, big-endian: 0x50 0x4C 0x46 0x54.
        assert_eq!(PLOTFAST_APPLICATION_ID, 0x504C_4654);
        assert_eq!(PLOTFAST_SCHEMA_VERSION, 3);
    }

    #[test]
    fn ping_responds_pong() {
        assert_eq!(ping(), "pong");
    }
}
