//! Spike 4 (F0-4) — casca Tauri 2 do projeto `.plotfast` (SQLite).
//!
//! Núcleo Rust fino: o webview nunca fala SQL; chama os comandos abaixo pela
//! ponte `PlotFastHost` (TS). Tarefa 4 entrega a abertura rápida + árvore
//! só-metadados; salvamento incremental (5) e recuperação (6) seguem stubs.

pub mod gen;
pub mod project;
pub mod schema;
pub mod tree;

use serde::Serialize;
use std::time::Instant;
use tree::{build_tree, open_validated, ProjectTree};

/// Resultado de abrir um projeto: a árvore (só metadados) + o tempo medido
/// "open → árvore pronta" em milissegundos (critério 2 do gate).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenResult {
    pub tree: ProjectTree,
    pub open_ms: f64,
}

/// Teste de ponte (como no F0-3): confirma que o webview alcança o núcleo Rust.
#[tauri::command]
fn ping() -> String {
    "pong".to_string()
}

/// Abre, valida e monta a árvore de um `.plotfast` (Tarefa 4), medindo o tempo
/// total "open → árvore pronta". Nenhum BLOB (`content`/`bytes`) é carregado.
/// Rejeita arquivo que não seja `.plotfast` ou com integridade quebrada.
#[tauri::command]
fn open_project(path: String) -> Result<OpenResult, String> {
    let t0 = Instant::now();
    let conn = open_validated(&path).map_err(|e| e.to_string())?;
    let tree = build_tree(&conn).map_err(|e| e.to_string())?;
    let open_ms = t0.elapsed().as_secs_f64() * 1000.0;
    Ok(OpenResult { tree, open_ms })
}

/// Monta só a árvore (sem remedir a abertura). Reusa `open_validated`.
#[tauri::command]
fn project_tree(path: String) -> Result<ProjectTree, String> {
    let conn = open_validated(&path).map_err(|e| e.to_string())?;
    build_tree(&conn).map_err(|e| e.to_string())
}

/// Lê um bloco de um dataset sob demanda (I/O incremental de BLOB), sem
/// carregar os demais. Devolve os bytes crus do bloco.
#[tauri::command]
fn read_chunk(path: String, dataset_id: String, chunk_index: i64) -> Result<Vec<u8>, String> {
    let conn = open_validated(&path).map_err(|e| e.to_string())?;
    tree::read_dataset_chunk(&conn, &dataset_id, chunk_index).map_err(|e| e.to_string())
}

/// Aplica uma alteração pequena (novo step/figure + history) em transação
/// (Tarefa 5 — salvamento incremental em WAL). Stub.
#[tauri::command]
fn apply_change(_path: String) -> Result<(), String> {
    Err("apply_change: pendente da Tarefa 5 (salvamento incremental)".to_string())
}

/// Reabre após fechamento à força e informa o que foi recuperado/descartado
/// (Tarefa 6). Stub.
#[tauri::command]
fn reopen_and_report(_path: String) -> Result<String, String> {
    Err("reopen_and_report: pendente da Tarefa 6 (recuperação)".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            ping,
            open_project,
            project_tree,
            read_chunk,
            apply_change,
            reopen_and_report
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar a aplicação Tauri");
}
