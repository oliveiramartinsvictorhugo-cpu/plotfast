//! Esquema de produção v1 do arquivo `.plotfast` (design.md §4; Seção 5 do plano).
//!
//! Promovido do esboço de medição do Spike F0-4 (`schema.rs`) para produção. As
//! tabelas seguem a Seção 5; `dataset_chunk` materializa a decisão de arrays em
//! **BLOBs divididos em blocos de 256 KiB** (ADR-0005). Produção acrescenta
//! `history_cursor` (ponteiro durável de desfazer/refazer, R5.4) e
//! `checkpoint_mark` (pontos de controle nomeados, R5.5 / Seção 5).

use rusqlite::{Connection, Result};

/// `application_id` do `.plotfast` — "PLFT" em ASCII (Seção 5; ADR-0005). A
/// abertura rejeita quem não bate (fronteira de confiança, Seção 4).
pub const PLOTFAST_APPLICATION_ID: i32 = 0x504C_4654;

/// Versão do esquema de produção, gravada em `user_version`. Migração só para
/// frente: versão maior abre em somente leitura (R3.4).
pub const PLOTFAST_SCHEMA_VERSION: i32 = 1;

/// Tamanho de bloco do BLOB dos arrays (ADR-0005; confirmado pelo Spike F0-4:
/// 256 KiB, sem compressão inicial). Os arrays nunca viram JSON de números.
pub const CHUNK_BYTES: usize = 256 * 1024;

/// Cria o esquema de produção v1 num banco recém-criado.
///
/// Não grava o cabeçalho (`application_id`/`user_version`): isso é
/// responsabilidade de [`crate::project::write_header`], chamado pelo criador do
/// projeto. Assim `create_schema` pode ser testado isoladamente.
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
        -- Arrays grandes divididos em blocos de 256 KiB (ADR-0005), lidos sob demanda.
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
        -- Log imutável de comandos (comando + inverso): alimenta desfazer/refazer
        -- e auditoria (Seção 5; reversibilidade, AGENTS.md §3).
        CREATE TABLE history (
            seq INTEGER PRIMARY KEY AUTOINCREMENT,
            ts TEXT,
            command TEXT,
            patch_json TEXT,
            inverse_json TEXT,
            command_hash TEXT,
            inverse_hash TEXT
        );
        -- Ponteiro durável de desfazer/refazer: nº de comandos ativos (R5.4). O
        -- redo são os comandos de seq acima do cursor ainda não descartados.
        CREATE TABLE history_cursor (
            id INTEGER PRIMARY KEY CHECK (id = 0),
            position INTEGER NOT NULL
        );
        INSERT INTO history_cursor (id, position) VALUES (0, 0);
        -- Pontos de controle nomeados sobre uma posição do histórico (R5.5).
        CREATE TABLE checkpoint_mark (
            name TEXT PRIMARY KEY,
            seq INTEGER REFERENCES history(seq),
            created_at TEXT
        );
        -- Marcador durável de sessão: 1 significa que a última instância não
        -- concluiu close_project; a recuperação então executa integrity_check.
        CREATE TABLE app_state (
            id INTEGER PRIMARY KEY CHECK (id = 0),
            session_open INTEGER NOT NULL CHECK (session_open IN (0, 1))
        );
        INSERT INTO app_state (id, session_open) VALUES (0, 0);
        "#,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn create_schema_builds_all_tables() {
        let conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        let expected = [
            "sample",
            "measurement",
            "raw_file",
            "dataset",
            "dataset_chunk",
            "step",
            "analysis",
            "figure",
            "history",
            "history_cursor",
            "checkpoint_mark",
            "app_state",
        ];
        for t in expected {
            let n: i64 = conn
                .query_row(
                    "SELECT count(*) FROM sqlite_master WHERE type='table' AND name=?1",
                    [t],
                    |r| r.get(0),
                )
                .unwrap();
            assert_eq!(n, 1, "tabela ausente: {t}");
        }
    }

    #[test]
    fn history_cursor_starts_at_zero() {
        let conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        let pos: i64 = conn
            .query_row("SELECT position FROM history_cursor WHERE id=0", [], |r| {
                r.get(0)
            })
            .unwrap();
        assert_eq!(pos, 0);
    }

    #[test]
    fn chunk_bytes_is_256_kib() {
        assert_eq!(CHUNK_BYTES, 262_144);
    }
}
