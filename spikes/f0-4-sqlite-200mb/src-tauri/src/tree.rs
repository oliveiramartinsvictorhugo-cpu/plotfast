//! Abertura rápida e árvore do explorador (só metadados) — Spike F0-4, Tarefa 4.
//!
//! Regra central (Seção 5 / `design.md` §5): a árvore lê **apenas colunas de
//! metadados**; nunca toca em `raw_file.content` nem em `dataset_chunk.bytes`.
//! Os arrays grandes são lidos **sob demanda, por bloco**, via I/O incremental
//! de BLOB (`read_dataset_chunk`). Assim a abertura de um `.plotfast` de 200 MB
//! não materializa os ~200 MB de arrays.

use crate::project::{self, open_chunk_blob};
use rusqlite::{params, Connection, Result};
use serde::Serialize;
use std::io::Read;

/// Nó de medição (metadados de aquisição; sem arrays).
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MeasurementNode {
    pub id: String,
    pub technique: String,
    pub instrument_profile: String,
    pub acquired_at: String,
    /// Metadados do dataset ligado (quando houver): nº de linhas e de blocos.
    /// `n_rows`/`n_chunks` vêm de colunas escalares — não leem os blocos.
    pub dataset_id: Option<String>,
    pub n_rows: Option<i64>,
    pub n_chunks: Option<i64>,
}

/// Nó de amostra com as suas medições (agrupáveis por técnica na UI).
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SampleNode {
    pub id: String,
    pub name: String,
    pub formula: Option<String>,
    pub measurements: Vec<MeasurementNode>,
}

/// Árvore do projeto (só metadados) + resultado da validação de abertura.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectTree {
    pub application_id_ok: bool,
    pub integrity_ok: bool,
    pub sample_count: i64,
    pub measurement_count: i64,
    pub samples: Vec<SampleNode>,
}

/// Erro de abertura de um `.plotfast` não confiável (fronteira de confiança,
/// Seção 4). Mapeado para `String` no comando Tauri.
#[derive(Debug)]
pub enum OpenError {
    Sqlite(rusqlite::Error),
    NotPlotfast { found: i32 },
    IntegrityFailed,
}

impl std::fmt::Display for OpenError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            OpenError::Sqlite(e) => write!(f, "erro SQLite: {e}"),
            OpenError::NotPlotfast { found } => write!(
                f,
                "não é um .plotfast (application_id = {found:#010x}, esperado {:#010x})",
                project::PLOTFAST_APPLICATION_ID
            ),
            OpenError::IntegrityFailed => {
                write!(f, "integrity_check falhou: arquivo corrompido")
            }
        }
    }
}

impl From<rusqlite::Error> for OpenError {
    fn from(e: rusqlite::Error) -> Self {
        OpenError::Sqlite(e)
    }
}

/// Abre e **valida** um `.plotfast` como arquivo não confiável: WAL +
/// `synchronous=NORMAL`, confere `application_id` e `integrity_check`.
/// Falha cedo se não for um `.plotfast` ou se a integridade não passar.
pub fn open_validated(path: &str) -> std::result::Result<Connection, OpenError> {
    let conn = project::open_with_wal(path)?;
    let id = project::read_application_id(&conn)?;
    if id != project::PLOTFAST_APPLICATION_ID {
        return Err(OpenError::NotPlotfast { found: id });
    }
    if !project::integrity_ok(&conn)? {
        return Err(OpenError::IntegrityFailed);
    }
    Ok(conn)
}

/// Monta a árvore do explorador lendo **só metadados**. Nenhuma coluna BLOB
/// (`raw_file.content`, `dataset_chunk.bytes`) é consultada.
pub fn build_tree(conn: &Connection) -> Result<ProjectTree> {
    let sample_count: i64 = conn.query_row("SELECT count(*) FROM sample", [], |r| r.get(0))?;
    let measurement_count: i64 =
        conn.query_row("SELECT count(*) FROM measurement", [], |r| r.get(0))?;

    let mut samples = Vec::with_capacity(sample_count as usize);
    let mut stmt_s = conn.prepare("SELECT id, name, formula FROM sample ORDER BY id")?;
    let sample_rows = stmt_s.query_map([], |r| {
        Ok((
            r.get::<_, String>(0)?,
            r.get::<_, Option<String>>(1)?,
            r.get::<_, Option<String>>(2)?,
        ))
    })?;

    // Uma consulta de medições por amostra, juntando metadados do dataset
    // (LEFT JOIN): nenhum BLOB envolvido. `n_rows`/`n_chunks` são escalares.
    let mut stmt_m = conn.prepare(
        "SELECT m.id, m.technique, m.instrument_profile, m.acquired_at, \
                d.id, d.n_rows, d.n_chunks \
         FROM measurement m \
         LEFT JOIN dataset d ON d.raw_file_id IN \
             (SELECT id FROM raw_file WHERE measurement_id = m.id) \
         WHERE m.sample_id = ?1 \
         ORDER BY m.id",
    )?;

    for row in sample_rows {
        let (sid, name, formula) = row?;
        let measurements = stmt_m
            .query_map(params![sid], |r| {
                Ok(MeasurementNode {
                    id: r.get(0)?,
                    technique: r.get::<_, Option<String>>(1)?.unwrap_or_default(),
                    instrument_profile: r.get::<_, Option<String>>(2)?.unwrap_or_default(),
                    acquired_at: r.get::<_, Option<String>>(3)?.unwrap_or_default(),
                    dataset_id: r.get(4)?,
                    n_rows: r.get(5)?,
                    n_chunks: r.get(6)?,
                })
            })?
            .collect::<Result<Vec<_>>>()?;
        samples.push(SampleNode {
            id: sid,
            name: name.unwrap_or_default(),
            formula,
            measurements,
        });
    }

    Ok(ProjectTree {
        application_id_ok: true,
        integrity_ok: true,
        sample_count,
        measurement_count,
        samples,
    })
}

