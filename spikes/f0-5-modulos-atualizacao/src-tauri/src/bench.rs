//! Autobench da janela real (WebView2) — Tarefa 10.
//!
//! Sobe um servidor estático **só-`std`** dentro do processo Tauri, servindo o
//! `registry.json` (assinado com a chave de módulos), seu `.sig`, o asset
//! `.plotfast-module` e o `latest.json` (com o `.sig` do atualizador). Define as
//! variáveis de ambiente que os comandos do núcleo leem (`PLOTFAST_REGISTRY_URL`,
//! `PLOTFAST_DATA_DIR`, `PLOTFAST_UPDATE_ENDPOINTS`) e devolve o id do módulo.
//!
//! Assim a janela exercita o fluxo COMPLETO pela ponte: list → install →
//! import()+hello (Tarefa 7, round-trip vivo) → revert → check_app_update —
//! comparável ao harness sem GUI. Usa as chaves de teste de
//! `~/.plotfast-spike-f0-5-keys/` (fora do repo).

use base64::{engine::general_purpose::STANDARD, Engine};
use ed25519_compact::{KeyPair, Seed};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::{Arc, Mutex, OnceLock};

/// Diretório das chaves de teste (fora do repo).
fn keydir() -> PathBuf {
    dirs_home().join(".plotfast-spike-f0-5-keys")
}

fn dirs_home() -> PathBuf {
    std::env::var("USERPROFILE")
        .or_else(|_| std::env::var("HOME"))
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("."))
}

fn module_keypair() -> Option<KeyPair> {
    let seed_b64 = std::fs::read_to_string(keydir().join("modules_active.seed.b64")).ok()?;
    let bytes = STANDARD.decode(seed_b64.trim()).ok()?;
    let seed = Seed::new(bytes.as_slice().try_into().ok()?);
    Some(KeyPair::from_seed(seed))
}

/// Conteúdo servido pelo autobench (paths → bytes).
#[derive(Default)]
struct Served {
    files: std::collections::HashMap<String, (Vec<u8>, &'static str)>,
}

static SERVER: OnceLock<Arc<Mutex<Served>>> = OnceLock::new();

fn serve(port_cell: &OnceLock<u16>, data: Arc<Mutex<Served>>) -> u16 {
    if let Some(p) = port_cell.get() {
        return *p;
    }
    // Listener BLOQUEANTE numa thread dedicada: cada conexão é atendida numa
    // thread curta, para não perder requisições concorrentes nem abortar sockets.
    let listener = TcpListener::bind("127.0.0.1:0").expect("bind autobench");
    let port = listener.local_addr().unwrap().port();
    std::thread::spawn(move || {
        for stream in listener.incoming() {
            match stream {
                Ok(s) => {
                    let d = data.clone();
                    std::thread::spawn(move || handle(s, &d));
                }
                Err(_) => break,
            }
        }
    });
    let _ = port_cell.set(port);
    port
}

fn handle(mut s: TcpStream, data: &Arc<Mutex<Served>>) {
    // Lê a requisição até o fim dos cabeçalhos (\r\n\r\n) para não cortar o socket.
    let mut acc = Vec::new();
    let mut tmp = [0u8; 1024];
    loop {
        match s.read(&mut tmp) {
            Ok(0) => break,
            Ok(n) => {
                acc.extend_from_slice(&tmp[..n]);
                if acc.windows(4).any(|w| w == b"\r\n\r\n") || acc.len() > 8192 {
                    break;
                }
            }
            Err(_) => return,
        }
    }
    let req = String::from_utf8_lossy(&acc);
    let path = req
        .lines()
        .next()
        .unwrap_or("")
        .split_whitespace()
        .nth(1)
        .unwrap_or("/")
        .to_string();
    let key = path.trim_start_matches('/').to_string();
    let found = data.lock().unwrap().files.get(&key).cloned();
    match found {
        Some((body, ct)) => {
            let head = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: {ct}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                body.len()
            );
            let _ = s.write_all(head.as_bytes());
            let _ = s.write_all(&body);
        }
        None => {
            let _ = s.write_all(
                b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
            );
        }
    }
    let _ = s.flush();
}

fn sha256_hex(b: &[u8]) -> String {
    use sha2::{Digest, Sha256};
    let mut h = Sha256::new();
    h.update(b);
    hex::encode(h.finalize())
}

