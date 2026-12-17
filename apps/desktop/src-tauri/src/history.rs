//! Histórico reversível persistido no mesmo SQLite do projeto.

use std::fmt;
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all_fields = "camelCase")]
pub enum Command {
    AddSample {
        id: String,
        name: String,
        #[serde(default)]
        formula: Option<String>,
    },
    RenameSample {
        id: String,
        from: String,
        to: String,
    },
    SetStepEnabled {
        step_id: String,
        enabled: bool,
    },
    SetFigureSpec {
        id: String,
        from: Option<String>,
        to: Option<String>,
    },
    ImportTextDataset {
        session_id: String,
        raw_file_id: String,
        dataset_id: String,
        measurement_id: String,
        source_name: String,
        sha256: String,
        size_bytes: i64,
        options: serde_json::Value,
        columns: serde_json::Value,
        n_rows: i64,
        n_chunks: i64,
    },
    EditDatasetCells {
        dataset_id: String,
        edits: Vec<DatasetCellEdit>,
    },
    SetDatasetColumns {
        dataset_id: String,
        from: serde_json::Value,
        to: serde_json::Value,
    },
    SetFormulaColumn {
        dataset_id: String,
        from_columns: serde_json::Value,
        to_columns: serde_json::Value,
        edits: Vec<DatasetCellEdit>,
    },
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DatasetCellEdit {
    pub chunk_index: i64,
    pub row_index: u32,
    pub column_id: String,
    pub from: Option<String>,
    pub to: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all_fields = "camelCase")]
enum Operation {
    AddSample {
        id: String,
        name: String,
        formula: Option<String>,
    },
    RemoveSample {
        id: String,
    },
    RenameSample {
        id: String,
        from: String,
        to: String,
    },
    SetStepEnabled {
        step_id: String,
        enabled: bool,
    },
    SetFigureSpec {
        id: String,
        from: Option<String>,
        to: Option<String>,
    },
    ImportTextDataset {
        session_id: String,
        raw_file_id: String,
        dataset_id: String,
        measurement_id: String,
        source_name: String,
        sha256: String,
        size_bytes: i64,
        options: serde_json::Value,
        columns: serde_json::Value,
        n_rows: i64,
        n_chunks: i64,
    },
    SetDatasetActive {
        dataset_id: String,
        active: bool,
    },
    EditDatasetCells {
        dataset_id: String,
        edits: Vec<DatasetCellEdit>,
    },
    SetDatasetColumns {
        dataset_id: String,
        from: serde_json::Value,
        to: serde_json::Value,
    },
    SetFormulaColumn {
        dataset_id: String,
        from_columns: serde_json::Value,
        to_columns: serde_json::Value,
        edits: Vec<DatasetCellEdit>,
    },
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandResult {
    pub history_position: i64,
    pub seq: i64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UndoRedoResult {
    pub applied: bool,
    pub history_position: i64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryState {
    pub position: i64,
    pub length: i64,
    pub can_undo: bool,
    pub can_redo: bool,
    pub checkpoints: Vec<CheckpointMark>,
}

#[derive(Clone, Debug, Serialize)]
pub struct CheckpointMark {
    pub name: String,
    pub seq: i64,
}

#[derive(Debug)]
pub enum HistoryError {
    Sqlite(rusqlite::Error),
    InvalidOperation(String),
    HashMismatch,
}

impl fmt::Display for HistoryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Sqlite(error) => write!(f, "erro SQLite: {error}"),
            Self::InvalidOperation(message) => write!(f, "comando inválido: {message}"),
            Self::HashMismatch => write!(f, "hash do comando/inverso não confere"),
        }
    }
}

impl std::error::Error for HistoryError {}

impl From<rusqlite::Error> for HistoryError {
    fn from(error: rusqlite::Error) -> Self {
        Self::Sqlite(error)
    }
}

pub fn apply_command(
    conn: &mut Connection,
    command: &Command,
) -> Result<CommandResult, HistoryError> {
    let command_json = to(command)?;
    let command_hash = hash_bytes(command_json.as_bytes());
    let operation = to_operation(command);
    let patch_json = to(&operation)?;

    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let cursor = cursor(&tx)?;
    let length: i64 = tx.query_row("SELECT count(*) FROM history", [], |row| row.get(0))?;

    // Repetição imediata de uma chamada após timeout: devolve o seq já gravado.
    if cursor > 0 {
        if let Some((seq, stored_command, stored_hash)) = history_entry(&tx, cursor - 1)? {
            if stored_command == command_json && stored_hash.as_deref() == Some(&command_hash) {
                tx.commit()?;
                return Ok(CommandResult {
                    history_position: cursor,
                    seq,
                });
            }
        }
    }
    // Se a repetição chega após undo, reaplica o mesmo item do redo em vez de
    // criar uma entrada duplicada.
    if cursor < length {
        if let Some((seq, stored_command, stored_hash)) = history_entry(&tx, cursor)? {
            if stored_command == command_json && stored_hash.as_deref() == Some(&command_hash) {
                let (_, _, patch_hash, patch, _, _) =
                    full_history_entry(&tx, cursor)?.ok_or(HistoryError::HashMismatch)?;
                verify_hash(&patch, patch_hash.as_deref())?;
                let redo_operation: Operation = from(&patch)?;
                apply_operation(&tx, &redo_operation)?;
                set_cursor(&tx, cursor + 1)?;
                tx.commit()?;
                return Ok(CommandResult {
                    history_position: cursor + 1,
                    seq,
                });
            }
        }
    }

    // Um comando novo no meio do histórico descarta redo e checkpoints futuros.
    if cursor < length {
        let boundary = if cursor == 0 {
            0
        } else {
            tx.query_row(
                "SELECT seq FROM history ORDER BY seq LIMIT 1 OFFSET ?1",
                [cursor - 1],
                |row| row.get::<_, i64>(0),
            )?
        };
        tx.execute("DELETE FROM checkpoint_mark WHERE seq > ?1", [boundary])?;
        tx.execute("DELETE FROM history WHERE seq > ?1", [boundary])?;
    }

    let inverse = apply_operation(&tx, &operation)?;
    let inverse_json = to(&inverse)?;
    let inverse_hash = hash_bytes(inverse_json.as_bytes());
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
        .to_string();
    tx.execute(
        "INSERT INTO history (ts, command, patch_json, inverse_json, command_hash, inverse_hash)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![
            ts,
            command_json,
            patch_json,
            inverse_json,
            command_hash,
            inverse_hash
        ],
    )?;
    let seq = tx.last_insert_rowid();
    set_cursor(&tx, cursor + 1)?;
    tx.commit()?;
    Ok(CommandResult {
        history_position: cursor + 1,
        seq,
    })
}

