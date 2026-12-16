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
    let bytes = serde_json::to_vec(&(samples, steps, figures))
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
}