/// Prepara tudo e devolve `(registry_url, update_endpoint, module_id)`.
/// Também define as variáveis de ambiente que os comandos do núcleo leem.
pub fn prepare() -> Result<(String, String, String), String> {
    let kp = module_keypair().ok_or_else(|| {
        "chaves de teste não encontradas em ~/.plotfast-spike-f0-5-keys (rode a Tarefa 3)"
            .to_string()
    })?;

    // data dir limpo para o autobench.
    let data_dir = std::env::temp_dir().join("plotfast-spike-f0-5-webview-data");
    let _ = std::fs::remove_dir_all(&data_dir);
    std::fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
    std::env::set_var("PLOTFAST_DATA_DIR", &data_dir);

    // Monta o asset do módulo (determinístico, como a Tarefa 4).
    let asset_name = "plotfast.spike-v1.0.0.plotfast-module";
    let asset = build_module_zip();
    let asset_sha = sha256_hex(&asset);
    let pkg_sig = STANDARD.encode(kp.sk.sign(&asset, None).as_ref());

    static PORT: OnceLock<u16> = OnceLock::new();
    let served = SERVER
        .get_or_init(|| Arc::new(Mutex::new(Served::default())))
        .clone();
    let port = serve(&PORT, served.clone());
    let base = format!("http://127.0.0.1:{port}");

    // registry.json (URL do asset → servidor do autobench) + assinatura do índice.
    let registry = serde_json::json!({
        "schema": 1,
        "modules": [{
            "id": "plotfast.spike",
            "name": "Spike Module",
            "version": "1.0.0",
            "enginesPlotfast": ">=0.1.0 <0.2.0",
            "url": format!("{base}/{asset_name}"),
            "sha256": asset_sha,
            "sizeBytes": asset.len(),
            "signature": pkg_sig,
            "changelog": "autobench"
        }]
    });
    let mut reg_body = serde_json::to_string_pretty(&registry).unwrap();
    reg_body.push('\n');
    let reg_sig = STANDARD.encode(kp.sk.sign(reg_body.as_bytes(), None).as_ref());

    // latest.json: versão maior que a do app (0.1.0) → oferece. A assinatura do
    // atualizador real exigiria a chave minisign; o autobench exercita o caminho
    // de VERIFICAÇÃO do latest.json (arquivo inteiro + comparador). A assinatura
    // de instalação é do plugin (apply delega). Usamos o `.sig` de teste da
    // Tarefa 8 se existir; senão, um placeholder (check não instala).
    let updater_sig = std::fs::read_to_string(keydir().join("app-update-test.bin.sig"))
        .map(|s| s.trim().to_string())
        .unwrap_or_default();
    let latest = serde_json::json!({
        "version": "0.2.0",
        "notes": "autobench",
        "platforms": { app_update_target(): { "url": format!("{base}/app-0.2.0.bin"), "signature": updater_sig } }
    });
    let latest_body = serde_json::to_string(&latest).unwrap();

    // registra os arquivos no servidor.
    {
        let mut g = served.lock().unwrap();
        g.files
            .insert(asset_name.to_string(), (asset, "application/octet-stream"));
        g.files.insert(
            "registry.json".to_string(),
            (reg_body.into_bytes(), "application/json"),
        );
        g.files.insert(
            "registry.json.sig".to_string(),
            (reg_sig.into_bytes(), "text/plain"),
        );
        g.files.insert(
            "latest.json".to_string(),
            (latest_body.into_bytes(), "application/json"),
        );
    }

    let registry_url = base.clone();
    let update_endpoint = format!("{base}/latest.json");
    std::env::set_var("PLOTFAST_REGISTRY_URL", &registry_url);
    // Dois endpoints: o 1º inválido (porta morta) para exercitar o fallback.
    std::env::set_var(
        "PLOTFAST_UPDATE_ENDPOINTS",
        format!("http://127.0.0.1:1/latest.json,{update_endpoint}"),
    );

    Ok((registry_url, update_endpoint, "plotfast.spike".to_string()))
}

fn app_update_target() -> String {
    crate::app_update::current_target()
}

/// ZIP do módulo de exemplo (determinístico), igual em espírito ao da Tarefa 4.
fn build_module_zip() -> Vec<u8> {
    use zip::write::SimpleFileOptions;
    use zip::{CompressionMethod, DateTime, ZipWriter};
    let manifest = serde_json::json!({
        "id": "plotfast.spike",
        "name": "Spike Module",
        "version": "1.0.0",
        "engines": { "plotfast": ">=0.1.0 <0.2.0" },
        "api": "1",
        "activationEvents": ["onCommand:plotfast.spike.hello"],
        "contributes": { "commands": [{ "id": "plotfast.spike.hello", "title": "Hello" }] },
        "dependencies": {},
        "permissions": [],
        "files": [{ "path": "main.js", "sha256": "x" }],
        "sha256": "x"
    });
    let mut manifest_s = serde_json::to_string_pretty(&manifest).unwrap();
    manifest_s.push('\n');
    let cursor = std::io::Cursor::new(Vec::new());
    let mut zip = ZipWriter::new(cursor);
    let opts = SimpleFileOptions::default()
        .compression_method(CompressionMethod::Deflated)
        .compression_level(Some(9))
        .last_modified_time(DateTime::from_date_and_time(1980, 1, 1, 0, 0, 0).unwrap());
    zip.start_file("manifest.json", opts).unwrap();
    zip.write_all(manifest_s.as_bytes()).unwrap();
    zip.start_file("main.js", opts).unwrap();
    zip.write_all(b"export function activate(ctx){ctx.registerCommand('plotfast.spike.hello',()=>ctx.info('hello do webview'));}\n").unwrap();
    zip.finish().unwrap().into_inner()
}
