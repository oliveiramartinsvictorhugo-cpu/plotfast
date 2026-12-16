//! Spike 5 (F0-5) — Tarefa 3: confere que as chaves PÚBLICAS de módulo
//! embutidas no app correspondem às PRIVADAS geradas (fora do repo) e que o
//! ciclo assinar→verificar funciona. Não imprime material privado.
//!
//! Uso: `check_module_keys <dir-das-seeds> <pub-active-b64> <pub-backup-b64>`

use base64::{engine::general_purpose::STANDARD, Engine};
use ed25519_compact::{KeyPair, Seed};
use std::fs;
use std::path::Path;

fn check(dir: &Path, label: &str, embedded_pub_b64: &str) {
    let seed_b64 = fs::read_to_string(dir.join(format!("modules_{label}.seed.b64")))
        .expect("ler seed privada");
    let seed_bytes = STANDARD.decode(seed_b64.trim()).expect("base64 da seed");
    let seed = Seed::new(seed_bytes.as_slice().try_into().expect("seed de 32 bytes"));
    let kp = KeyPair::from_seed(seed);

    // A pública derivada da seed privada bate com a embutida no app?
    let derived_pub_b64 = STANDARD.encode(kp.pk.as_ref());
    assert_eq!(
        derived_pub_b64,
        embedded_pub_b64.trim(),
        "[{label}] pública embutida != pública derivada da seed"
    );

    // Ciclo assinar→verificar com a pública embutida (reconstruída dos bytes).
    let pub_bytes = STANDARD.decode(embedded_pub_b64.trim()).unwrap();
    let pk = ed25519_compact::PublicKey::from_slice(&pub_bytes).unwrap();
    let payload = b"registry.json de teste do spike F0-5";
    let sig = kp.sk.sign(payload, None);
    assert!(
        pk.verify(payload, &sig).is_ok(),
        "[{label}] verificação falhou"
    );
    // Adulteração é rejeitada.
    assert!(
        pk.verify(b"conteudo adulterado", &sig).is_err(),
        "[{label}] adulteração deveria ser rejeitada"
    );

    println!("[{label}] OK: pública embutida corresponde à seed; assinar/verificar ok");
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() != 4 {
        eprintln!("uso: check_module_keys <dir-das-seeds> <pub-active-b64> <pub-backup-b64>");
        std::process::exit(2);
    }
    let dir = Path::new(&args[1]);
    check(dir, "active", &args[2]);
    check(dir, "backup", &args[3]);
    println!("todas as chaves de módulo conferem");
}
