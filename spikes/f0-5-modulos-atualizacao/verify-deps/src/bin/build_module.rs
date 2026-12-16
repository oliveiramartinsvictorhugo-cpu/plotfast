//! Spike 5 (F0-5) — Tarefa 4: monta o `.plotfast-module` de exemplo (ZIP com
//! `manifest.json` + ESM/CSS/profiles) de forma **reprodutível**, calcula o
//! SHA-256, assina com a chave de **módulos** (Ed25519) e gera o `registry.json`
//! assinado + `registry.json.sig`.
//!
//! O que a assinatura de módulo cobre (decisão do spike, design.md §2/§3):
//! - A **assinatura do pacote** é Ed25519 sobre os **bytes finais do ZIP** (o
//!   "conjunto"). É o que o cliente verifica na etapa 3 da instalação, depois de
//!   conferir o SHA-256 do arquivo baixado (etapa 2). Fica no `registry.json`,
//!   não dentro do ZIP (assinar um ZIP que contém a própria assinatura seria
//!   circular).
//! - `manifest.files[].sha256` dá integridade **por arquivo dentro** do ZIP
//!   (checagem secundária, útil ao desempacotar). `manifest.sha256` é o hash da
//!   lista canônica de arquivos (ordenada), um resumo do conteúdo declarado.
//! - A **assinatura do `registry.json`** é Ed25519 sobre os bytes do próprio
//!   `registry.json` (assinatura destacada em `registry.json.sig`), verificada
//!   antes de confiar em qualquer campo do índice (design.md §3).
//!
//! Reprodutível: entradas fixas + mtime fixo no ZIP ⇒ mesmos bytes ⇒ mesmo
//! SHA-256. Dados sintéticos (AGENTS.md §3).
//!
//! Uso: `build_module <dir-das-seeds> <out-dir>`

use base64::{engine::general_purpose::STANDARD, Engine};
use ed25519_compact::{KeyPair, Seed};
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Write;
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, DateTime, ZipWriter};

const MODULE_ID: &str = "plotfast.spike";
const MODULE_VERSION: &str = "1.0.0";
/// Tag da release do módulo = `<id>-v<version>` (regra do Obsidian, Seção 6).
fn module_tag() -> String {
    format!("{MODULE_ID}-v{MODULE_VERSION}")
}

/// Arquivos do módulo, em ordem fixa (determinismo). (caminho no ZIP, conteúdo).
fn module_files() -> Vec<(&'static str, &'static [u8])> {
    vec![
        (
            "main.js",
            b"export function activate(ctx){ctx.registerCommand('plotfast.spike.hello',()=>ctx.info('hello'));}\n" as &[u8],
        ),
        (
            "styles.css",
            b".plotfast-spike{font:13px system-ui;color:#1a1a1a}\n",
        ),
        (
            "profiles/example.json",
            b"{\n  \"instrument\": \"spike-exemplo\",\n  \"columns\": [\"x\", \"y\"],\n  \"delimiter\": \",\"\n}\n",
        ),
    ]
}

fn sha256_hex(bytes: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update(bytes);
    hex::encode(h.finalize())
}

/// Carrega o par de módulos (ativa) da seed privada fora do repo.
fn load_module_keypair(keydir: &Path) -> KeyPair {
    let seed_b64 = fs::read_to_string(keydir.join("modules_active.seed.b64"))
        .expect("ler modules_active.seed.b64 (gerar na Tarefa 3)");
    let seed_bytes = STANDARD.decode(seed_b64.trim()).expect("base64 da seed");
    let seed = Seed::new(seed_bytes.as_slice().try_into().expect("seed de 32 bytes"));
    KeyPair::from_seed(seed)
}

/// Monta o `manifest.json` (campos mínimos da Seção 6) com os hashes por arquivo.
fn build_manifest_json(files: &[(&str, &[u8])]) -> String {
    // files[].sha256 por arquivo (ordem fixa).
    let files_json: Vec<serde_json::Value> = files
        .iter()
        .map(|(path, bytes)| serde_json::json!({ "path": path, "sha256": sha256_hex(bytes) }))
        .collect();

    // manifest.sha256 = hash da lista canônica "path:sha256\n" (ordenada).
    let mut canon = String::new();
    for (path, bytes) in files {
        canon.push_str(path);
        canon.push(':');
        canon.push_str(&sha256_hex(bytes));
        canon.push('\n');
    }
    let manifest_sha = sha256_hex(canon.as_bytes());

    let manifest = serde_json::json!({
        "id": MODULE_ID,
        "name": "Spike Module",
        "version": MODULE_VERSION,
        "engines": { "plotfast": ">=0.1.0 <0.2.0" },
        "api": "1",
        "activationEvents": ["onCommand:plotfast.spike.hello"],
        "contributes": { "commands": [{ "id": "plotfast.spike.hello", "title": "Hello" }] },
        "dependencies": {},
        "permissions": [],
        "files": files_json,
        "sha256": manifest_sha
    });
    // Pretty + newline final, estável.
    let mut s = serde_json::to_string_pretty(&manifest).unwrap();
    s.push('\n');
    s
}