pub fn undo(conn: &mut Connection) -> Result<UndoRedoResult, HistoryError> {
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let position = cursor(&tx)?;
    if position == 0 {
        tx.commit()?;
        return Ok(UndoRedoResult {
            applied: false,
            history_position: 0,
        });
    }
    let entry = full_history_entry(&tx, position - 1)?.ok_or(HistoryError::HashMismatch)?;
    let (_, _, _, _, inverse, inverse_hash) = entry;
    verify_hash(&inverse, inverse_hash.as_deref())?;
    let operation: Operation = from(&inverse)?;
    apply_operation(&tx, &operation)?;
    set_cursor(&tx, position - 1)?;
    tx.commit()?;
    Ok(UndoRedoResult {
        applied: true,
        history_position: position - 1,
    })
}

pub fn redo(conn: &mut Connection) -> Result<UndoRedoResult, HistoryError> {
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let position = cursor(&tx)?;
    let length: i64 = tx.query_row("SELECT count(*) FROM history", [], |row| row.get(0))?;
    if position >= length {
        tx.commit()?;
        return Ok(UndoRedoResult {
            applied: false,
            history_position: position,
        });
    }
    let entry = full_history_entry(&tx, position)?.ok_or(HistoryError::HashMismatch)?;
    let (_, command, command_hash, patch, _, _) = entry;
    verify_hash(&command, command_hash.as_deref())?;
    verify_hash(&patch, command_hash.as_deref())?;
    let operation: Operation = from(&patch)?;
    apply_operation(&tx, &operation)?;
    set_cursor(&tx, position + 1)?;
    tx.commit()?;
    Ok(UndoRedoResult {
        applied: true,
        history_position: position + 1,
    })
}

pub fn history_state(conn: &Connection) -> Result<HistoryState, HistoryError> {
    let position = cursor(conn)?;
    let length: i64 = conn.query_row("SELECT count(*) FROM history", [], |row| row.get(0))?;
    let mut statement = conn.prepare(
        "SELECT name, coalesce(seq, 0) FROM checkpoint_mark ORDER BY coalesce(seq, 0), name",
    )?;
    let checkpoints = statement
        .query_map([], |row| {
            Ok(CheckpointMark {
                name: row.get(0)?,
                seq: row.get(1)?,
            })
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(HistoryState {
        position,
        length,
        can_undo: position > 0,
        can_redo: position < length,
        checkpoints,
    })
}

pub fn figure_spec(conn: &Connection, id: &str) -> Result<Option<String>, HistoryError> {
    Ok(conn
        .query_row("SELECT spec_json FROM figure WHERE id=?1", [id], |row| {
            row.get(0)
        })
        .optional()?)
}

pub fn dataset_cell_edits(
    conn: &Connection,
    dataset_id: &str,
) -> Result<Vec<DatasetCellEdit>, HistoryError> {
    let mut statement = conn.prepare("SELECT chunk_index,row_index,column_id,value FROM dataset_cell_edit WHERE dataset_id=?1 ORDER BY chunk_index,row_index,column_id")?;
    let edits = statement
        .query_map([dataset_id], |row| {
            Ok(DatasetCellEdit {
                chunk_index: row.get(0)?,
                row_index: row.get(1)?,
                column_id: row.get(2)?,
                from: None,
                to: row.get(3)?,
            })
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(edits)
}

pub fn create_checkpoint(conn: &mut Connection, name: &str) -> Result<i64, HistoryError> {
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let position = cursor(&tx)?;
    let seq = if position == 0 {
        None
    } else {
        Some(tx.query_row(
            "SELECT seq FROM history ORDER BY seq LIMIT 1 OFFSET ?1",
            [position - 1],
            |row| row.get::<_, i64>(0),
        )?)
    };
    tx.execute(
        "INSERT INTO checkpoint_mark (name, seq, created_at) VALUES (?1, ?2, ?3)
         ON CONFLICT(name) DO UPDATE SET seq=excluded.seq, created_at=excluded.created_at",
        params![
            name,
            seq,
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis()
                .to_string()
        ],
    )?;
    tx.commit()?;
    Ok(position)
}

/// Hash determinístico do conteúdo alterável pelos comandos mínimos da spec.
pub fn content_hash(conn: &Connection) -> Result<String, HistoryError> {
    let samples = {
        let mut statement = conn.prepare("SELECT id, name, formula FROM sample ORDER BY id")?;
        let rows = statement
            .query_map([], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, Option<String>>(1)?,
                    row.get::<_, Option<String>>(2)?,
                ))
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        rows
    };
    let steps = {
        let mut statement = conn.prepare("SELECT id, enabled FROM step ORDER BY id")?;
        let rows = statement
            .query_map([], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?))
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        rows
    };
    let figures = {
        let mut statement = conn.prepare("SELECT id, spec_json, preset FROM figure ORDER BY id")?;
        let rows = statement
            .query_map([], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, Option<String>>(1)?,
                    row.get::<_, Option<String>>(2)?,
                ))
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        rows
    };
    let datasets = {
        let mut statement = conn.prepare("SELECT id, revision, active FROM dataset ORDER BY id")?;
        let rows = statement
            .query_map([], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, i64>(1)?,
                    row.get::<_, i64>(2)?,
                ))
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        rows
    };
    let bytes = serde_json::to_vec(&(samples, steps, figures, datasets))
        .map_err(|error| HistoryError::InvalidOperation(error.to_string()))?;
    Ok(hash_bytes(&bytes))
}

