//! Spike 4 (F0-4) — casca Tauri 2 do projeto `.plotfast` (SQLite).
//!
//! Núcleo Rust fino: o webview nunca fala SQL; chama os comandos abaixo pela
//! ponte `PlotFastHost` (TS). A Tarefa 2 entrega o scaffold — comandos com a
//! assinatura final e implementação mínima/stub; a lógica real (gerar 200 MB,
//! árvore, salvamento incremental, recuperação) entra nas Tarefas 3–6.

pub mod gen;
pub mod project;
pub mod schema;

use serde::Serialize;

/// Resumo de um nó da árvore do explorador (só metadados; nunca os BLOBs).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SampleNode {
    pub id: String,
    pub name: String,
    pub measurement_count: i64,
}

/// Árvore do projeto devolvida à UI (só metadados — Seção 5 / design.md §5).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectTree {
    pub application_id_ok: bool,
    pub integrity_ok: bool,
    pub samples: Vec<SampleNode>,
}

/// Teste de ponte (como no F0-3): confirma que o webview alcança o núcleo Rust.
#[tauri::command]
fn ping() -> String {
    "pong".to_string()
}

/// Abre e valida um `.plotfast` (Tarefa 4). Hoje: abre com WAL, confere
/// `application_id` e `integrity_check`. Rejeita quem não é `.plotfast`.
#[tauri::command]
fn open_project(path: String) -> Result<bool, String> {
    let conn = project::open_with_wal(&path).map_err(|e| e.to_string())?;
    let id = project::read_application_id(&conn).map_err(|e| e.to_string())?;
    if id != project::PLOTFAST_APPLICATION_ID {
        return Err(format!(
            "não é um .plotfast (application_id = {id:#010x}, esperado {:#010x})",
            project::PLOTFAST_APPLICATION_ID
        ));
    }
    project::integrity_ok(&conn).map_err(|e| e.to_string())
}

/// Monta a árvore do explorador só com metadados (Tarefa 4). Stub: devolve a
/// estrutura, sem consultar tabelas (elas entram na Tarefa 3).
#[tauri::command]
fn project_tree(_path: String) -> Result<ProjectTree, String> {
    Err("project_tree: pendente da Tarefa 4 (árvore só-metadados)".to_string())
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
            apply_change,
            reopen_and_report
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar a aplicação Tauri");
}
