//! Árvore do explorador e leitura lazy dos blocos do projeto.
//!
//! As consultas da árvore selecionam apenas metadados escalares. BLOBs de
//! arquivos brutos e arrays não são carregados durante a abertura.

use rusqlite::{params, Connection, Result};
use serde::Serialize;
use std::io::Read;

use crate::project::{
    open_chunk_blob, open_existing, open_read_only, open_with_wal, read_application_id,
    read_user_version, resolve_schema_mode, OpenError, SchemaMode,
};
use crate::recovery::{begin_session, RecoveryReport};
use crate::schema::PLOTFAST_APPLICATION_ID;

/// Valida o cabeçalho antes de aplicar PRAGMAs de escrita. O caminho feliz não
/// faz `integrity_check`; a Tarefa 8 o condicionará à detecção de sessão suja.
pub fn open_validated(
    path: &str,
) -> Result<(Connection, SchemaMode, Option<RecoveryReport>), OpenError> {
    let header = open_existing(path)?;
    if read_application_id(&header)? != PLOTFAST_APPLICATION_ID {
        return Err(OpenError::NotPlotfast);
    }
    let user_version = read_user_version(&header)?;
    let mode = resolve_schema_mode(user_version);
    drop(header);
    let mut conn = if mode.read_only {
        open_read_only(path)?
    } else {
        open_with_wal(path)?
    };
    if !mode.read_only && user_version < crate::schema::PLOTFAST_SCHEMA_VERSION {
        crate::schema::migrate_schema(&mut conn, user_version)?;
    }
    let recovery_report = if mode.read_only {
        None
    } else {
        begin_session(&mut conn)?
    };
    Ok((conn, mode, recovery_report))
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MeasurementNode {
    pub id: String,
    pub technique: String,
    pub instrument_profile: Option<String>,
    pub acquired_at: Option<String>,
    pub dataset_id: Option<String>,
    pub n_rows: Option<i64>,
    pub n_chunks: Option<i64>,
    pub dataset_revision: Option<i64>,
    pub columns: Option<serde_json::Value>,
    pub has_inclusion_mask: bool,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SampleNode {
    pub id: String,
    pub name: String,
    pub formula: Option<String>,
    pub measurements: Vec<MeasurementNode>,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectTree {
    pub application_id_ok: bool,
    pub sample_count: i64,
    pub measurement_count: i64,
    pub samples: Vec<SampleNode>,
    pub loose_measurements: Vec<MeasurementNode>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenResult {
    pub handle: String,
    pub tree: ProjectTree,
    pub open_ms: f64,
    pub read_only: bool,
    pub too_new: Option<crate::project::SchemaTooNew>,
}

/// Monta árvore somente com colunas escalares; consultas não incluem BLOBs.
pub fn build_tree(conn: &Connection) -> Result<ProjectTree> {
    let sample_count: i64 = conn.query_row("SELECT count(*) FROM sample", [], |r| r.get(0))?;
    let measurement_count: i64 = conn.query_row(
        "SELECT count(*) FROM measurement m WHERE
         NOT EXISTS (SELECT 1 FROM raw_file r JOIN dataset d ON d.raw_file_id=r.id WHERE r.measurement_id=m.id)
         OR EXISTS (SELECT 1 FROM raw_file r JOIN dataset d ON d.raw_file_id=r.id WHERE r.measurement_id=m.id AND d.active=1)",
        [], |r| r.get(0),
    )?;
    let mut samples_stmt = conn.prepare("SELECT id, name, formula FROM sample ORDER BY id")?;
    let sample_rows = samples_stmt.query_map([], |r| {
        Ok((
            r.get::<_, String>(0)?,
            r.get::<_, Option<String>>(1)?,
            r.get::<_, Option<String>>(2)?,
        ))
    })?;
    let mut measurements_stmt = conn.prepare(
        "SELECT m.id, m.technique, m.instrument_profile, m.acquired_at, d.id, d.n_rows, d.n_chunks,
                d.revision, d.columns_json, (d.included_mask IS NOT NULL OR EXISTS(SELECT 1 FROM dataset_cell_edit e WHERE e.dataset_id=d.id AND e.column_id='__included__'))
         FROM measurement m LEFT JOIN raw_file r ON r.measurement_id=m.id
         LEFT JOIN dataset d ON d.raw_file_id=r.id WHERE m.sample_id=?1 AND (d.id IS NULL OR d.active=1) ORDER BY m.id",
    )?;
    let mut samples = Vec::with_capacity(sample_count as usize);
    for row in sample_rows {
        let (id, name, formula) = row?;
        let measurements = measurements_stmt
            .query_map([&id], measurement_from_row)?
            .collect::<Result<Vec<_>>>()?;
        samples.push(SampleNode {
            id,
            name: name.unwrap_or_default(),
            formula,
            measurements,
        });
    }
    let loose_measurements = conn.prepare(
        "SELECT m.id, m.technique, m.instrument_profile, m.acquired_at, d.id, d.n_rows, d.n_chunks,
                d.revision, d.columns_json, (d.included_mask IS NOT NULL OR EXISTS(SELECT 1 FROM dataset_cell_edit e WHERE e.dataset_id=d.id AND e.column_id='__included__'))
         FROM measurement m LEFT JOIN raw_file r ON r.measurement_id=m.id
         LEFT JOIN dataset d ON d.raw_file_id=r.id WHERE m.sample_id IS NULL AND (d.id IS NULL OR d.active=1) ORDER BY m.id",
    )?.query_map([], measurement_from_row)?.collect::<Result<Vec<_>>>()?;
    Ok(ProjectTree {
        application_id_ok: true,
        sample_count,
        measurement_count,
        samples,
        loose_measurements,
    })
}

fn measurement_from_row(row: &rusqlite::Row<'_>) -> Result<MeasurementNode> {
    let columns_json: Option<String> = row.get(8)?;
    Ok(MeasurementNode {
        id: row.get(0)?,
        technique: row.get::<_, Option<String>>(1)?.unwrap_or_default(),
        instrument_profile: row.get(2)?,
        acquired_at: row.get(3)?,
        dataset_id: row.get(4)?,
        n_rows: row.get(5)?,
        n_chunks: row.get(6)?,
        dataset_revision: row.get(7)?,
        columns: columns_json
            .map(|json| {
                serde_json::from_str(&json).map_err(|error| {
                    rusqlite::Error::FromSqlConversionFailure(
                        8,
                        rusqlite::types::Type::Text,
                        Box::new(error),
                    )
                })
            })
            .transpose()?,
        has_inclusion_mask: row.get(9)?,
    })
}

/// Lê somente o BLOB do bloco solicitado usando a conexão já quente.
pub fn read_dataset_chunk(
    conn: &Connection,
    dataset_id: &str,
    chunk_index: i64,
) -> Result<Vec<u8>> {
    let rowid = conn.query_row(
        "SELECT rowid FROM dataset_chunk WHERE dataset_id=?1 AND chunk_index=?2",
        params![dataset_id, chunk_index],
        |r| r.get(0),
    )?;
    let mut blob =
        open_chunk_blob(conn, "dataset_chunk", "bytes", rowid, true).map_err(|err| match err {
            crate::project::OpenError::Sqlite(sqlite) => sqlite,
            _ => rusqlite::Error::InvalidQuery,
        })?;
    let mut bytes = vec![0; blob.len()];
    blob.read_exact(&mut bytes)
        .map_err(|_| rusqlite::Error::InvalidQuery)?;
    Ok(bytes)
}

pub fn read_dataset_chunk_row_counts(conn: &Connection, dataset_id: &str) -> Result<Vec<u32>> {
    let mut statement = conn.prepare("SELECT chunk_index,substr(bytes,7,4) FROM dataset_chunk WHERE dataset_id=?1 ORDER BY chunk_index")?;
    let rows = statement
        .query_map([dataset_id], |row| {
            let index: i64 = row.get(0)?;
            let bytes: Vec<u8> = row.get(1)?;
            if bytes.len() != 4 || index < 0 {
                return Err(rusqlite::Error::InvalidQuery);
            }
            Ok((
                index as usize,
                u32::from_le_bytes(bytes.try_into().unwrap()),
            ))
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    if rows
        .iter()
        .enumerate()
        .any(|(index, (actual, _))| index != *actual)
    {
        return Err(rusqlite::Error::InvalidQuery);
    }
    Ok(rows.into_iter().map(|(_, count)| count).collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::project::{open_chunk_blob, write_header};
    use crate::schema::{create_schema, PLOTFAST_SCHEMA_VERSION};
    use std::io::Write;

    #[test]
    fn tree_contains_samples_and_loose_measurements_without_reading_blobs() {
        let conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        write_header(&conn, PLOTFAST_SCHEMA_VERSION).unwrap();
        conn.execute("INSERT INTO sample(id,name) VALUES ('s1','A')", [])
            .unwrap();
        conn.execute("INSERT INTO measurement(id,sample_id,technique) VALUES ('m1','s1','DRX'),('m2',NULL,'Genérica')", []).unwrap();
        conn.execute(
            "INSERT INTO raw_file(id,measurement_id,content) VALUES ('r1','m1',zeroblob(1024))",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO dataset(id,raw_file_id,n_rows,n_chunks) VALUES ('d1','r1',7,1)",
            [],
        )
        .unwrap();
        let tree = build_tree(&conn).unwrap();
        assert_eq!(tree.sample_count, 1);
        assert_eq!(tree.measurement_count, 2);
        assert_eq!(tree.samples[0].measurements[0].n_rows, Some(7));
        assert_eq!(tree.loose_measurements[0].id, "m2");
    }

    #[test]
    fn lazy_read_returns_only_requested_chunk() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE dataset_chunk(dataset_id TEXT, chunk_index INTEGER, bytes BLOB);",
        )
        .unwrap();
        conn.execute("INSERT INTO dataset_chunk VALUES('d',0,zeroblob(4))", [])
            .unwrap();
        let rowid = conn.last_insert_rowid();
        {
            let mut blob = open_chunk_blob(&conn, "dataset_chunk", "bytes", rowid, false).unwrap();
            blob.write_all(&[1, 2, 3, 4]).unwrap();
        }
        assert_eq!(read_dataset_chunk(&conn, "d", 0).unwrap(), [1, 2, 3, 4]);
    }
}