fn apply_operation(conn: &Connection, operation: &Operation) -> Result<Operation, HistoryError> {
    let inverse = match operation {
        Operation::AddSample { id, name, formula } => {
            conn.execute(
                "INSERT INTO sample (id, name, formula) VALUES (?1, ?2, ?3)",
                params![id, name, formula],
            )?;
            Operation::RemoveSample { id: id.clone() }
        }
        Operation::RemoveSample { id } => {
            let (name, formula): (Option<String>, Option<String>) = conn.query_row(
                "SELECT name, formula FROM sample WHERE id=?1",
                [id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )?;
            let measurement_count: i64 = conn.query_row(
                "SELECT count(*) FROM measurement WHERE sample_id=?1",
                [id],
                |row| row.get(0),
            )?;
            if measurement_count != 0 {
                return Err(HistoryError::InvalidOperation(format!(
                    "a amostra {id} possui medições e não pode ser removida pelo inverso"
                )));
            }
            if conn.execute("DELETE FROM sample WHERE id=?1", [id])? != 1 {
                return Err(HistoryError::InvalidOperation(format!(
                    "amostra inexistente: {id}"
                )));
            }
            Operation::AddSample {
                id: id.clone(),
                name: name.unwrap_or_default(),
                formula,
            }
        }
        Operation::RenameSample { id, from, to } => {
            if conn.execute(
                "UPDATE sample SET name=?1 WHERE id=?2 AND name=?3",
                params![to, id, from],
            )? != 1
            {
                return Err(HistoryError::InvalidOperation(format!(
                    "amostra inexistente ou nome atual não corresponde: {id}"
                )));
            }
            Operation::RenameSample {
                id: id.clone(),
                from: to.clone(),
                to: from.clone(),
            }
        }
        Operation::SetStepEnabled { step_id, enabled } => {
            let previous: i64 = conn
                .query_row("SELECT enabled FROM step WHERE id=?1", [step_id], |row| {
                    row.get(0)
                })
                .optional()?
                .ok_or_else(|| {
                    HistoryError::InvalidOperation(format!("step inexistente: {step_id}"))
                })?;
            if conn.execute(
                "UPDATE step SET enabled=?1 WHERE id=?2",
                params![if *enabled { 1_i64 } else { 0_i64 }, step_id],
            )? != 1
            {
                return Err(HistoryError::InvalidOperation(format!(
                    "step inexistente: {step_id}"
                )));
            }
            Operation::SetStepEnabled {
                step_id: step_id.clone(),
                enabled: previous != 0,
            }
        }
        Operation::SetFigureSpec { id, from, to } => {
            if to.as_ref().is_some_and(|json| json.len() > 2 * 1024 * 1024) {
                return Err(HistoryError::InvalidOperation(
                    "FigureSpec excede 2 MiB".into(),
                ));
            }
            let current = figure_spec(conn, id)?;
            if &current != from {
                return Err(HistoryError::InvalidOperation(format!(
                    "FigureSpec atual divergente: {id}"
                )));
            }
            let preset = if let Some(json) = to {
                let value: serde_json::Value = serde_json::from_str(json)
                    .map_err(|error| HistoryError::InvalidOperation(error.to_string()))?;
                if value
                    .get("schemaVersion")
                    .and_then(serde_json::Value::as_u64)
                    != Some(1)
                    || value.get("figureId").and_then(serde_json::Value::as_str) != Some(id)
                {
                    return Err(HistoryError::InvalidOperation(
                        "FigureSpec possui versão ou ID inválido".into(),
                    ));
                }
                let preset = value
                    .get("preset")
                    .and_then(serde_json::Value::as_str)
                    .filter(|value| matches!(*value, "journal" | "presentation" | "custom"))
                    .ok_or_else(|| {
                        HistoryError::InvalidOperation("preset de FigureSpec inválido".into())
                    })?;
                Some(preset.to_owned())
            } else {
                None
            };
            match (to, preset) {
                (Some(json), Some(preset)) => {
                    conn.execute(
                        "INSERT INTO figure(id, spec_json, preset) VALUES (?1, ?2, ?3)
                         ON CONFLICT(id) DO UPDATE SET spec_json=excluded.spec_json, preset=excluded.preset",
                        params![id, json, preset],
                    )?;
                }
                (None, None) => {
                    if current.is_some() {
                        conn.execute("DELETE FROM figure WHERE id=?1", [id])?;
                    }
                }
                _ => unreachable!("preset exists iff the target FigureSpec exists"),
            }
            Operation::SetFigureSpec {
                id: id.clone(),
                from: to.clone(),
                to: current,
            }
        }
        Operation::ImportTextDataset {
            session_id,
            raw_file_id,
            dataset_id,
            measurement_id,
            source_name,
            sha256,
            size_bytes,
            options,
            columns,
            n_rows,
            n_chunks,
        } => {
            if let Some(active) = conn
                .query_row(
                    "SELECT active FROM dataset WHERE id=?1",
                    [dataset_id],
                    |row| row.get::<_, i64>(0),
                )
                .optional()?
            {
                if active != 0 {
                    return Err(HistoryError::InvalidOperation(format!(
                        "dataset já está ativo: {dataset_id}"
                    )));
                }
                conn.execute("UPDATE dataset SET active=1 WHERE id=?1", [dataset_id])?;
                Operation::SetDatasetActive {
                    dataset_id: dataset_id.clone(),
                    active: false,
                }
            } else {
                if *size_bytes < 0
                    || *n_rows < 0
                    || *n_chunks < 0
                    || !sha256.strip_prefix("sha256:").is_some_and(|digest| {
                        digest.len() == 64 && digest.bytes().all(|byte| byte.is_ascii_hexdigit())
                    })
                    || !columns.is_array()
                    || !options.is_object()
                {
                    return Err(HistoryError::InvalidOperation(
                        "metadados de importação inválidos".into(),
                    ));
                }
                if !crate::dataset_import::is_complete(conn, session_id, *n_chunks)? {
                    return Err(HistoryError::InvalidOperation(
                        "transferência binária incompleta".into(),
                    ));
                }
                let columns_json = to(columns)?;
                let measurement_meta = to(&serde_json::json!({
                    "sourceName": source_name,
                    "sha256": sha256,
                    "options": options,
                    "importer": "text-delimited",
                    "importerVersion": "1"
                }))?;
                conn.execute(
                    "INSERT INTO measurement(id,sample_id,technique,instrument_profile,acquired_at,meta_json)
                     VALUES (?1,NULL,'Genérica',NULL,NULL,?2)",
                    params![measurement_id, measurement_meta],
                )?;
                if conn.execute(
                    "INSERT INTO raw_file(id,measurement_id,name,sha256,size_bytes,storage,link_path,content)
                     SELECT ?1,?2,?3,?4,?5,'embedded',NULL,raw_content
                     FROM temp.pf_import_stage WHERE session_id=?6 AND raw_size=?5 AND raw_received=?5",
                    params![raw_file_id, measurement_id, source_name, sha256, size_bytes, session_id],
                )? != 1 {
                    return Err(HistoryError::InvalidOperation("arquivo bruto da sessão não está completo".into()));
                }
                conn.execute(
                    "INSERT INTO dataset(id,raw_file_id,importer,importer_version,columns_json,n_rows,n_chunks,chunk_bytes,revision,included_mask,active)
                     VALUES (?1,?2,'text-delimited','1',?3,?4,?5,?6,1,NULL,1)",
                    params![dataset_id, raw_file_id, columns_json, n_rows, n_chunks, crate::schema::CHUNK_BYTES as i64],
                )?;
                conn.execute(
                    "INSERT INTO dataset_chunk(dataset_id,chunk_index,bytes)
                     SELECT ?1,chunk_index,bytes FROM temp.pf_import_stage_chunk WHERE session_id=?2 ORDER BY chunk_index",
                    params![dataset_id, session_id],
                )?;
                Operation::SetDatasetActive {
                    dataset_id: dataset_id.clone(),
                    active: false,
                }
            }
        }
        Operation::SetDatasetActive { dataset_id, active } => {
            let previous: i64 = conn
                .query_row(
                    "SELECT active FROM dataset WHERE id=?1",
                    [dataset_id],
                    |row| row.get(0),
                )
                .optional()?
                .ok_or_else(|| {
                    HistoryError::InvalidOperation(format!("dataset inexistente: {dataset_id}"))
                })?;
            conn.execute(
                "UPDATE dataset SET active=?1 WHERE id=?2",
                params![if *active { 1_i64 } else { 0_i64 }, dataset_id],
            )?;
            Operation::SetDatasetActive {
                dataset_id: dataset_id.clone(),
                active: previous != 0,
            }
        }
        Operation::EditDatasetCells { dataset_id, edits } => {
            if edits.is_empty() || edits.len() > 500_000 {
                return Err(HistoryError::InvalidOperation(
                    "lote de células vazio ou excessivo".into(),
                ));
            }
            let (n_chunks, columns_json): (i64, String) = conn
                .query_row(
                    "SELECT n_chunks,columns_json FROM dataset WHERE id=?1 AND active=1",
                    [dataset_id],
                    |row| Ok((row.get(0)?, row.get(1)?)),
                )
                .optional()?
                .ok_or_else(|| {
                    HistoryError::InvalidOperation(format!("dataset inexistente: {dataset_id}"))
                })?;
            let columns: Vec<serde_json::Value> = from(&columns_json)?;
            let mut seen = std::collections::HashSet::new();
            let mut inverse = Vec::with_capacity(edits.len());
            for edit in edits {
                if edit.chunk_index < 0
                    || edit.chunk_index >= n_chunks
                    || !seen.insert((edit.chunk_index, edit.row_index, edit.column_id.as_str()))
                {
                    return Err(HistoryError::InvalidOperation(
                        "coordenada de célula inválida ou duplicada".into(),
                    ));
                }
                let row_count: Vec<u8> = conn.query_row("SELECT substr(bytes,7,4) FROM dataset_chunk WHERE dataset_id=?1 AND chunk_index=?2", params![dataset_id, edit.chunk_index], |row| row.get(0))?;
                if row_count.len() != 4
                    || edit.row_index >= u32::from_le_bytes(row_count.try_into().unwrap())
                {
                    return Err(HistoryError::InvalidOperation(
                        "linha de célula fora do bloco".into(),
                    ));
                }
                let is_mask = edit.column_id == "__included__";
                let column = columns.iter().find(|column| {
                    column.get("id").and_then(serde_json::Value::as_str) == Some(&edit.column_id)
                });
                if !is_mask && column.is_none() {
                    return Err(HistoryError::InvalidOperation(format!(
                        "coluna inexistente: {}",
                        edit.column_id
                    )));
                }
                if is_mask
                    && edit
                        .to
                        .as_deref()
                        .is_some_and(|value| !matches!(value, "true" | "false"))
                {
                    return Err(HistoryError::InvalidOperation(
                        "valor de máscara inválido".into(),
                    ));
                }
                if column
                    .and_then(|column| column.get("dataType"))
                    .and_then(serde_json::Value::as_str)
                    == Some("numeric")
                {
                    if let Some(value) = edit
                        .to
                        .as_deref()
                        .filter(|value| !value.trim().is_empty() && *value != "#PF_FORMULA_NAN#")
                    {
                        if !value.trim().parse::<f64>().is_ok_and(f64::is_finite) {
                            return Err(HistoryError::InvalidOperation(
                                "valor numérico não finito".into(),
                            ));
                        }
                    }
                }
                let current: Option<String> = conn.query_row(
                    "SELECT value FROM dataset_cell_edit WHERE dataset_id=?1 AND chunk_index=?2 AND row_index=?3 AND column_id=?4",
                    params![dataset_id, edit.chunk_index, edit.row_index, edit.column_id], |row| row.get(0),
                ).optional()?;
                if current != edit.from {
                    return Err(HistoryError::InvalidOperation(format!(
                        "célula divergente: {}",
                        edit.column_id
                    )));
                }
                if let Some(value) = &edit.to {
                    conn.execute("INSERT INTO dataset_cell_edit(dataset_id,chunk_index,row_index,column_id,value) VALUES (?1,?2,?3,?4,?5) ON CONFLICT(dataset_id,chunk_index,row_index,column_id) DO UPDATE SET value=excluded.value", params![dataset_id, edit.chunk_index, edit.row_index, edit.column_id, value])?;
                } else {
                    conn.execute("DELETE FROM dataset_cell_edit WHERE dataset_id=?1 AND chunk_index=?2 AND row_index=?3 AND column_id=?4", params![dataset_id, edit.chunk_index, edit.row_index, edit.column_id])?;
                }
                inverse.push(DatasetCellEdit {
                    chunk_index: edit.chunk_index,
                    row_index: edit.row_index,
                    column_id: edit.column_id.clone(),
                    from: edit.to.clone(),
                    to: current,
                });
            }
            conn.execute(
                "UPDATE dataset SET revision=revision+1 WHERE id=?1",
                [dataset_id],
            )?;
            Operation::EditDatasetCells {
                dataset_id: dataset_id.clone(),
                edits: inverse,
            }
        }
        Operation::SetDatasetColumns {
            dataset_id,
            from: expected,
            to: columns,
        } => {
            let current: String = conn.query_row(
                "SELECT columns_json FROM dataset WHERE id=?1",
                [dataset_id],
                |row| row.get(0),
            )?;
            let parsed: serde_json::Value = from(&current)?;
            if parsed != *expected || !columns.is_array() {
                return Err(HistoryError::InvalidOperation(
                    "cabeçalhos divergentes ou inválidos".into(),
                ));
            }
            let list = columns.as_array().expect("validated array");
            let mut ids = std::collections::HashSet::new();
            let mut names = std::collections::HashSet::new();
            for column in list {
                let id = column
                    .get("id")
                    .and_then(serde_json::Value::as_str)
                    .filter(|value| !value.is_empty());
                let name = column
                    .get("nameShort")
                    .and_then(serde_json::Value::as_str)
                    .filter(|value| !value.trim().is_empty());
                if id.is_none()
                    || name.is_none()
                    || !ids.insert(id.unwrap())
                    || !names.insert(name.unwrap())
                {
                    return Err(HistoryError::InvalidOperation(
                        "IDs e nomes curtos de coluna devem ser únicos e não vazios".into(),
                    ));
                }
            }
            conn.execute(
                "UPDATE dataset SET columns_json=?1, revision=revision+1 WHERE id=?2",
                params![to(columns)?, dataset_id],
            )?;
            Operation::SetDatasetColumns {
                dataset_id: dataset_id.clone(),
                from: columns.clone(),
                to: parsed,
            }
        }
        Operation::SetFormulaColumn {
            dataset_id,
            from_columns,
            to_columns,
            edits,
        } => {
            let column_inverse = apply_operation(
                conn,
                &Operation::SetDatasetColumns {
                    dataset_id: dataset_id.clone(),
                    from: from_columns.clone(),
                    to: to_columns.clone(),
                },
            )?;
            let edit_inverse = apply_operation(
                conn,
                &Operation::EditDatasetCells {
                    dataset_id: dataset_id.clone(),
                    edits: edits.clone(),
                },
            )?;
            let Operation::SetDatasetColumns { from, to, .. } = column_inverse else {
                unreachable!()
            };
            let Operation::EditDatasetCells { edits, .. } = edit_inverse else {
                unreachable!()
            };
            Operation::SetFormulaColumn {
                dataset_id: dataset_id.clone(),
                from_columns: from,
                to_columns: to,
                edits,
            }
        }
    };
    Ok(inverse)
}

fn to_operation(command: &Command) -> Operation {
    match command {
        Command::AddSample { id, name, formula } => Operation::AddSample {
            id: id.clone(),
            name: name.clone(),
            formula: formula.clone(),
        },
        Command::RenameSample { id, from, to } => Operation::RenameSample {
            id: id.clone(),
            from: from.clone(),
            to: to.clone(),
        },
        Command::SetStepEnabled { step_id, enabled } => Operation::SetStepEnabled {
            step_id: step_id.clone(),
            enabled: *enabled,
        },
        Command::SetFigureSpec { id, from, to } => Operation::SetFigureSpec {
            id: id.clone(),
            from: from.clone(),
            to: to.clone(),
        },
        Command::ImportTextDataset {
            session_id,
            raw_file_id,
            dataset_id,
            measurement_id,
            source_name,
            sha256,
            size_bytes,
            options,
            columns,
            n_rows,
            n_chunks,
        } => Operation::ImportTextDataset {
            session_id: session_id.clone(),
            raw_file_id: raw_file_id.clone(),
            dataset_id: dataset_id.clone(),
            measurement_id: measurement_id.clone(),
            source_name: source_name.clone(),
            sha256: sha256.clone(),
            size_bytes: *size_bytes,
            options: options.clone(),
            columns: columns.clone(),
            n_rows: *n_rows,
            n_chunks: *n_chunks,
        },
        Command::EditDatasetCells { dataset_id, edits } => Operation::EditDatasetCells {
            dataset_id: dataset_id.clone(),
            edits: edits.clone(),
        },
        Command::SetDatasetColumns {
            dataset_id,
            from,
            to,
        } => Operation::SetDatasetColumns {
            dataset_id: dataset_id.clone(),
            from: from.clone(),
            to: to.clone(),
        },
        Command::SetFormulaColumn {
            dataset_id,
            from_columns,
            to_columns,
            edits,
        } => Operation::SetFormulaColumn {
            dataset_id: dataset_id.clone(),
            from_columns: from_columns.clone(),
            to_columns: to_columns.clone(),
            edits: edits.clone(),
        },
    }
}

fn cursor(conn: &Connection) -> Result<i64, HistoryError> {
    Ok(conn.query_row(
        "SELECT position FROM history_cursor WHERE id=0",
        [],
        |row| row.get(0),
    )?)
}

fn set_cursor(conn: &Connection, position: i64) -> Result<(), HistoryError> {
    conn.execute(
        "UPDATE history_cursor SET position=?1 WHERE id=0",
        [position],
    )?;
    Ok(())
}

fn history_entry(
    conn: &Connection,
    offset: i64,
) -> Result<Option<(i64, String, Option<String>)>, HistoryError> {
    Ok(conn
        .query_row(
            "SELECT seq, command, command_hash FROM history ORDER BY seq LIMIT 1 OFFSET ?1",
            [offset],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .optional()?)
}

type FullEntry = (i64, String, Option<String>, String, String, Option<String>);
fn full_history_entry(conn: &Connection, offset: i64) -> Result<Option<FullEntry>, HistoryError> {
    Ok(conn
        .query_row(
            "SELECT seq, command, command_hash, patch_json, inverse_json, inverse_hash FROM history
             ORDER BY seq LIMIT 1 OFFSET ?1",
            [offset],
            |row| {
                Ok((
                    row.get(0)?,
                    row.get(1)?,
                    row.get(2)?,
                    row.get(3)?,
                    row.get(4)?,
                    row.get(5)?,
                ))
            },
        )
        .optional()?)
}

fn to<T: Serialize>(value: &T) -> Result<String, HistoryError> {
    serde_json::to_string(value).map_err(|error| HistoryError::InvalidOperation(error.to_string()))
}

fn from<T: for<'de> Deserialize<'de>>(value: &str) -> Result<T, HistoryError> {
    serde_json::from_str(value).map_err(|error| HistoryError::InvalidOperation(error.to_string()))
}

fn verify_hash(value: &str, stored_hash: Option<&str>) -> Result<(), HistoryError> {
    if let Some(stored_hash) = stored_hash {
        if hash_bytes(value.as_bytes()) != stored_hash {
            return Err(HistoryError::HashMismatch);
        }
    }
    Ok(())
}

/// FNV-1a 64-bit estável para identificar e validar payloads de comando.
fn hash_bytes(bytes: &[u8]) -> String {
    let mut hash = 0xcbf29ce484222325u64;
    for byte in bytes {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("fnv1a64:{hash:016x}")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::schema::create_schema;

    #[test]
    fn apply_undo_restores_content_hash_and_redo_is_durable_in_history() {
        let mut conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        let before = content_hash(&conn).unwrap();
        let command = Command::AddSample {
            id: "s1".into(),
            name: "Amostra".into(),
            formula: Some("Fe2O3".into()),
        };
        let first = apply_command(&mut conn, &command).unwrap();
        let replay = apply_command(&mut conn, &command).unwrap();
        assert_eq!(
            first.seq, replay.seq,
            "replay idempotente não duplica histórico"
        );
        assert_ne!(content_hash(&conn).unwrap(), before);
        assert!(undo(&mut conn).unwrap().applied);
        assert_eq!(content_hash(&conn).unwrap(), before);
        let replay_after_undo = apply_command(&mut conn, &command).unwrap();
        assert_eq!(replay_after_undo.seq, first.seq);
        assert_eq!(replay_after_undo.history_position, 1);
        assert_eq!(history_state(&conn).unwrap().length, 1);
        assert!(undo(&mut conn).unwrap().applied);
        assert!(redo(&mut conn).unwrap().applied);
        assert_ne!(content_hash(&conn).unwrap(), before);
        let state = history_state(&conn).unwrap();
        assert_eq!(state.position, 1);
        assert_eq!(state.length, 1);
    }

    #[test]
    fn new_command_after_undo_truncates_redo_atomically() {
        let mut conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        apply_command(
            &mut conn,
            &Command::AddSample {
                id: "a".into(),
                name: "A".into(),
                formula: None,
            },
        )
        .unwrap();
        undo(&mut conn).unwrap();
        apply_command(
            &mut conn,
            &Command::AddSample {
                id: "b".into(),
                name: "B".into(),
                formula: None,
            },
        )
        .unwrap();
        let state = history_state(&conn).unwrap();
        assert_eq!((state.position, state.length), (1, 1));
        assert!(!state.can_redo);
        let exists: i64 = conn
            .query_row("SELECT count(*) FROM sample WHERE id='b'", [], |r| r.get(0))
            .unwrap();
        assert_eq!(exists, 1);
    }

    #[test]
    fn rename_and_step_commands_roundtrip() {
        let mut conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        conn.execute("INSERT INTO sample(id,name) VALUES ('s1','Before')", [])
            .unwrap();
        conn.execute("INSERT INTO step(id,enabled) VALUES ('st1',1)", [])
            .unwrap();
        let initial = content_hash(&conn).unwrap();
        apply_command(
            &mut conn,
            &Command::RenameSample {
                id: "s1".into(),
                from: "Before".into(),
                to: "After".into(),
            },
        )
        .unwrap();
        apply_command(
            &mut conn,
            &Command::SetStepEnabled {
                step_id: "st1".into(),
                enabled: false,
            },
        )
        .unwrap();
        undo(&mut conn).unwrap();
        undo(&mut conn).unwrap();
        assert_eq!(content_hash(&conn).unwrap(), initial);
    }

    #[test]
    fn idempotent_step_value_keeps_its_actual_inverse() {
        let mut conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        conn.execute("INSERT INTO step(id,enabled) VALUES ('st1',0)", [])
            .unwrap();
        let initial = content_hash(&conn).unwrap();
        let cmd = Command::SetStepEnabled {
            step_id: "st1".into(),
            enabled: false,
        };
        apply_command(&mut conn, &cmd).unwrap();
        undo(&mut conn).unwrap();
        assert_eq!(content_hash(&conn).unwrap(), initial);
    }

    #[test]
    fn figure_spec_commands_store_exact_json_and_undo_redo_durably() {
        let mut conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        let initial = r#"{"schemaVersion":1,"figureId":"f1","preset":"custom"}"#;
        let changed = r#"{"schemaVersion":1,"figureId":"f1","preset":"custom","title":"DRX"}"#;
        let empty_hash = content_hash(&conn).unwrap();
        let create = Command::SetFigureSpec {
            id: "f1".into(),
            from: None,
            to: Some(initial.into()),
        };
        apply_command(&mut conn, &create).unwrap();
        let before_change = content_hash(&conn).unwrap();
        apply_command(
            &mut conn,
            &Command::SetFigureSpec {
                id: "f1".into(),
                from: Some(initial.into()),
                to: Some(changed.into()),
            },
        )
        .unwrap();
        assert_eq!(figure_spec(&conn, "f1").unwrap().as_deref(), Some(changed));
        undo(&mut conn).unwrap();
        assert_eq!(figure_spec(&conn, "f1").unwrap().as_deref(), Some(initial));
        assert_eq!(content_hash(&conn).unwrap(), before_change);
        redo(&mut conn).unwrap();
        assert_eq!(figure_spec(&conn, "f1").unwrap().as_deref(), Some(changed));
        undo(&mut conn).unwrap();
        undo(&mut conn).unwrap();
        assert_eq!(figure_spec(&conn, "f1").unwrap(), None);
        assert_eq!(content_hash(&conn).unwrap(), empty_hash);
    }

    #[test]
    fn figure_spec_commands_reject_stale_or_mismatched_payloads() {
        let mut conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        let error = apply_command(
            &mut conn,
            &Command::SetFigureSpec {
                id: "f1".into(),
                from: Some("stale".into()),
                to: Some(r#"{"schemaVersion":1,"figureId":"f1","preset":"custom"}"#.into()),
            },
        )
        .unwrap_err();
        assert!(error.to_string().contains("FigureSpec atual divergente"));
        let error = apply_command(
            &mut conn,
            &Command::SetFigureSpec {
                id: "f1".into(),
                from: None,
                to: Some(r#"{"schemaVersion":1,"figureId":"other","preset":"custom"}"#.into()),
            },
        )
        .unwrap_err();
        assert!(error.to_string().contains("versão ou ID inválido"));
        assert_eq!(history_state(&conn).unwrap().length, 0);
    }

    #[test]
    fn dataset_cell_batch_is_atomic_and_undo_redo_restores_overlay_values() {
        let mut conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        conn.execute("INSERT INTO raw_file(id) VALUES ('r1')", [])
            .unwrap();
        conn.execute("INSERT INTO dataset(id,raw_file_id,columns_json,n_rows,n_chunks,chunk_bytes,revision,active) VALUES ('d1','r1',?1,1,1,262144,1,1)", [r#"[{"id":"x","nameShort":"X","dataType":"numeric"}]"#]).unwrap();
        let mut chunk = vec![0; 26];
        chunk[0..4].copy_from_slice(b"PFDS");
        chunk[4..6].copy_from_slice(&1_u16.to_le_bytes());
        chunk[6..10].copy_from_slice(&1_u32.to_le_bytes());
        chunk[10..12].copy_from_slice(&1_u16.to_le_bytes());
        chunk[12] = 0;
        chunk[13..17].copy_from_slice(&9_u32.to_le_bytes());
        chunk[18..26].copy_from_slice(&300_f64.to_le_bytes());
        conn.execute(
            "INSERT INTO dataset_chunk(dataset_id,chunk_index,bytes) VALUES ('d1',0,?1)",
            [chunk],
        )
        .unwrap();
        let cmd = Command::EditDatasetCells {
            dataset_id: "d1".into(),
            edits: vec![DatasetCellEdit {
                chunk_index: 0,
                row_index: 0,
                column_id: "x".into(),
                from: None,
                to: Some("301".into()),
            }],
        };
        apply_command(&mut conn, &cmd).unwrap();
        assert_eq!(
            dataset_cell_edits(&conn, "d1").unwrap()[0].to.as_deref(),
            Some("301")
        );
        undo(&mut conn).unwrap();
        assert!(dataset_cell_edits(&conn, "d1").unwrap().is_empty());
        redo(&mut conn).unwrap();
        assert_eq!(
            dataset_cell_edits(&conn, "d1").unwrap()[0].to.as_deref(),
            Some("301")
        );
    }

    #[test]
    fn formula_definition_and_values_share_one_reversible_history_entry() {
        let mut conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        conn.execute("INSERT INTO raw_file(id) VALUES ('r1')", [])
            .unwrap();
        let from = serde_json::json!([{"id":"x","nameShort":"x","nameLong":"x","unit":null,"comment":null,"role":"unassigned","dataType":"numeric","storageIndex":0}]);
        let mut to = from.clone();
        to[0]["formula"] = serde_json::json!("x*2");
        to[0]["formulaVersion"] = serde_json::json!("formula-v1");
        conn.execute("INSERT INTO dataset(id,raw_file_id,columns_json,n_rows,n_chunks,chunk_bytes,revision,active) VALUES ('d1','r1',?1,1,1,262144,1,1)", [from.to_string()]).unwrap();
        let mut chunk = vec![0; 26];
        chunk[0..4].copy_from_slice(b"PFDS");
        chunk[4..6].copy_from_slice(&1_u16.to_le_bytes());
        chunk[6..10].copy_from_slice(&1_u32.to_le_bytes());
        chunk[10..12].copy_from_slice(&1_u16.to_le_bytes());
        chunk[12] = 0;
        chunk[13..17].copy_from_slice(&9_u32.to_le_bytes());
        chunk[18..26].copy_from_slice(&3_f64.to_le_bytes());
        conn.execute(
            "INSERT INTO dataset_chunk(dataset_id,chunk_index,bytes) VALUES ('d1',0,?1)",
            [chunk],
        )
        .unwrap();
        let command = Command::SetFormulaColumn {
            dataset_id: "d1".into(),
            from_columns: from,
            to_columns: to,
            edits: vec![DatasetCellEdit {
                chunk_index: 0,
                row_index: 0,
                column_id: "x".into(),
                from: None,
                to: Some("6".into()),
            }],
        };
        apply_command(&mut conn, &command).unwrap();
        assert_eq!(history_state(&conn).unwrap().length, 1);
        assert_eq!(
            dataset_cell_edits(&conn, "d1").unwrap()[0].to.as_deref(),
            Some("6")
        );
        undo(&mut conn).unwrap();
        assert!(dataset_cell_edits(&conn, "d1").unwrap().is_empty());
        let columns: String = conn
            .query_row(
                "SELECT columns_json FROM dataset WHERE id='d1'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert!(!columns.contains("formula"));
        redo(&mut conn).unwrap();
        assert_eq!(
            dataset_cell_edits(&conn, "d1").unwrap()[0].to.as_deref(),
            Some("6")
        );
    }

    #[test]
    fn named_checkpoint_tracks_cursor_and_is_replaceable() {
        let mut conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        apply_command(
            &mut conn,
            &Command::AddSample {
                id: "s1".into(),
                name: "A".into(),
                formula: None,
            },
        )
        .unwrap();
        assert_eq!(create_checkpoint(&mut conn, "before-edit").unwrap(), 1);
        apply_command(
            &mut conn,
            &Command::RenameSample {
                id: "s1".into(),
                from: "A".into(),
                to: "B".into(),
            },
        )
        .unwrap();
        assert_eq!(create_checkpoint(&mut conn, "before-edit").unwrap(), 2);
        let state = history_state(&conn).unwrap();
        assert_eq!(state.checkpoints.len(), 1);
        assert_eq!(state.checkpoints[0].seq, 2);
    }

    #[test]
    fn text_dataset_import_keeps_raw_bytes_and_toggles_only_derived_reference() {
        let path = std::env::temp_dir().join(format!(
            "plotfast-import-{}-{}.sqlite",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let mut conn = Connection::open(&path).unwrap();
        create_schema(&conn).unwrap();
        let raw = b"X,Y\n1,2\n";
        let chunk = b"PFDS\x01\x00\x01\x00\x00\x00\x02\x00\x00\x00";
        let command = Command::ImportTextDataset {
            session_id: "session-1".into(),
            raw_file_id: "raw-1".into(),
            dataset_id: "data-1".into(),
            measurement_id: "measurement-1".into(),
            source_name: "values.csv".into(),
            sha256: format!("sha256:{}", "a".repeat(64)),
            size_bytes: raw.len() as i64,
            options: serde_json::json!({"encoding":"utf-8","delimiter":",","decimalSeparator":".","headerLine":1}),
            columns: serde_json::json!([{"id":"x","nameShort":"x","nameLong":"X","unit":null,"comment":null,"role":"unassigned","dataType":"numeric"}]),
            n_rows: 1,
            n_chunks: 1,
        };
        crate::dataset_import::begin(
            &conn,
            crate::dataset_import::BeginTextImportSession {
                command: command.clone(),
                chunk_sizes: vec![chunk.len() as i64],
            },
        )
        .unwrap();
        crate::dataset_import::write_chunk(
            &conn,
            crate::dataset_import::ImportChunkRequest {
                handle: "unused".into(),
                session_id: "session-1".into(),
                stream: crate::dataset_import::ImportStream::Raw,
                chunk_index: 0,
                offset: 0,
                bytes: raw.to_vec(),
            },
        )
        .unwrap();
        crate::dataset_import::write_chunk(
            &conn,
            crate::dataset_import::ImportChunkRequest {
                handle: "unused".into(),
                session_id: "session-1".into(),
                stream: crate::dataset_import::ImportStream::Dataset,
                chunk_index: 0,
                offset: 0,
                bytes: chunk.to_vec(),
            },
        )
        .unwrap();
        apply_command(&mut conn, &command).unwrap();
        drop(conn);
        let mut conn = Connection::open(&path).unwrap();
        let stored: Vec<u8> = conn
            .query_row("SELECT content FROM raw_file WHERE id='raw-1'", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(stored, raw);
        assert_eq!(
            conn.query_row::<i64, _, _>(
                "SELECT active FROM dataset WHERE id='data-1'",
                [],
                |row| row.get(0)
            )
            .unwrap(),
            1
        );
        undo(&mut conn).unwrap();
        assert_eq!(
            conn.query_row::<i64, _, _>(
                "SELECT active FROM dataset WHERE id='data-1'",
                [],
                |row| row.get(0)
            )
            .unwrap(),
            0
        );
        let stored_after_undo: Vec<u8> = conn
            .query_row("SELECT content FROM raw_file WHERE id='raw-1'", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(stored_after_undo, raw);
        redo(&mut conn).unwrap();
        assert_eq!(
            conn.query_row::<i64, _, _>(
                "SELECT active FROM dataset WHERE id='data-1'",
                [],
                |row| row.get(0)
            )
            .unwrap(),
            1
        );
        let stored_chunk: Vec<u8> = conn
            .query_row(
                "SELECT bytes FROM dataset_chunk WHERE dataset_id='data-1' AND chunk_index=0",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(stored_chunk, chunk);
        drop(conn);
        std::fs::remove_file(path).unwrap();
    }
}