/// Lê **um bloco** de um dataset sob demanda, por I/O incremental de BLOB
/// (`blob_open`), sem carregar os demais blocos. Prova a leitura lazy dos
/// arrays (design.md §5). Devolve os bytes crus do bloco pedido.
pub fn read_dataset_chunk(
    conn: &Connection,
    dataset_id: &str,
    chunk_index: i64,
) -> Result<Vec<u8>> {
    // rowid da linha do bloco pedido; só metadados até aqui.
    let rowid: i64 = conn.query_row(
        "SELECT rowid FROM dataset_chunk WHERE dataset_id = ?1 AND chunk_index = ?2",
        params![dataset_id, chunk_index],
        |r| r.get(0),
    )?;
    let mut blob = open_chunk_blob(conn, "dataset_chunk", "bytes", rowid, true)?;
    let mut buf = vec![0u8; blob.len()];
    blob.read_exact(&mut buf)?;
    Ok(buf)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::gen::{generate, GenConfig};

    fn tiny() -> GenConfig {
        GenConfig {
            seed: 7,
            samples: 3,
            measurements_per_sample: 2,
            points_per_dataset: 2_000,
            raw_file_bytes: 512,
            steps_per_dataset: 1,
        }
    }

    fn tmp(name: &str) -> String {
        std::env::temp_dir()
            .join(format!(
                "plotfast_tree_{}_{}.plotfast",
                std::process::id(),
                name
            ))
            .to_string_lossy()
            .into_owned()
    }

    fn cleanup(path: &str) {
        let _ = std::fs::remove_file(path);
        let _ = std::fs::remove_file(format!("{path}-wal"));
        let _ = std::fs::remove_file(format!("{path}-shm"));
    }

    #[test]
    fn open_rejects_non_plotfast() {
        // Banco SQLite válido, mas sem o application_id do PlotFast.
        let path = tmp("notplf");
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch("CREATE TABLE t(x);").unwrap();
        }
        match open_validated(&path) {
            Err(OpenError::NotPlotfast { .. }) => {}
            other => panic!("esperava NotPlotfast, veio {other:?}"),
        }
        cleanup(&path);
    }

    #[test]
    fn tree_has_metadata_and_counts() {
        let path = tmp("tree");
        let cfg = tiny();
        generate(&path, &cfg).unwrap();
        let conn = open_validated(&path).unwrap();
        let tree = build_tree(&conn).unwrap();

        assert_eq!(tree.sample_count, cfg.samples as i64);
        assert_eq!(
            tree.measurement_count,
            (cfg.samples * cfg.measurements_per_sample) as i64
        );
        assert_eq!(tree.samples.len(), cfg.samples);
        let first_meas = &tree.samples[0].measurements[0];
        assert_eq!(first_meas.technique, "DRX");
        // n_rows vem de coluna escalar; não leu blocos.
        assert_eq!(first_meas.n_rows, Some(cfg.points_per_dataset as i64));
        assert!(first_meas.dataset_id.is_some());
        drop(conn);
        cleanup(&path);
    }

    #[test]
    fn lazy_chunk_read_matches_first_bytes() {
        let path = tmp("lazy");
        let cfg = tiny();
        generate(&path, &cfg).unwrap();
        let conn = open_validated(&path).unwrap();
        let tree = build_tree(&conn).unwrap();
        let ds = tree.samples[0].measurements[0].dataset_id.clone().unwrap();

        // Lê só o bloco 0, sob demanda. O primeiro f64 (x do ponto 0) = 0.0.
        let chunk0 = read_dataset_chunk(&conn, &ds, 0).unwrap();
        assert!(chunk0.len() >= 8);
        let mut first = [0u8; 8];
        first.copy_from_slice(&chunk0[0..8]);
        assert_eq!(f64::from_le_bytes(first), 0.0);
        drop(conn);
        cleanup(&path);
    }
}
