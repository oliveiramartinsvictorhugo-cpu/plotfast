//! Sessões temporárias de importação: BLOBs chegam por IPC cru e só entram no
//! documento científico quando `ImportTextDataset` é aplicado ao histórico.

use rusqlite::{params, Connection};
use serde::Deserialize;

use crate::history::Command;

const FIXED_HEADER_BYTES: usize = 21;
const MAX_RAW_IMPORT_BYTES: i64 = 1_073_741_824;
const MAX_CHUNK_BYTES: usize = 256 * 1024;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeginTextImportSession {
    pub command: Command,
    pub chunk_sizes: Vec<i64>,
}

#[derive(Debug, Clone, Copy)]
pub enum ImportStream {
    Raw,
    Dataset,
}

pub struct ImportChunkRequest {
    pub handle: String,
    pub session_id: String,
    pub stream: ImportStream,
    pub chunk_index: i64,
    pub offset: usize,
    pub bytes: Vec<u8>,
}

pub fn parse_raw_chunk(payload: &[u8]) -> Result<ImportChunkRequest, String> {
    if payload.len() < FIXED_HEADER_BYTES || &payload[0..4] != b"PFIC" {
        return Err("cabeçalho de bloco de importação inválido".into());
    }
    let stream = match payload[4] {
        0 => ImportStream::Raw,
        1 => ImportStream::Dataset,
        _ => return Err("tipo de bloco de importação desconhecido".into()),
    };
    let handle_len = u16::from_le_bytes([payload[5], payload[6]]) as usize;
    let session_len = u16::from_le_bytes([payload[7], payload[8]]) as usize;
    let chunk_index = u32::from_le_bytes(payload[9..13].try_into().unwrap()) as i64;
    let offset = usize::try_from(u64::from_le_bytes(payload[13..21].try_into().unwrap()))
        .map_err(|_| "offset de bloco excede o limite local")?;
    let data_start = FIXED_HEADER_BYTES + handle_len + session_len;
    if data_start > payload.len() {
        return Err("IDs truncados no bloco de importação".into());
    }
    let handle = std::str::from_utf8(&payload[FIXED_HEADER_BYTES..FIXED_HEADER_BYTES + handle_len])
        .map_err(|_| "handle UTF-8 inválido")?
        .to_owned();
    let session_id = std::str::from_utf8(&payload[FIXED_HEADER_BYTES + handle_len..data_start])
        .map_err(|_| "ID de sessão UTF-8 inválido")?
        .to_owned();
    Ok(ImportChunkRequest {
        handle,
        session_id,
        stream,
        chunk_index,
        offset,
        bytes: payload[data_start..].to_vec(),
    })
}

pub fn begin(conn: &Connection, session: BeginTextImportSession) -> Result<(), String> {
    let Command::ImportTextDataset {
        session_id,
        size_bytes,
        n_chunks,
        ..
    } = &session.command
    else {
        return Err("beginTextImport exige ImportTextDataset".into());
    };
    if *size_bytes < 0 || *size_bytes > MAX_RAW_IMPORT_BYTES {
        return Err("arquivo bruto excede o limite de 1 GiB".into());
    }
    if session.chunk_sizes.len() as i64 != *n_chunks
        || session
            .chunk_sizes
            .iter()
            .any(|size| *size <= 0 || *size > MAX_CHUNK_BYTES as i64)
    {
        return Err("dimensões dos blocos de dataset inválidas".into());
    }
    conn.execute_batch(
        "CREATE TEMP TABLE IF NOT EXISTS pf_import_stage (
             session_id TEXT PRIMARY KEY,
             raw_size INTEGER NOT NULL,
             raw_received INTEGER NOT NULL DEFAULT 0,
             raw_content BLOB NOT NULL
         );
         CREATE TEMP TABLE IF NOT EXISTS pf_import_stage_chunk (
             session_id TEXT NOT NULL,
             chunk_index INTEGER NOT NULL,
             expected_size INTEGER NOT NULL,
             received_size INTEGER NOT NULL DEFAULT 0,
             bytes BLOB NOT NULL,
             PRIMARY KEY(session_id, chunk_index)
         );",
    )
    .map_err(|error| error.to_string())?;
    conn.execute(
        "INSERT INTO temp.pf_import_stage(session_id,raw_size,raw_content) VALUES (?1,?2,zeroblob(?2))",
        params![session_id, size_bytes],
    ).map_err(|error| error.to_string())?;
    for (index, size) in session.chunk_sizes.iter().enumerate() {
        conn.execute(
            "INSERT INTO temp.pf_import_stage_chunk(session_id,chunk_index,expected_size,bytes)
             VALUES (?1,?2,?3,zeroblob(?3))",
            params![session_id, index as i64, size],
        )
        .map_err(|error| error.to_string())?;
    }
    Ok(())
}