/// Escreve o ZIP de forma determinística (ordem fixa, mtime fixo, deflate).
fn build_zip(manifest_json: &str, files: &[(&str, &[u8])]) -> Vec<u8> {
    let buf = Vec::new();
    let cursor = std::io::Cursor::new(buf);
    let mut zip = ZipWriter::new(cursor);
    // 1980-01-01 00:00:00 — mtime fixo para bytes reprodutíveis.
    let mtime = DateTime::from_date_and_time(1980, 1, 1, 0, 0, 0).unwrap();
    let opts = SimpleFileOptions::default()
        .compression_method(CompressionMethod::Deflated)
        .compression_level(Some(9))
        .unix_permissions(0o644)
        .last_modified_time(mtime);

    // manifest.json primeiro, depois os arquivos em ordem fixa.
    zip.start_file("manifest.json", opts).unwrap();
    zip.write_all(manifest_json.as_bytes()).unwrap();
    for (path, bytes) in files {
        zip.start_file(*path, opts).unwrap();
        zip.write_all(bytes).unwrap();
    }
    zip.finish().unwrap().into_inner()
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() != 3 {
        eprintln!("uso: build_module <dir-das-seeds> <out-dir>");
        std::process::exit(2);
    }
    let keydir = Path::new(&args[1]);
    let outdir = Path::new(&args[2]);
    fs::create_dir_all(outdir).expect("criar out-dir");

    let kp = load_module_keypair(keydir);
    let files = module_files();
    let manifest_json = build_manifest_json(&files);
    let zip_bytes = build_zip(&manifest_json, &files);

    // Nome do asset: <tag>.plotfast-module.
    let asset_name = format!("{}.plotfast-module", module_tag());
    let asset_path = outdir.join(&asset_name);
    fs::write(&asset_path, &zip_bytes).expect("gravar o .plotfast-module");

    // SHA-256 do pacote + assinatura Ed25519 dos bytes finais do ZIP.
    let zip_sha = sha256_hex(&zip_bytes);
    let zip_sig = kp.sk.sign(&zip_bytes, None);
    let zip_sig_b64 = STANDARD.encode(zip_sig.as_ref());

    // registry.json (Seção 6, item 3): id, versão, faixa, url, sha256, tamanho,
    // changelog + a assinatura do pacote.
    let registry = serde_json::json!({
        "schema": 1,
        "modules": [
            {
                "id": MODULE_ID,
                "name": "Spike Module",
                "version": MODULE_VERSION,
                "enginesPlotfast": ">=0.1.0 <0.2.0",
                "url": format!("https://plotfast-test.github.io/assets/{asset_name}"),
                "sha256": zip_sha,
                "sizeBytes": zip_bytes.len(),
                "signature": zip_sig_b64,
                "changelog": "Versão inicial do módulo de exemplo (spike F0-5)."
            }
        ]
    });
    let mut registry_json = serde_json::to_string_pretty(&registry).unwrap();
    registry_json.push('\n');
    let registry_path = outdir.join("registry.json");
    fs::write(&registry_path, registry_json.as_bytes()).expect("gravar registry.json");

    // Assinatura destacada do registry.json (sobre os bytes do arquivo).
    let registry_sig = kp.sk.sign(registry_json.as_bytes(), None);
    let registry_sig_b64 = STANDARD.encode(registry_sig.as_ref());
    fs::write(outdir.join("registry.json.sig"), &registry_sig_b64).expect("gravar .sig");

    println!("asset:        {asset_name} ({} bytes)", zip_bytes.len());
    println!("zip sha256:   {zip_sha}");
    println!("manifest tag: {}", module_tag());
    println!("registry.json + registry.json.sig gravados em {outdir:?}");
}
