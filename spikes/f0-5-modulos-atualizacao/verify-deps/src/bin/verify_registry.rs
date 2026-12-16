//! Spike 5 (F0-5) — Tarefa 4: confere ponta a ponta o pacote e o índice gerados,
//! usando só as chaves PÚBLICAS (como o cliente fará nas Tarefas 5/6):
//!  1. `registry.json.sig` verifica sobre os bytes de `registry.json` (pública ativa);
//!  2. o `sha256` do registry bate com o hash real do `.plotfast-module`;
//!  3. a `signature` do pacote verifica sobre os bytes do ZIP (pública ativa);
//!  4. adulterar 1 byte do ZIP quebra a verificação da assinatura (caminho de falha);
//!  5. o `manifest.json` dentro do ZIP tem `version` e a tag do asset coerentes.
//!
//! Uso: `verify_registry <assets-dir> <module-pubkey-active-b64>`

use base64::{engine::general_purpose::STANDARD, Engine};
use ed25519_compact::{PublicKey, Signature};
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Read;
use std::path::Path;

fn sha256_hex(bytes: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update(bytes);
    hex::encode(h.finalize())
}

fn verify(pk: &PublicKey, msg: &[u8], sig_b64: &str) -> bool {
    let Ok(raw) = STANDARD.decode(sig_b64.trim()) else {
        return false;
    };
    let Ok(sig) = Signature::from_slice(&raw) else {
        return false;
    };
    pk.verify(msg, &sig).is_ok()
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() != 3 {
        eprintln!("uso: verify_registry <assets-dir> <module-pubkey-active-b64>");
        std::process::exit(2);
    }
    let assets = Path::new(&args[1]);
    let pub_bytes = STANDARD.decode(args[2].trim()).expect("base64 da pública");
    let pk = PublicKey::from_slice(&pub_bytes).expect("pública Ed25519 de 32 bytes");

    let registry_bytes = fs::read(assets.join("registry.json")).expect("ler registry.json");
    let registry_sig = fs::read_to_string(assets.join("registry.json.sig")).expect("ler .sig");

    // 1. Assinatura destacada do registry.json.
    assert!(
        verify(&pk, &registry_bytes, &registry_sig),
        "FALHA: registry.json.sig não verifica com a pública ativa"
    );
    println!("1. registry.json.sig verifica (pública ativa): OK");

    // Lê o índice.
    let registry: serde_json::Value = serde_json::from_slice(&registry_bytes).unwrap();
    let m = &registry["modules"][0];
    let id = m["id"].as_str().unwrap();
    let version = m["version"].as_str().unwrap();
    let declared_sha = m["sha256"].as_str().unwrap();
    let declared_size = m["sizeBytes"].as_u64().unwrap();
    let sig_b64 = m["signature"].as_str().unwrap();

    // 2. sha256/tamanho do registry batem com o asset real.
    let asset_name = format!("{id}-v{version}.plotfast-module");
    let zip_bytes = fs::read(assets.join(&asset_name)).expect("ler o .plotfast-module");
    assert_eq!(
        sha256_hex(&zip_bytes),
        declared_sha,
        "FALHA: sha256 diverge"
    );
    assert_eq!(
        zip_bytes.len() as u64,
        declared_size,
        "FALHA: tamanho diverge"
    );
    println!("2. sha256 e tamanho do registry batem com o asset: OK");

    // 3. Assinatura do pacote verifica sobre os bytes do ZIP.
    assert!(
        verify(&pk, &zip_bytes, sig_b64),
        "FALHA: signature do pacote não verifica"
    );
    println!("3. signature do pacote verifica (bytes do ZIP, pública ativa): OK");

    // 4. Caminho de falha: adulterar 1 byte quebra a assinatura.
    let mut tampered = zip_bytes.clone();
    let last = tampered.len() - 1;
    tampered[last] ^= 0x01;
    assert!(
        !verify(&pk, &tampered, sig_b64),
        "FALHA: ZIP adulterado deveria quebrar a assinatura"
    );
    // ... e o sha256 também muda.
    assert_ne!(sha256_hex(&tampered), declared_sha);
    println!("4. ZIP adulterado quebra assinatura E sha256: OK");

    // 5. manifest.json dentro do ZIP: version == version do asset/tag.
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(&zip_bytes)).unwrap();
    let mut manifest_str = String::new();
    zip.by_name("manifest.json")
        .unwrap()
        .read_to_string(&mut manifest_str)
        .unwrap();
    let manifest: serde_json::Value = serde_json::from_str(&manifest_str).unwrap();
    assert_eq!(manifest["id"].as_str().unwrap(), id);
    assert_eq!(
        manifest["version"].as_str().unwrap(),
        version,
        "FALHA: version do manifesto != version do registro/tag"
    );
    assert!(
        manifest["engines"]["plotfast"].is_string(),
        "FALHA: engines.plotfast ausente"
    );
    println!("5. manifest.json: id/version coerentes com a tag; engines.plotfast presente: OK");

    println!("\nTUDO OK: pacote e índice assinados verificam ponta a ponta.");
}