pub fn write_chunk(conn: &Connection, request: ImportChunkRequest) -> Result<(), String> {
    if request.bytes.is_empty() || request.bytes.len() > MAX_CHUNK_BYTES {
        return Err("o bloco de importação deve conter de 1 a 256 KiB".into());
    }
    let (table, index, expected, received, rowid) = match request.stream {
        ImportStream::Raw => {
            if request.chunk_index != 0 {
                return Err("índice do arquivo bruto deve ser zero".into());
            }
            let (expected, received, rowid) = conn.query_row(
                "SELECT raw_size,raw_received,rowid FROM temp.pf_import_stage WHERE session_id=?1",
                [&request.session_id],
                |row| Ok((row.get::<_, i64>(0)?, row.get::<_, i64>(1)?, row.get::<_, i64>(2)?)),
            ).map_err(|error| error.to_string())?;
            ("pf_import_stage", 0_i64, expected, received, rowid)
        }
        ImportStream::Dataset => {
            let (expected, received, rowid) = conn
                .query_row(
                    "SELECT expected_size,received_size,rowid FROM temp.pf_import_stage_chunk
                 WHERE session_id=?1 AND chunk_index=?2",
                    params![request.session_id, request.chunk_index],
                    |row| {
                        Ok((
                            row.get::<_, i64>(0)?,
                            row.get::<_, i64>(1)?,
                            row.get::<_, i64>(2)?,
                        ))
                    },
                )
                .map_err(|error| error.to_string())?;
            (
                "pf_import_stage_chunk",
                request.chunk_index,
                expected,
                received,
                rowid,
            )
        }
    };
    if request.offset != received as usize
        || request.offset.saturating_add(request.bytes.len()) > expected as usize
    {
        return Err("offset ou tamanho de bloco fora da sessão".into());
    }
    {
        let column = if table == "pf_import_stage" {
            "raw_content"
        } else {
            "bytes"
        };
        let mut blob = conn
            .blob_open("temp", table, column, rowid, false)
            .map_err(|error| error.to_string())?;
        blob.write_all_at(&request.bytes, request.offset)
            .map_err(|error| error.to_string())?;
    }
    match request.stream {
        ImportStream::Raw => {
            conn.execute(
                "UPDATE temp.pf_import_stage SET raw_received=raw_received+?1 WHERE session_id=?2",
                params![request.bytes.len() as i64, request.session_id],
            )
            .map_err(|error| error.to_string())?;
        }
        ImportStream::Dataset => {
            conn.execute(
                "UPDATE temp.pf_import_stage_chunk SET received_size=received_size+?1
                          WHERE session_id=?2 AND chunk_index=?3",
                params![request.bytes.len() as i64, request.session_id, index],
            )
            .map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

pub fn abort(conn: &Connection, session_id: &str) -> Result<(), String> {
    conn.execute(
        "DELETE FROM temp.pf_import_stage_chunk WHERE session_id=?1",
        [session_id],
    )
    .map_err(|error| error.to_string())?;
    conn.execute(
        "DELETE FROM temp.pf_import_stage WHERE session_id=?1",
        [session_id],
    )
    .map_err(|error| error.to_string())?;
    Ok(())
}

pub fn is_complete(
    conn: &Connection,
    session_id: &str,
    chunk_count: i64,
) -> Result<bool, rusqlite::Error> {
    let raw_complete: bool = conn.query_row(
        "SELECT raw_size=raw_received FROM temp.pf_import_stage WHERE session_id=?1",
        [session_id],
        |row| row.get(0),
    )?;
    let (count, incomplete): (i64, i64) = conn.query_row(
        "SELECT count(*),sum(CASE WHEN expected_size<>received_size THEN 1 ELSE 0 END)
         FROM temp.pf_import_stage_chunk WHERE session_id=?1",
        [session_id],
        |row| Ok((row.get(0)?, row.get::<_, Option<i64>>(1)?.unwrap_or(0))),
    )?;
    Ok(raw_complete && count == chunk_count && incomplete == 0)
}
