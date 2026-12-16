//! Chaves PÚBLICAS de teste embutidas no app do Spike F0-5 (Tarefa 3).
//!
//! Duas chaves independentes, cada uma com ATIVA + RESERVA (desenho de rotação
//! da Seção 21): o vazamento de uma não entrega a outra. As privadas foram
//! geradas FORA do repositório (`~/.plotfast-spike-f0-5-keys/`) e **nunca** são
//! versionadas nem aparecem em documento/conversa (AGENTS.md §5). Estas são
//! chaves de TESTE, jamais as de produção.
//!
//! - **Atualizador** (minisign, `tauri signer generate`): a ATIVA também está em
//!   `tauri.conf.json` (`plugins.updater.pubkey`); a RESERVA é aplicada em tempo
//!   de execução via `updater_builder().pubkey(...)` no ensaio de rotação
//!   (Tarefa 8). Formato: a linha base64 do `.key.pub` do minisign.
//! - **Módulos** (Ed25519, `ed25519-compact`): usadas pelo nosso próprio código
//!   de verificação da assinatura de módulos e do `registry.json` (Tarefas 5/6).
//!   Formato: 32 bytes da chave pública, em base64 padrão.

/// Chave pública ATIVA do atualizador (minisign). Igual à de `tauri.conf.json`.
pub const UPDATER_PUBKEY_ACTIVE: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDQwNjUwOERFNUUwODdCNDQKUldSRWV3aGUzZ2hsUUFERE92cHVSMjZjcXpiTm9qNWdtamNmM2NGbXdrd3c4WmJuRDdESVJManEK";

/// Chave pública RESERVA do atualizador (minisign), para a rotação (Tarefa 8).
pub const UPDATER_PUBKEY_BACKUP: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IENEQ0MxOTQwOUY5NTc1QUEKUldTcWRaV2ZRQm5NemZaY0o4RlRzeEFOQmM1aGtHWUNLbEpHd3F6b3orQlZjeWRXek90bVVBNnoK";

/// Chaves públicas de módulos (Ed25519, base64 de 32 bytes). O verificador
/// aceita a lista [ativa, reserva] (Seção 21: rotação por lista de públicas).
pub const MODULE_PUBKEYS: [&str; 2] = [
    // ativa
    "Wqe3pLVa36ST6goW7AJO/mX/Qw5xjWGTlfZLVl/ZbAk=",
    // reserva
    "QVBXFMk9JxvRVStaduz+W8rTsP9tVWL/mOQEvczSMsM=",
];

#[cfg(test)]
mod tests {
    use super::*;
    use base64::{engine::general_purpose::STANDARD, Engine};

    // As chaves públicas de módulo decodificam para exatamente 32 bytes
    // (tamanho da chave pública Ed25519). Prova de que os valores embutidos têm
    // o formato certo e não foram truncados ao copiar.
    #[test]
    fn module_pubkeys_are_32_bytes() {
        for pk in MODULE_PUBKEYS {
            let bytes = STANDARD.decode(pk).expect("base64 válido");
            assert_eq!(bytes.len(), 32, "chave pública Ed25519 tem 32 bytes");
        }
        assert_ne!(
            MODULE_PUBKEYS[0], MODULE_PUBKEYS[1],
            "ativa e reserva devem ser distintas"
        );
    }

    // As chaves do atualizador têm o cabeçalho minisign e são distintas.
    #[test]
    fn updater_pubkeys_look_like_minisign() {
        for pk in [UPDATER_PUBKEY_ACTIVE, UPDATER_PUBKEY_BACKUP] {
            let decoded = STANDARD.decode(pk).expect("base64 válido");
            let text = String::from_utf8(decoded).expect("utf-8");
            assert!(
                text.contains("minisign public key"),
                "cabeçalho minisign esperado"
            );
        }
        assert_ne!(UPDATER_PUBKEY_ACTIVE, UPDATER_PUBKEY_BACKUP);
    }
}
