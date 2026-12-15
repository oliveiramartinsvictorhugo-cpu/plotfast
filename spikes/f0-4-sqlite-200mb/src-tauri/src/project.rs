//! Camada de projeto `.plotfast` (SQLite) do Spike F0-4.
//!
//! Esta Tarefa 2 entrega apenas o **esqueleto**: tipos e funções com a forma
//! final, mas a lógica pesada (gerador de 200 MB, árvore real, salvamento
//! incremental, recuperação após kill) entra nas Tarefas 3–6. Os helpers de
//! PRAGMA/BLOB foram verificados na Tarefa 1 e continuam cobertos por testes.

use rusqlite::blob::Blob;
use rusqlite::{Connection, Result, MAIN_DB};

/// `application_id` do `.plotfast` — "PLFT" (Seção 5 do plano).
pub const PLOTFAST_APPLICATION_ID: i32 = 0x504C_4654;

/// Versão de esquema escrita em `user_version` (esboço do spike; não é o
/// esquema final — Seção 5).
pub const PLOTFAST_SCHEMA_VERSION: i32 = 1;

/// Abre uma conexão e aplica os PRAGMAs de persistência do plano.
///
/// `journal_mode = WAL` é a base do salvamento incremental e da recuperação;
/// `synchronous = NORMAL` é o par recomendado com WAL (trade-off medido na
/// Tarefa 7). Para WAL em arquivo, `journal_mode` devolve o modo aplicado.
pub fn open_with_wal(path: &str) -> Result<Connection> {
    let conn = Connection::open(path)?;
    let mut mode = String::new();
    conn.pragma_update_and_check(None, "journal_mode", "WAL", |row| {
        mode = row.get::<_, String>(0)?;
        Ok(())
    })?;
    debug_assert_eq!(mode.to_lowercase(), "wal");
    conn.pragma_update(None, "synchronous", "NORMAL")?;
    Ok(conn)
}

/// Grava o `application_id` e o `user_version` (esquema) no cabeçalho.
pub fn write_header(conn: &Connection, user_version: i32) -> Result<()> {
    conn.pragma_update(None, "application_id", PLOTFAST_APPLICATION_ID)?;
    conn.pragma_update(None, "user_version", user_version)?;
    Ok(())
}

/// Lê o `application_id` do cabeçalho — a abertura rejeita quem não bate
/// (fronteira de confiança: um `.plotfast` pode ser malicioso, Seção 4).
pub fn read_application_id(conn: &Connection) -> Result<i32> {
    let mut id = 0i32;
    conn.pragma_query(None, "application_id", |row| {
        id = row.get(0)?;
        Ok(())
    })?;
    Ok(id)
}

/// Roda `PRAGMA integrity_check` e devolve `true` se o resultado é "ok".
/// Usado na reabertura após o fechamento à força (Tarefa 6).
pub fn integrity_ok(conn: &Connection) -> Result<bool> {
    let mut ok = false;
    conn.pragma_query(None, "integrity_check", |row| {
        ok = row.get::<_, String>(0)? == "ok";
        Ok(())
    })?;
    Ok(ok)
}

/// Abre um BLOB para I/O incremental por bloco (feature `blob`) — leitura dos
/// arrays sob demanda sem materializar tudo (design.md §3/§5).
pub fn open_chunk_blob<'c>(
    conn: &'c Connection,
    table: &str,
    column: &str,
    rowid: i64,
    read_only: bool,
) -> Result<Blob<'c>> {
    conn.blob_open(MAIN_DB, table, column, rowid, read_only)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Read;

    #[test]
    fn header_roundtrip_and_integrity() {
        let conn = Connection::open_in_memory().unwrap();
        write_header(&conn, PLOTFAST_SCHEMA_VERSION).unwrap();
        assert_eq!(read_application_id(&conn).unwrap(), PLOTFAST_APPLICATION_ID);
        assert!(integrity_ok(&conn).unwrap());
    }

    #[test]
    fn incremental_blob_read() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("CREATE TABLE dataset_chunk (bytes BLOB);")
            .unwrap();
        conn.execute("INSERT INTO dataset_chunk (bytes) VALUES (ZEROBLOB(8))", [])
            .unwrap();
        let rowid = conn.last_insert_rowid();
        {
            let mut w = open_chunk_blob(&conn, "dataset_chunk", "bytes", rowid, false).unwrap();
            w.write_at(&[1, 2, 3, 4, 5, 6, 7, 8], 0).unwrap();
        }
        let mut r = open_chunk_blob(&conn, "dataset_chunk", "bytes", rowid, true).unwrap();
        let mut buf = [0u8; 8];
        r.read_exact(&mut buf).unwrap();
        assert_eq!(buf, [1, 2, 3, 4, 5, 6, 7, 8]);
    }

    #[test]
    fn wal_mode_on_file() {
        let dir = std::env::temp_dir();
        let path = dir.join(format!("plotfast_f0_4_{}.plotfast", std::process::id()));
        let path_str = path.to_str().unwrap();
        {
            let conn = open_with_wal(path_str).unwrap();
            write_header(&conn, PLOTFAST_SCHEMA_VERSION).unwrap();
            let mode: String = conn
                .query_row("PRAGMA journal_mode", [], |row| row.get(0))
                .unwrap();
            assert_eq!(mode.to_lowercase(), "wal");
        }
        let _ = std::fs::remove_file(&path);
        let _ = std::fs::remove_file(path.with_extension("plotfast-wal"));
        let _ = std::fs::remove_file(path.with_extension("plotfast-shm"));
    }
}
