//! Spike 5 (F0-5) — Tarefa 3: gera o par de chaves de **módulos** (Ed25519,
//! `ed25519-compact`), separado da chave do atualizador (minisign, gerada pelo
//! `tauri signer`). Gera ATIVA + RESERVA.
//!
//! As chaves **privadas** (seed de 32 bytes, base64) são gravadas FORA do
//! repositório, no diretório passado como argumento; as **públicas** (base64)
//! são impressas no stdout para serem embutidas no app de teste. Nenhuma chave
//! privada é versionada nem aparece em documento/conversa (AGENTS.md §5).
//!
//! Uso: `gen_module_keys <dir-fora-do-repo>`

use base64::{engine::general_purpose::STANDARD, Engine};
use ed25519_compact::KeyPair;
use std::fs;
use std::path::Path;

fn emit(dir: &Path, label: &str) {
    let kp = KeyPair::generate();
    // Seed (chave privada): 32 bytes. Guardada só no disco, fora do repo.
    let seed_b64 = STANDARD.encode(kp.sk.seed().as_ref());
    let priv_path = dir.join(format!("modules_{label}.seed.b64"));
    fs::write(&priv_path, &seed_b64).expect("gravar seed privada");
    // Pública: 32 bytes, base64 — para embutir no app.
    let pub_b64 = STANDARD.encode(kp.pk.as_ref());
    println!("modules {label} public (base64): {pub_b64}");
    eprintln!("  (privada gravada em {priv_path:?})");
}

fn main() {
    let dir = std::env::args()
        .nth(1)
        .expect("uso: gen_module_keys <dir-fora-do-repo>");
    let dir = Path::new(&dir);
    fs::create_dir_all(dir).expect("criar dir de chaves");
    emit(dir, "active");
    emit(dir, "backup");
}
