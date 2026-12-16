//! Detecção de sessão interrompida e validação condicional do banco.

use rusqlite::{Connection, OptionalExtension};
use serde::Serialize;

use crate::project::{integrity_ok, OpenError};

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryReport {
    pub integrity_ok: bool,
    pub history_count: i64,
    pub last_committed_seq: Option<i64>,
    pub message: String,
}

/// Garante as colunas aditivas desta versão para bancos já criados pela T6/T7.
/// Retorna relatório somente quando a sessão anterior terminou sem close limpo.
pub fn begin_session(conn: &mut Connection) -> Result<Option<RecoveryReport>, OpenError> {
    let tx = conn.transaction()?;
    tx.execute_batch(
        "CREATE TABLE IF NOT EXISTS app_state (
            id INTEGER PRIMARY KEY CHECK (id=0),
            session_open INTEGER NOT NULL CHECK (session_open IN (0,1))
         );",
    )?;
    tx.execute(
        "INSERT OR IGNORE INTO app_state (id, session_open) VALUES (0, 0)",
        [],
    )?;
    ensure_history_hash_columns(&tx)?;

    let was_open: bool =
        tx.query_row("SELECT session_open FROM app_state WHERE id=0", [], |row| {
            row.get::<_, i64>(0).map(|value| value != 0)
        })?;
    let report = if was_open {
        if !integrity_ok(&tx)? {
            return Err(OpenError::IntegrityFailed);
        }
        let history_count = tx.query_row("SELECT count(*) FROM history", [], |r| r.get(0))?;
        let last_committed_seq = tx
            .query_row("SELECT max(seq) FROM history", [], |r| r.get(0))
            .optional()?
            .flatten();
        Some(RecoveryReport {
            integrity_ok: true,
            history_count,
            last_committed_seq,
            message: "Sessão anterior foi interrompida; o integrity_check passou.".into(),
        })
    } else {
        None
    };

    tx.execute("UPDATE app_state SET session_open=1 WHERE id=0", [])?;
    tx.commit()?;
    Ok(report)
}

