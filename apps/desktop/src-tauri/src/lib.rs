//! Núcleo Rust do PlotFast Desktop (casca Tauri 2, atrás da ponte PlotFastHost).
//!
//! Tarefa 4 (F1-1): scaffold Tauri com o comando de ponte `ping`. Tarefa 5: o
//! esquema de produção v1 (`schema`), a abertura com WAL + `synchronous=NORMAL`
//! (`project`) e a conexão quente por projeto (`state`). A árvore de metadados,
//! o desfazer/refazer e a recuperação entram nas Tarefas 6–8. O webview nunca
//! fala SQL nem chama `invoke` fora da ponte (requirements.md R2; ADR-0001).

pub mod history;
pub mod dataset_import;
pub mod png_export;
pub mod project;
pub mod recovery;
pub mod schema;
pub mod state;
pub mod tree;

use tauri::ipc::{Channel, InvokeResponseBody};
use tauri::State;

// Reexporta as constantes do formato pelo nível raiz do crate (compat).
pub use schema::{PLOTFAST_APPLICATION_ID, PLOTFAST_SCHEMA_VERSION};

/// Teste básico da ponte para confirmar que o webview alcança o núcleo Rust.
#[tauri::command]
fn ping() -> String {
    "pong".to_string()
}

#[tauri::command]
fn open_project(
    state: State<'_, state::ProjectRegistry>,
    path: String,
) -> Result<tree::OpenResult, String> {
    state.open_project(&path).map_err(|error| error.to_string())
}

#[tauri::command]
fn close_project(state: State<'_, state::ProjectRegistry>, handle: String) -> Result<(), String> {
    state
        .close_project(&handle)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn project_tree(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
) -> Result<tree::ProjectTree, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| tree::build_tree(conn).map_err(|error| error.to_string()))
}

#[tauri::command]
fn figure_spec(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    figure_id: String,
) -> Result<Option<String>, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| history::figure_spec(conn, &figure_id).map_err(|error| error.to_string()))
}

/// Transmite os bytes do bloco solicitado em um payload IPC cru.
#[tauri::command]
fn read_chunk(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    dataset_id: String,
    chunk_index: i64,
    on_chunk: Channel<InvokeResponseBody>,
) -> Result<(), String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    let bytes = hot
        .with_conn(|conn| tree::read_dataset_chunk(conn, &dataset_id, chunk_index))
        .map_err(|error| error.to_string())?;
    on_chunk
        .send(InvokeResponseBody::Raw(bytes))
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn dataset_cell_edits(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    dataset_id: String,
) -> Result<Vec<history::DatasetCellEdit>, String> {
    let hot = state.get(&handle).ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| history::dataset_cell_edits(conn, &dataset_id).map_err(|error| error.to_string()))
}

#[tauri::command]
fn dataset_chunk_row_counts(state: State<'_, state::ProjectRegistry>, handle: String, dataset_id: String) -> Result<Vec<u32>, String> {
    let hot = state.get(&handle).ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| tree::read_dataset_chunk_row_counts(conn, &dataset_id).map_err(|error| error.to_string()))
}

#[tauri::command]
fn begin_text_import(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    session: dataset_import::BeginTextImportSession,
) -> Result<(), String> {
    let hot = state.get(&handle).ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() { return Err("projeto está somente leitura".into()); }
    hot.with_conn(|conn| dataset_import::begin(conn, session))
}

#[tauri::command]
fn write_import_chunk(
    state: State<'_, state::ProjectRegistry>,
    request: tauri::ipc::Request<'_>,
) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(payload) = request.body() else {
        return Err("bloco de importação exige payload IPC cru".into());
    };
    let chunk = dataset_import::parse_raw_chunk(payload)?;
    let hot = state.get(&chunk.handle).ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() { return Err("projeto está somente leitura".into()); }
    hot.with_conn(|conn| dataset_import::write_chunk(conn, chunk))
}

#[tauri::command]
fn abort_text_import(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    session_id: String,
) -> Result<(), String> {
    let hot = state.get(&handle).ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| dataset_import::abort(conn, &session_id))
}

/// Rasteriza SVG validado e retorna o PNG pelo canal IPC binário cru.
#[tauri::command]
fn export_png(
    svg: String,
    width: Option<u32>,
    height: Option<u32>,
    dpi: Option<f32>,
    on_png: Channel<InvokeResponseBody>,
) -> Result<(), png_export::PngExportError> {
    let bytes = png_export::rasterize_svg(&svg, width, height, dpi)?;
    on_png
        .send(InvokeResponseBody::Raw(bytes))
        .map_err(|error| png_export::PngExportError::IpcSendFailed(error.to_string()))
}

// O armazenamento e a semântica do histórico vivem em history.rs; estes
// comandos mantêm o handle opaco da conexão quente no registro.
#[tauri::command]
fn apply_command(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    cmd: serde_json::Value,
) -> Result<history::CommandResult, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() {
        return Err("projeto está somente leitura".into());
    }
    let command: history::Command = serde_json::from_value(cmd).map_err(|e| e.to_string())?;
    hot.with_conn_mut(|conn| {
        let import_session = match &command {
            history::Command::ImportTextDataset { session_id, .. } => Some(session_id.clone()),
            _ => None,
        };
        let result = history::apply_command(conn, &command).map_err(|e| e.to_string())?;
        if let Some(session_id) = import_session {
            dataset_import::abort(conn, &session_id)?;
        }
        Ok(result)
    })
}
#[tauri::command]
fn undo(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
) -> Result<history::UndoRedoResult, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() {
        return Err("projeto está somente leitura".into());
    }
    hot.with_conn_mut(|conn| history::undo(conn).map_err(|e| e.to_string()))
}
#[tauri::command]
fn redo(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
) -> Result<history::UndoRedoResult, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() {
        return Err("projeto está somente leitura".into());
    }
    hot.with_conn_mut(|conn| history::redo(conn).map_err(|e| e.to_string()))
}
#[tauri::command]
fn history_state(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
) -> Result<history::HistoryState, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    hot.with_conn(|conn| history::history_state(conn).map_err(|e| e.to_string()))
}

#[tauri::command]
fn create_checkpoint(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
    name: String,
) -> Result<i64, String> {
    let hot = state
        .get(&handle)
        .ok_or_else(|| "projeto não está aberto".to_string())?;
    if hot.is_read_only() {
        return Err("projeto está somente leitura".into());
    }
    hot.with_conn_mut(|conn| {
        history::create_checkpoint(conn, &name).map_err(|error| error.to_string())
    })
}
#[tauri::command]
fn recovery_report(
    state: State<'_, state::ProjectRegistry>,
    handle: String,
) -> Option<recovery::RecoveryReport> {
    state.recovery_report(&handle)
}

/// Ponto de entrada da aplicação Tauri. Mantido fino: só registra os comandos
/// que a ponte chama. Sem plugins de rede/shell nesta fase (§7).
pub fn run() {
    tauri::Builder::default()
        .manage(state::ProjectRegistry::new())
        .invoke_handler(tauri::generate_handler![
            ping,
            open_project,
            close_project,
            project_tree,
            figure_spec,
            read_chunk,
            dataset_cell_edits,
            dataset_chunk_row_counts,
            begin_text_import,
            write_import_chunk,
            abort_text_import,
            export_png,
            apply_command,
            undo,
            redo,
            history_state,
            create_checkpoint,
            recovery_report
        ])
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
        assert_eq!(PLOTFAST_SCHEMA_VERSION, 3);
    }

    #[test]
    fn ping_responds_pong() {
        assert_eq!(ping(), "pong");
    }
}
