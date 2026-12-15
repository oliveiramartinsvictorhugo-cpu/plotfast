//! Esboço de esquema `.plotfast` do Spike F0-4 (Seção 5 do plano).
//!
//! NÃO é o esquema final — é o esboço de medição do spike. As tabelas seguem o
//! "Esboço do esquema" da Seção 5; `dataset_chunk` materializa a decisão de
//! **arrays em BLOBs divididos em blocos** (Opção B do `design.md` §3), em vez
//! de um BLOB único por `dataset`.

use rusqlite::{Connection, Result};

/// Tamanho de bloco do BLOB usado na geração (design.md §3: candidatos
/// 64 KiB / 256 KiB / 1 MiB; a Tarefa 7 mede e escolhe o vencedor). 256 KiB é o
/// ponto de partida — equilíbrio entre overhead de linhas e leitura parcial.
pub const CHUNK_BYTES: usize = 256 * 1024;

/// Aplica o esboço de esquema da Seção 5 + a tabela de blocos.
pub fn create_schema(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        r#"
        CREATE TABLE sample (
            id TEXT PRIMARY KEY,
            name TEXT,
            formula TEXT,
            molar_mass_g_mol REAL,
            mass_mg REAL,
            notes TEXT
        );
        CREATE TABLE measurement (
            id TEXT PRIMARY KEY,
            sample_id TEXT REFERENCES sample(id),
            technique TEXT,
            instrument_profile TEXT,
            acquired_at TEXT,
            meta_json TEXT
        );
        CREATE TABLE raw_file (
            id TEXT PRIMARY KEY,
            measurement_id TEXT REFERENCES measurement(id),
            name TEXT,
            sha256 TEXT,
            size_bytes INTEGER,
            storage TEXT CHECK (storage IN ('embedded','linked')),
            link_path TEXT,
            content BLOB
        );
        CREATE TABLE dataset (
            id TEXT PRIMARY KEY,
            raw_file_id TEXT REFERENCES raw_file(id),
            importer TEXT,
            importer_version TEXT,
            columns_json TEXT,
            n_rows INTEGER,
            -- Arrays NÃO ficam aqui: vão para dataset_chunk (BLOB em blocos).
            n_chunks INTEGER,
            chunk_bytes INTEGER
        );
        -- Arrays grandes divididos em blocos de tamanho fixo (design.md §3).
        CREATE TABLE dataset_chunk (
            dataset_id TEXT REFERENCES dataset(id),
            chunk_index INTEGER,
            bytes BLOB,
            PRIMARY KEY (dataset_id, chunk_index)
        );
        CREATE TABLE step (
            id TEXT PRIMARY KEY,
            dataset_id TEXT REFERENCES dataset(id),
            position INTEGER,
            kind TEXT,
            kind_version INTEGER,
            params_json TEXT,
            enabled INTEGER
        );
        CREATE TABLE analysis (
            id TEXT PRIMARY KEY,
            dataset_id TEXT REFERENCES dataset(id),
            model_id TEXT,
            model_version TEXT,
            engine TEXT,
            settings_json TEXT,
            result_json TEXT
        );
        CREATE TABLE figure (
            id TEXT PRIMARY KEY,
            spec_json TEXT,
            preset TEXT
        );
        CREATE TABLE history (
            seq INTEGER PRIMARY KEY AUTOINCREMENT,
            ts TEXT,
            command TEXT,
            patch_json TEXT,
            inverse_json TEXT
        );
        "#,
    )
}
