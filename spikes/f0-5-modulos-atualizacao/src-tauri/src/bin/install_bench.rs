//! Spike 5 (F0-5) — Tarefa 6: harness sem GUI do instalador em etapas.
//!
//! Sobe um servidor estático só-`std` que serve `registry.json` + `.sig` + o
//! asset `.plotfast-module`, e exercita `install::install`/`revert` em todos os
//! caminhos do gate:
//!   - caso bom → instala e ativa (somente leitura);
//!   - **SHA-256 divergente** → quarentena na etapa `sha256-checked`;
//!   - **assinatura do pacote inválida** → quarentena em `signature-checked`;
//!   - **incompatível** (`engines.plotfast`) → não instala, sugere atualizar;
//!   - **v1 → v2 → reverter → v1** sem baixar.
//!
//! O harness monta variantes do registro assinando com a seed de módulos (fora
//! do repo). Tudo em 127.0.0.1.
//!
//! Uso: `install_bench <assets-dir> <keydir>`

use base64::{engine::general_purpose::STANDARD, Engine};
use ed25519_compact::{KeyPair, Seed};
use plotfast_spike_f0_5_lib::install::{self, InstallError, Stage};
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::Path;
use std::sync::{mpsc, Arc};

fn sha256_hex(b: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update(b);
    hex::encode(h.finalize())
}

/// Conteúdo servido: registry.json, sua assinatura e o asset (por nome de path).
#[derive(Clone)]
struct Served {
    registry: Vec<u8>,
    registry_sig: String,
    asset_name: String,
    asset: Vec<u8>,
}

/// Serve numa listener JÁ vinculada (porta conhecida de antemão), para o
/// registry poder embutir a URL certa antes de assinar.
fn serve_on(listener: TcpListener, data: Served) -> mpsc::Sender<()> {
    listener.set_nonblocking(true).unwrap();
    let (tx, rx) = mpsc::channel::<()>();
    let data = Arc::new(data);
    std::thread::spawn(move || loop {
        if rx.try_recv().is_ok() {
            break;
        }
        match listener.accept() {
            Ok((s, _)) => handle(s, &data),
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(std::time::Duration::from_millis(5))
            }
            Err(_) => break,
        }
    });
    tx
}

