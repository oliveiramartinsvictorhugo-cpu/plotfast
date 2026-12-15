//! Spike 4 (F0-4) — casca Tauri 2 do projeto `.plotfast` (SQLite).
//!
//! Núcleo Rust fino: o webview nunca fala SQL; chama os comandos abaixo pela
//! ponte `PlotFastHost` (TS). Tarefa 4 entrega a abertura rápida + árvore
//! só-metadados; salvamento incremental (5) e recuperação (6) seguem stubs.

pub mod gen;
pub mod project;
pub mod recovery;
pub mod save;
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

/// Resultado de uma alteração incremental: ids inseridos + tempo de commit (ms).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangeResult {
    pub step_id: String,
    pub figure_id: String,
    pub history_seq: i64,
    pub commit_ms: f64,
}

/// Aplica uma alteração pequena (novo step + figure + history com inverso) numa
/// transação única em WAL e devolve o tempo de commit (Tarefa 5). Em WAL, o
/// custo não escala com os 200 MB do arquivo.
#[tauri::command]
fn apply_change(path: String, dataset_id: String, n: u64) -> Result<ChangeResult, String> {
    let mut conn = open_validated(&path).map_err(|e| e.to_string())?;
    let t0 = Instant::now();
    let ids = save::apply_change(&mut conn, &dataset_id, n).map_err(|e| e.to_string())?;
    let commit_ms = t0.elapsed().as_secs_f64() * 1000.0;
    Ok(ChangeResult {
        step_id: ids.step_id,
        figure_id: ids.figure_id,
        history_seq: ids.history_seq,
        commit_ms,
    })
}

/// Executa um checkpoint TRUNCATE do WAL (política: em pontos lógicos, ex.: ao
/// fechar). Devolve (frames_no_log, frames_aplicadas).
#[tauri::command]
fn checkpoint(path: String) -> Result<(i32, i32), String> {
    let conn = open_validated(&path).map_err(|e| e.to_string())?;
    save::checkpoint_truncate(&conn).map_err(|e| e.to_string())
}

/// Reabre após fechamento à força e informa o que foi recuperado/descartado:
/// `integrity_check`, contagem de `history` e a última alteração confirmada
/// (Tarefa 6).
#[tauri::command]
fn reopen_and_report(path: String) -> Result<recovery::RecoveryReport, String> {
    recovery::reopen_and_report(&path).map_err(|e| e.to_string())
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
            checkpoint,
            reopen_and_report
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar a aplicação Tauri");
}
