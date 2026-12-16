//! Núcleo Rust do PlotFast Desktop (casca Tauri 2, atrás da ponte PlotFastHost).
//!
//! Tarefa 4 (F1-1): scaffold Tauri com o comando de ponte `ping`. Tarefa 5: o
//! esquema de produção v1 (`schema`), a abertura com WAL + `synchronous=NORMAL`
//! (`project`) e a conexão quente por projeto (`state`). A árvore de metadados,
//! o desfazer/refazer e a recuperação entram nas Tarefas 6–8. O webview nunca
//! fala SQL nem chama `invoke` fora da ponte (requirements.md R2; ADR-0001).

pub mod project;
pub mod schema;
pub mod state;

// Reexporta as constantes do formato pelo nível raiz do crate (compat).
pub use schema::{PLOTFAST_APPLICATION_ID, PLOTFAST_SCHEMA_VERSION};

/// Teste de ponte (como nos spikes F0-3/F0-4): confirma que o webview alcança o
/// núcleo Rust. Os comandos de projeto (`open_project`, `apply_command`, …)
/// entram nas Tarefas 5–8.
#[tauri::command]
fn ping() -> String {
    "pong".to_string()
}

/// Ponto de entrada da aplicação Tauri. Mantido fino: só registra os comandos
/// que a ponte chama. Sem plugins de rede/shell nesta fase (§7).
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![ping])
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
        assert_eq!(PLOTFAST_SCHEMA_VERSION, 1);
    }

    #[test]
    fn ping_responds_pong() {
        assert_eq!(ping(), "pong");
    }
}
