//! Núcleo Rust do PlotFast Desktop (casca Tauri 2, atrás da ponte PlotFastHost).
//!
//! Tarefa 4 (F1-1): scaffold Tauri com o comando de ponte `ping`. O núcleo de
//! projeto `.plotfast` (conexão quente, árvore de metadados, desfazer/refazer,
//! recuperação) entra nas Tarefas 5–8. O webview nunca fala SQL nem chama
//! `invoke` fora da ponte (requirements.md R2; ADR-0001).

/// Versão do esquema de produção do arquivo `.plotfast` (`user_version`).
/// O esquema em si é criado na Tarefa 5 (design.md §4).
pub const PLOTFAST_SCHEMA_VERSION: i32 = 1;

/// `application_id` do `.plotfast` — "PLFT" (Seção 5 do plano; ADR-0005).
pub const PLOTFAST_APPLICATION_ID: i32 = 0x504C_4654;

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