pub fn end_session(conn: &Connection) -> Result<(), OpenError> {
    conn.execute("UPDATE app_state SET session_open=0 WHERE id=0", [])?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::io::{BufRead, BufReader, Write};
    use std::process::{Command, Stdio};

    use crate::history::{apply_command, Command as HistoryCommand};
    use crate::project::{open_with_wal, write_header};
    use crate::schema::{create_schema, PLOTFAST_SCHEMA_VERSION};
    use crate::state::ProjectRegistry;

    fn temp_project() -> String {
        std::env::temp_dir()
            .join(format!(
                "plotfast_recovery_kill_{}.plotfast",
                std::process::id()
            ))
            .to_string_lossy()
            .into_owned()
    }

    fn cleanup(path: &str) {
        let _ = std::fs::remove_file(path);
        let _ = std::fs::remove_file(format!("{path}-wal"));
        let _ = std::fs::remove_file(format!("{path}-shm"));
    }

    /// Subprocess helper. The parent kills it after the durable command commit.
    #[test]
    fn crash_child_helper() {
        let Ok(path) = std::env::var("PLOTFAST_CRASH_TEST_PATH") else {
            return;
        };
        let registry = ProjectRegistry::new();
        let opened = registry.open_project(&path).unwrap();
        let hot = registry.get(&opened.handle).unwrap();
        let sample_id = std::env::var("PLOTFAST_CRASH_TEST_ID")
            .unwrap_or_else(|_| "committed-before-kill".into());
        hot.with_conn_mut(|conn| {
            apply_command(
                conn,
                &HistoryCommand::AddSample {
                    id: sample_id,
                    name: "Persistida".into(),
                    formula: Some("Fe2O3".into()),
                },
            )
            .unwrap();
        });
        println!("CRASH_READY");
        let _ = std::io::stdout().flush();
        loop {
            std::thread::sleep(std::time::Duration::from_secs(1));
        }
    }

    #[test]
    fn forced_process_kill_recovers_committed_history_and_integrity() {
        let path = temp_project();
        {
            let conn = open_with_wal(&path).unwrap();
            create_schema(&conn).unwrap();
            write_header(&conn, PLOTFAST_SCHEMA_VERSION).unwrap();
            conn.execute(
                "INSERT INTO measurement (id, sample_id, technique) VALUES ('raw-measurement', NULL, 'Generic')",
                [],
            )
            .unwrap();
            conn.execute(
                "INSERT INTO raw_file (id, measurement_id, content) VALUES ('raw-file', 'raw-measurement', X'010203')",
                [],
            )
            .unwrap();
            conn.execute(
                "INSERT INTO dataset (id, raw_file_id, n_rows, n_chunks) VALUES ('raw-dataset', 'raw-file', 1, 1)",
                [],
            )
            .unwrap();
            conn.execute(
                "INSERT INTO dataset_chunk (dataset_id, chunk_index, bytes) VALUES ('raw-dataset', 0, X'090807')",
                [],
            )
            .unwrap();
        }

        let executable = std::env::current_exe().unwrap();
        for crash_index in 0..3 {
            let mut child = Command::new(&executable)
                .args([
                    "--exact",
                    "recovery::tests::crash_child_helper",
                    "--nocapture",
                ])
                .env("PLOTFAST_CRASH_TEST_PATH", &path)
                .env(
                    "PLOTFAST_CRASH_TEST_ID",
                    format!("committed-before-kill-{crash_index}"),
                )
                .stdout(Stdio::piped())
                .stderr(Stdio::inherit())
                .spawn()
                .unwrap();
            let stdout = child.stdout.take().unwrap();
            let mut reader = BufReader::new(stdout);
            let mut ready = false;
            let mut line = String::new();
            while reader.read_line(&mut line).unwrap_or(0) > 0 {
                if line.contains("CRASH_READY") {
                    ready = true;
                    break;
                }
                line.clear();
            }
            assert!(ready, "subprocess não confirmou commit antes do kill");
            child.kill().unwrap();
            let _ = child.wait();

            let registry = ProjectRegistry::new();
            let opened = registry.open_project(&path).unwrap();
            assert_eq!(opened.tree.sample_count, crash_index + 1);
            let hot = registry.get(&opened.handle).unwrap();
            let raw_chunk = hot
                .with_conn(|conn| crate::tree::read_dataset_chunk(conn, "raw-dataset", 0).unwrap());
            assert_eq!(
                raw_chunk,
                [9, 8, 7],
                "o bloco bruto deve sobreviver ao kill"
            );
            let raw_file = hot.with_conn(|conn| {
                conn.query_row(
                    "SELECT content FROM raw_file WHERE id='raw-file'",
                    [],
                    |row| row.get::<_, Vec<u8>>(0),
                )
                .unwrap()
            });
            assert_eq!(
                raw_file,
                [1, 2, 3],
                "o arquivo bruto deve sobreviver ao kill"
            );
            let report = registry.recovery_report(&opened.handle).unwrap();
            assert!(report.integrity_ok);
            assert_eq!(report.history_count, (crash_index + 1) as i64);
            assert!(report.last_committed_seq.is_some());
            registry.close_project(&opened.handle).unwrap();
        }
        cleanup(&path);
    }
}

fn ensure_history_hash_columns(conn: &Connection) -> rusqlite::Result<()> {
    let mut statement = conn.prepare("PRAGMA table_info(history)")?;
    let columns = statement
        .query_map([], |row| row.get::<_, String>(1))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    if !columns.iter().any(|column| column == "command_hash") {
        conn.execute("ALTER TABLE history ADD COLUMN command_hash TEXT", [])?;
    }
    if !columns.iter().any(|column| column == "inverse_hash") {
        conn.execute("ALTER TABLE history ADD COLUMN inverse_hash TEXT", [])?;
    }
    Ok(())
}
