//! Núcleo Rust do PlotFast Desktop.
//!
//! Tarefa 1 (F1-1): stub mínimo para o workspace ter um membro compilável. O
//! scaffold Tauri 2 entra na Tarefa 4 e o núcleo de projeto `.plotfast`
//! (conexão quente, árvore de metadados, desfazer/refazer, recuperação) nas
//! Tarefas 5–8, sempre atrás da ponte `PlotFastHost` (ADR-0001).

/// Versão do esquema de produção do arquivo `.plotfast` (`user_version`).
/// O esquema em si é criado na Tarefa 5 (design.md §4).
pub const PLOTFAST_SCHEMA_VERSION: i32 = 1;

/// `application_id` do `.plotfast` — "PLFT" (Seção 5 do plano; ADR-0005).
pub const PLOTFAST_APPLICATION_ID: i32 = 0x504C_4654;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn application_id_is_plft() {
        // "PLFT" em ASCII, big-endian: 0x50 0x4C 0x46 0x54.
        assert_eq!(PLOTFAST_APPLICATION_ID, 0x504C_4654);
        assert_eq!(PLOTFAST_SCHEMA_VERSION, 1);
    }
}