fn handle(mut s: TcpStream, d: &Served) {
    let mut buf = [0u8; 2048];
    let n = match s.read(&mut buf) {
        Ok(n) => n,
        Err(_) => return,
    };
    let req = String::from_utf8_lossy(&buf[..n]);
    let path = req
        .lines()
        .next()
        .unwrap_or("")
        .split_whitespace()
        .nth(1)
        .unwrap_or("/");

    let body: &[u8] = if path.ends_with("registry.json.sig") {
        d.registry_sig.as_bytes()
    } else if path.ends_with("registry.json") {
        &d.registry
    } else if path.ends_with(&d.asset_name) {
        &d.asset
    } else {
        b""
    };
    let status = if body.is_empty() && !path.ends_with(".sig") {
        "404 Not Found"
    } else {
        "200 OK"
    };
    let head = format!(
        "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = s.write_all(head.as_bytes());
    let _ = s.write_all(body);
    let _ = s.flush();
}

/// Monta um `.plotfast-module` v2.0.0 REAL (manifest 2.0.0 + main.js), de forma
/// determinística, para o teste de v1→v2→reverter.
fn build_v2_asset() -> Vec<u8> {
    use zip::write::SimpleFileOptions;
    use zip::{CompressionMethod, DateTime, ZipWriter};
    let manifest = serde_json::json!({
        "id": "plotfast.spike",
        "name": "Spike Module",
        "version": "2.0.0",
        "engines": { "plotfast": ">=0.1.0 <0.3.0" },
        "api": "1",
        "activationEvents": ["onCommand:plotfast.spike.hello"],
        "contributes": { "commands": [{ "id": "plotfast.spike.hello", "title": "Hello v2" }] },
        "dependencies": {},
        "permissions": [],
        "files": [{ "path": "main.js", "sha256": sha256_hex(b"export const V=2;\n") }],
        "sha256": "v2"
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
    zip.write_all(b"export const V=2;\n").unwrap();
    zip.finish().unwrap().into_inner()
}

fn load_kp(keydir: &Path) -> KeyPair {
    let seed_b64 = std::fs::read_to_string(keydir.join("modules_active.seed.b64")).unwrap();
    let seed_bytes = STANDARD.decode(seed_b64.trim()).unwrap();
    KeyPair::from_seed(Seed::new(seed_bytes.as_slice().try_into().unwrap()))
}

/// Monta o corpo do registry.json de 1 módulo (a URL e a assinatura do índice
/// são fixadas por `run_case`, que conhece a porta). A `signature` do PACOTE é
/// sobre os bytes do `asset`.
fn make_registry(
    kp: &KeyPair,
    version: &str,
    engines: &str,
    asset_name: &str,
    asset: &[u8],
    sha_override: Option<&str>,
) -> Vec<u8> {
    let sha = sha_override
        .map(|s| s.to_string())
        .unwrap_or_else(|| sha256_hex(asset));
    let pkg_sig = STANDARD.encode(kp.sk.sign(asset, None).as_ref());
    let reg = serde_json::json!({
        "schema": 1,
        "modules": [{
            "id": "plotfast.spike",
            "name": "Spike Module",
            "version": version,
            "enginesPlotfast": engines,
            "url": format!("http://placeholder/{asset_name}"),
            "sha256": sha,
            "sizeBytes": asset.len(),
            "signature": pkg_sig,
            "changelog": "teste"
        }]
    });
    let mut body = serde_json::to_string_pretty(&reg).unwrap();
    body.push('\n');
    body.into_bytes()
}

/// Vincula a porta ANTES, embute a URL certa no registry, assina e serve; então
/// roda a instalação. `sig_override` permite testar a assinatura inválida.
fn run_case(
    kp: &KeyPair,
    data_dir: &Path,
    asset_name: &str,
    asset: Vec<u8>,
    reg_body: Vec<u8>,
    pkg_sig_override: Option<String>,
) -> Result<install::Outcome, InstallError> {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = listener.local_addr().unwrap().port();
    let base = format!("http://127.0.0.1:{port}");

    // Embute a URL real; opcionalmente força uma assinatura de pacote inválida.
    let mut v: serde_json::Value = serde_json::from_slice(&reg_body).unwrap();
    v["modules"][0]["url"] = serde_json::Value::String(format!("{base}/{asset_name}"));
    if let Some(sig) = pkg_sig_override {
        v["modules"][0]["signature"] = serde_json::Value::String(sig);
    }
    let mut body = serde_json::to_string_pretty(&v).unwrap();
    body.push('\n');
    let reg_sig = STANDARD.encode(kp.sk.sign(body.as_bytes(), None).as_ref());

    let stop = serve_on(
        listener,
        Served {
            registry: body.into_bytes(),
            registry_sig: reg_sig,
            asset_name: asset_name.to_string(),
            asset,
        },
    );
    let r = install::install(&base, data_dir, "plotfast.spike");
    let _ = stop.send(());
    r
}

fn main() {
    let assets = std::env::args()
        .nth(1)
        .expect("uso: install_bench <assets-dir> <keydir>");
    let keydir = std::env::args()
        .nth(2)
        .expect("uso: install_bench <assets-dir> <keydir>");
    let assets = Path::new(&assets);
    let keydir = Path::new(&keydir);
    let kp = load_kp(keydir);

    let asset_name = "plotfast.spike-v1.0.0.plotfast-module";
    let asset = std::fs::read(assets.join(asset_name)).expect("asset da Tarefa 4");

    // data dir de teste limpo.
    let data_dir = std::env::temp_dir().join("plotfast-spike-f0-5-bench-data");
    let _ = std::fs::remove_dir_all(&data_dir);
    std::fs::create_dir_all(&data_dir).unwrap();

    let mut fail = 0;

    // --- caso bom ---
    let reg = make_registry(&kp, "1.0.0", ">=0.1.0 <0.2.0", asset_name, &asset, None);
    match run_case(&kp, &data_dir, asset_name, asset.clone(), reg, None) {
        Ok(o) if o.stage == Stage::Activated => {
            println!("1. caso bom: {} v{} ativado", o.id, o.version);
            // somente leitura?
            let active = data_dir.join("modules/plotfast.spike/active/main.js");
            let ro = std::fs::metadata(&active)
                .map(|m| m.permissions().readonly())
                .unwrap_or(false);
            println!("   somente leitura após instalado? {ro}");
            if !ro {
                eprintln!("   ERRO: deveria ser somente leitura");
                fail += 1;
            }
        }
        other => {
            eprintln!("1. ERRO: {other:?}");
            fail += 1;
        }
    }

    // --- SHA-256 divergente → quarentena ---
    let reg = make_registry(
        &kp,
        "1.0.0",
        ">=0.1.0 <0.2.0",
        asset_name,
        &asset,
        Some(&"0".repeat(64)),
    );
    match run_case(&kp, &data_dir, asset_name, asset.clone(), reg, None) {
        Err(InstallError::Quarantined(Stage::Sha256Checked, _)) => {
            println!("2. SHA-256 divergente → quarentena (sha256-checked): OK")
        }
        other => {
            eprintln!("2. ERRO: esperava quarentena sha256; veio {other:?}");
            fail += 1;
        }
    }

    // --- assinatura do pacote inválida ---
    // Registry com sha256 correto do asset bom, mas `signature` do pacote trocada
    // por uma assinatura de OUTRO conteúdo (não bate com os bytes do ZIP).
    let reg = make_registry(&kp, "1.0.0", ">=0.1.0 <0.2.0", asset_name, &asset, None);
    let wrong_sig = STANDARD.encode(kp.sk.sign(b"outra coisa", None).as_ref());
    match run_case(
        &kp,
        &data_dir,
        asset_name,
        asset.clone(),
        reg,
        Some(wrong_sig),
    ) {
        Err(InstallError::Quarantined(Stage::SignatureChecked, _)) => {
            println!("3. assinatura do pacote inválida → quarentena (signature-checked): OK")
        }
        other => {
            eprintln!("3. ERRO: esperava quarentena signature; veio {other:?}");
            fail += 1;
        }
    }

    // --- incompatível → não instala ---
    let reg = make_registry(&kp, "1.0.0", ">=0.2.0 <0.3.0", asset_name, &asset, None);
    match run_case(&kp, &data_dir, asset_name, asset.clone(), reg, None) {
        Err(InstallError::Incompatible(m)) => println!("4. incompatível → não instala: {m}"),
        other => {
            eprintln!("4. ERRO: esperava Incompatible; veio {other:?}");
            fail += 1;
        }
    }

    // --- v1 → v2 → reverter → v1 (com um asset v2 REAL) ---
    // Reinstala v1 limpo, depois instala v2 (asset v2 com manifest 2.0.0), depois
    // reverte: a ativa deve voltar a v1.
    let _ = std::fs::remove_dir_all(&data_dir);
    std::fs::create_dir_all(&data_dir).unwrap();
    let reg1 = make_registry(&kp, "1.0.0", ">=0.1.0 <0.2.0", asset_name, &asset, None);
    match run_case(&kp, &data_dir, asset_name, asset.clone(), reg1, None) {
        Ok(o) => println!("5a. v1 instalada: ativa v{}", o.version),
        Err(e) => {
            eprintln!("5a. ERRO v1: {e}");
            fail += 1;
        }
    }
    let asset_v2 = build_v2_asset();
    let asset_name_v2 = "plotfast.spike-v2.0.0.plotfast-module";
    let reg2 = make_registry(
        &kp,
        "2.0.0",
        ">=0.1.0 <0.3.0",
        asset_name_v2,
        &asset_v2,
        None,
    );
    match run_case(&kp, &data_dir, asset_name_v2, asset_v2.clone(), reg2, None) {
        Ok(o) => println!(
            "5b. v2 instalada: ativa v{}, anterior v{}",
            o.version,
            o.previous_version.clone().unwrap_or_default()
        ),
        Err(e) => {
            eprintln!("5b. ERRO v2: {e}");
            fail += 1;
        }
    }
    match install::revert(&data_dir, "plotfast.spike") {
        Ok(o) if o.version == "1.0.0" => println!(
            "5c. reverter SEM baixar: ativa voltou a v{} (anterior agora v{})",
            o.version,
            o.previous_version.clone().unwrap_or_default()
        ),
        Ok(o) => {
            eprintln!("5c. ERRO: esperava v1.0.0 ativa; veio v{}", o.version);
            fail += 1;
        }
        Err(e) => {
            eprintln!("5c. ERRO revert: {e}");
            fail += 1;
        }
    }

    if fail == 0 {
        println!("\nTODOS OS CASOS OK (bom, sha256, assinatura, incompatível, reverter).");
    } else {
        eprintln!("\n{fail} caso(s) falharam.");
        std::process::exit(1);
    }
}
