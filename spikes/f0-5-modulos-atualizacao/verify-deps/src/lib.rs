//! Spike 5 (F0-5) — Tarefa 1: verificação das crates escolhidas para o fluxo de
//! módulos e atualização (HTTP, ZIP, assinatura, hash, codificação).
//!
//! Esta crate NÃO é o app do spike (isso é a Tarefa 2, com Tauri). Ela existe só
//! para provar, com código que compila e testa, que as crates escolhidas na
//! Tarefa 1 (`design.md` §1/§2) oferecem as APIs que o fluxo exige e que o grafo
//! passa no `cargo deny check` SEM arrastar o webview do Tauri (como no F0-4
//! Tarefa 1). As duas assinaturas — atualizador (minisign) e módulos (ed25519) —
//! são mantidas separadas de propósito (Seção 21).

use sha2::{Digest, Sha256};

/// SHA-256 em hex, como aparece no `registry.json` (Seção 6, item 5).
pub fn sha256_hex(bytes: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update(bytes);
    hex::encode(h.finalize())
}

/// Confere o hash de um pacote baixado contra o valor esperado do registry.
/// Comparação sem distinção de maiúsculas/minúsculas no hex.
pub fn sha256_matches(bytes: &[u8], expected_hex: &str) -> bool {
    sha256_hex(bytes).eq_ignore_ascii_case(expected_hex.trim())
}

#[cfg(test)]
mod tests {
    use super::*;

    // --- SHA-256: gate de integridade do pacote (Seção 6) ---
    #[test]
    fn sha256_known_vector() {
        // Vetor conhecido: SHA-256("abc").
        assert_eq!(
            sha256_hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
        assert!(sha256_matches(
            b"abc",
            "BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD"
        ));
        assert!(!sha256_matches(b"abc", "deadbeef"));
    }

    // --- Assinatura do atualizador: esquema minisign do Tauri (Seção 21) ---
    // O Tauri updater usa o formato minisign; `minisign-verify` é a crate de
    // VERIFICAÇÃO (o app nunca assina em produção). Aqui confirmamos que a API
    // de parsing de chave/assinatura existe e REJEITA entradas inválidas — a
    // prova do caminho feliz com um vetor real entra na Tarefa 3, quando as
    // chaves de teste forem geradas.
    #[test]
    fn minisign_verify_rejects_invalid_inputs() {
        use minisign_verify::{PublicKey, Signature};

        // Base64 inválido para chave pública → Err (não pânico).
        assert!(PublicKey::from_base64("não-é-base64-de-chave").is_err());
        // Assinatura malformada → Err.
        assert!(Signature::decode("linha-de-assinatura-invalida").is_err());
    }

    // --- Assinatura de módulos: Ed25519 destacada, código nosso (Seção 6) ---
    // Gera um par em memória, assina um "conjunto" e verifica; depois adultera e
    // confirma a REJEIÇÃO. Esta é a prova de que o caminho de confiança do módulo
    // funciona (caso bom + caso de falha), separado da chave do atualizador.
    // Usa `ed25519-compact` (a mesma base do minisign), sem `curve25519-dalek`.
    #[test]
    fn ed25519_detached_sign_and_verify() {
        use ed25519_compact::{KeyPair, Seed};

        // Chave determinística só para o teste (NUNCA é chave de produção).
        let kp = KeyPair::from_seed(Seed::new([7u8; 32]));

        let payload = b"registry.json bytes do spike";
        let sig = kp.sk.sign(payload, None);

        // Caso bom: assinatura válida é aceita.
        assert!(kp.pk.verify(payload, &sig).is_ok());

        // Caso de falha (adulteração do conteúdo): deve ser REJEITADA.
        let tampered = b"registry.json bytes ADULTERADO";
        assert!(kp.pk.verify(tampered, &sig).is_err());

        // Caso de falha (chave errada): outra chave não valida a assinatura.
        let other = KeyPair::from_seed(Seed::new([9u8; 32]));
        assert!(other.pk.verify(payload, &sig).is_err());
    }

    // --- base64/hex: codificação dos campos dos índices ---
    #[test]
    fn encoding_roundtrip() {
        use base64::{engine::general_purpose::STANDARD, Engine};
        let raw = b"\x00\x01\x02\xfe\xff";
        assert_eq!(STANDARD.decode(STANDARD.encode(raw)).unwrap(), raw);
        assert_eq!(hex::decode(hex::encode(raw)).unwrap(), raw);
    }

    // --- JSON: manifest/registry/latest desserializam para tipos esperados ---
    #[test]
    fn registry_json_shape() {
        #[derive(serde::Deserialize)]
        struct ModuleEntry {
            id: String,
            version: String,
            sha256: String,
        }
        let j = r#"{"id":"plotfast.spike","version":"1.0.0","sha256":"deadbeef"}"#;
        let m: ModuleEntry = serde_json::from_str(j).unwrap();
        assert_eq!(m.id, "plotfast.spike");
        assert_eq!(m.version, "1.0.0");
        assert_eq!(m.sha256, "deadbeef");
    }
}
