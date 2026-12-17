//! Camada de abertura/validação do arquivo `.plotfast` (SQLite WAL).
//!
//! Promovido do Spike F0-4 (`project.rs`) para produção. Centraliza os PRAGMAs
//! de persistência (WAL + `synchronous = NORMAL`, ADR-0005), a leitura do
//! cabeçalho (`application_id`/`user_version`), a checagem de integridade e a
//! I/O incremental de BLOB (arrays em blocos, lidos sob demanda).
//!
//! Política de durabilidade (ADR-0005 exige explícita): **WAL + synchronous =
//! NORMAL**. Com WAL, `NORMAL` só arrisca perder a última transação não
//! consolidada numa queda do SO (não em `kill` de processo) e nunca corrompe; é
//! o par medido no Spike F0-4 (0,16 ms/commit, 45 quedas sem falha). `FULL`
//! custaria um `fsync` por commit sem ganho contra `kill` de processo.

use std::fmt;

use rusqlite::blob::Blob;
use rusqlite::wal::CheckpointMode;
use rusqlite::OpenFlags;
use rusqlite::{Connection, MAIN_DB};

use crate::schema::{PLOTFAST_APPLICATION_ID, PLOTFAST_SCHEMA_VERSION};

/// Falhas tipadas da abertura (R3.3): nunca silêncio.
///
/// Esquema mais novo **não** é erro fatal: abre em somente leitura com aviso
/// (ver [`SchemaMode::too_new`]), espelhando o `readOnly` do contrato TS
/// (Tarefa 3). Por isso não há variante `SchemaTooNew` aqui.
#[derive(Debug)]
pub enum OpenError {
    /// `application_id` não corresponde a um `.plotfast`.
    NotPlotfast,
    /// O mesmo arquivo já está aberto neste registro.
    ProjectAlreadyOpen,
    /// `PRAGMA integrity_check` != "ok" (rodado só após encerramento sujo).
    /// Construída pela recuperação (Tarefa 8); declarada aqui para o tipo ser
    /// estável desde já.
    #[allow(dead_code)]
    IntegrityFailed,
    /// Erro do SQLite/driver (I/O, etc.).
    Sqlite(rusqlite::Error),
}

impl fmt::Display for OpenError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            OpenError::NotPlotfast => {
                write!(f, "o arquivo não é um projeto .plotfast (application_id)")
            }
            OpenError::ProjectAlreadyOpen => write!(f, "o projeto já está aberto"),
            OpenError::IntegrityFailed => {
                write!(f, "falha de integridade do projeto (integrity_check)")
            }
            OpenError::Sqlite(e) => write!(f, "erro do SQLite: {e}"),
        }
    }
}

impl std::error::Error for OpenError {}

impl From<rusqlite::Error> for OpenError {
    fn from(e: rusqlite::Error) -> Self {
        OpenError::Sqlite(e)
    }
}

/// Abre uma conexão e aplica os PRAGMAs de persistência de produção.
///
/// `journal_mode = WAL` é a base do salvamento incremental e da recuperação;
/// `synchronous = NORMAL` é a política de durabilidade fixada (ADR-0005). Para
/// WAL em arquivo, `journal_mode` devolve o modo aplicado, que conferimos.
pub fn open_with_wal(path: &str) -> Result<Connection, OpenError> {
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

/// Cria um projeto PlotFast vazio sem substituir nenhum arquivo existente.
/// A reserva com `create_new` torna a recusa a sobrescrita atômica; depois o
/// SQLite instala o schema suportado e a política WAL/NORMAL de produção.
pub fn create_new_project(path: &str) -> Result<(), String> {
    use std::fs::OpenOptions;

    let project_path = std::path::Path::new(path);
    if !project_path
        .extension()
        .and_then(std::ffi::OsStr::to_str)
        .is_some_and(|extension| extension.eq_ignore_ascii_case("plotfast"))
    {
        return Err("O novo projeto precisa usar a extensão .plotfast.".into());
    }

    OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(project_path)
        .map_err(|error| {
            if error.kind() == std::io::ErrorKind::AlreadyExists {
                "Já existe um arquivo nesse local; escolha outro nome para não sobrescrever dados."
                    .to_string()
            } else {
                format!("Não foi possível criar o arquivo do projeto: {error}")
            }
        })?;

    let initialized = (|| {
        let conn = open_with_wal(path).map_err(|error| error.to_string())?;
        crate::schema::create_schema(&conn).map_err(|error| error.to_string())?;
        write_header(&conn, PLOTFAST_SCHEMA_VERSION).map_err(|error| error.to_string())
    })();

    if let Err(error) = initialized {
        let _ = std::fs::remove_file(project_path);
        let _ = std::fs::remove_file(format!("{path}-wal"));
        let _ = std::fs::remove_file(format!("{path}-shm"));
        return Err(error);
    }
    Ok(())
}

/// Abre um arquivo existente sem alterar seu cabeçalho antes da validação.
pub fn open_existing(path: &str) -> Result<Connection, OpenError> {
    Ok(Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )?)
}

/// Abre um esquema futuro estritamente em somente leitura.
pub fn open_read_only(path: &str) -> Result<Connection, OpenError> {
    Ok(Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )?)
}

/// Grava o `application_id` e o `user_version` (esquema) no cabeçalho. Chamado
/// ao criar um projeto novo, depois de [`crate::schema::create_schema`].
pub fn write_header(conn: &Connection, user_version: i32) -> Result<(), OpenError> {
    conn.pragma_update(None, "application_id", PLOTFAST_APPLICATION_ID)?;
    conn.pragma_update(None, "user_version", user_version)?;
    Ok(())
}

/// Lê o `application_id` do cabeçalho.
pub fn read_application_id(conn: &Connection) -> Result<i32, OpenError> {
    let mut id = 0i32;
    conn.pragma_query(None, "application_id", |row| {
        id = row.get(0)?;
        Ok(())
    })?;
    Ok(id)
}

/// Lê o `user_version` (versão do esquema) do cabeçalho.
pub fn read_user_version(conn: &Connection) -> Result<i32, OpenError> {
    let mut v = 0i32;
    conn.pragma_query(None, "user_version", |row| {
        v = row.get(0)?;
        Ok(())
    })?;
    Ok(v)
}

/// Roda `PRAGMA integrity_check` e devolve `true` se o resultado é "ok". Usado
/// **só após encerramento sujo** (não no caminho feliz — ele varre todas as
/// páginas e dominou os 223 ms da abertura no Spike F0-4). Ver `recovery.rs`.
pub fn integrity_ok(conn: &Connection) -> Result<bool, OpenError> {
    let mut ok = false;
    conn.pragma_query(None, "integrity_check", |row| {
        ok = row.get::<_, String>(0)? == "ok";
        Ok(())
    })?;
    Ok(ok)
}

/// Modo de abertura resolvido a partir do `user_version` (design.md §5.2; R3.4).
#[derive(Debug, PartialEq, Eq)]
pub struct SchemaMode {
    /// Abrir em somente leitura (esquema mais novo que o suportado).
    pub read_only: bool,
    /// Se `Some`, o esquema é mais novo: aviso para a UI (não é erro fatal).
    pub too_new: Option<SchemaTooNew>,
}

/// Detalhe do aviso de esquema mais novo (migração só para frente).
#[derive(Debug, PartialEq, Eq, Clone, Copy, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SchemaTooNew {
    pub found: i32,
    pub supported: i32,
}

/// Decide o modo de abertura pelo `user_version` (design.md §5.2):
/// - igual ao suportado → leitura e escrita;
/// - mais novo → **somente leitura com aviso** (`too_new`), nunca erro fatal;
/// - mais antigo → abre normal (a migração v0→v1 não existe ainda).
pub fn resolve_schema_mode(user_version: i32) -> SchemaMode {
    use std::cmp::Ordering;
    match user_version.cmp(&PLOTFAST_SCHEMA_VERSION) {
        Ordering::Equal | Ordering::Less => SchemaMode {
            read_only: false,
            too_new: None,
        },
        Ordering::Greater => SchemaMode {
            read_only: true,
            too_new: Some(SchemaTooNew {
                found: user_version,
                supported: PLOTFAST_SCHEMA_VERSION,
            }),
        },
    }
}

/// Checkpoint do WAL em modo TRUNCATE (devolve as frames ao arquivo principal e
/// zera o `-wal`). Política: em pontos lógicos (ex.: ao fechar), não a cada
/// alteração. Devolve `(frames_no_log, frames_aplicadas)`.
pub fn checkpoint_truncate(conn: &Connection) -> Result<(i32, i32), OpenError> {
    Ok(conn.wal_checkpoint_v2(None::<&str>, CheckpointMode::TRUNCATE)?)
}

/// Abre um BLOB para I/O incremental por bloco — leitura dos arrays sob demanda
/// sem materializar tudo (design.md §4; Tarefa 6 usa isto na árvore/leitura).
pub fn open_chunk_blob<'c>(
    conn: &'c Connection,
    table: &str,
    column: &str,
    rowid: i64,
    read_only: bool,
) -> Result<Blob<'c>, OpenError> {
    Ok(conn.blob_open(MAIN_DB, table, column, rowid, read_only)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::schema::{create_schema, PLOTFAST_APPLICATION_ID, PLOTFAST_SCHEMA_VERSION};
    use std::io::{Read, Write};

    fn tmp(name: &str) -> String {
        std::env::temp_dir()
            .join(format!(
                "plotfast_f1_1_project_{}_{}.plotfast",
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
    fn header_roundtrip() {
        let conn = Connection::open_in_memory().unwrap();
        write_header(&conn, PLOTFAST_SCHEMA_VERSION).unwrap();
        assert_eq!(read_application_id(&conn).unwrap(), PLOTFAST_APPLICATION_ID);
        assert_eq!(read_user_version(&conn).unwrap(), PLOTFAST_SCHEMA_VERSION);
    }

    #[test]
    fn wal_and_synchronous_applied_on_file() {
        let path = tmp("wal");
        {
            let conn = open_with_wal(&path).unwrap();
            let mode: String = conn
                .query_row("PRAGMA journal_mode", [], |r| r.get(0))
                .unwrap();
            assert_eq!(mode.to_lowercase(), "wal");
            // synchronous: NORMAL == 1 (OFF=0, NORMAL=1, FULL=2).
            let sync: i64 = conn
                .query_row("PRAGMA synchronous", [], |r| r.get(0))
                .unwrap();
            assert_eq!(sync, 1, "synchronous deve ser NORMAL (=1)");
        }
        cleanup(&path);
    }

    #[test]
    fn fresh_project_integrity_is_ok() {
        let conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        write_header(&conn, PLOTFAST_SCHEMA_VERSION).unwrap();
        assert!(integrity_ok(&conn).unwrap());
    }

    #[test]
    fn schema_mode_resolution() {
        // Versão igual: leitura e escrita, sem aviso.
        let m = resolve_schema_mode(PLOTFAST_SCHEMA_VERSION);
        assert!(!m.read_only);
        assert!(m.too_new.is_none());
        // Mais antigo: abre normal (sem migração v0 ainda).
        let m = resolve_schema_mode(0);
        assert!(!m.read_only);
        assert!(m.too_new.is_none());
        // Mais novo: somente leitura, COM aviso (não é erro fatal).
        let m = resolve_schema_mode(PLOTFAST_SCHEMA_VERSION + 1);
        assert!(m.read_only);
        let tn = m.too_new.expect("esperava aviso too_new");
        assert_eq!(tn.found, PLOTFAST_SCHEMA_VERSION + 1);
        assert_eq!(tn.supported, PLOTFAST_SCHEMA_VERSION);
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
            w.write_all(&[1, 2, 3, 4, 5, 6, 7, 8]).unwrap();
        }
        let mut r = open_chunk_blob(&conn, "dataset_chunk", "bytes", rowid, true).unwrap();
        let mut buf = [0u8; 8];
        r.read_exact(&mut buf).unwrap();
        assert_eq!(buf, [1, 2, 3, 4, 5, 6, 7, 8]);
    }

    #[test]
    fn checkpoint_truncate_runs() {
        let path = tmp("ckpt");
        {
            let conn = open_with_wal(&path).unwrap();
            create_schema(&conn).unwrap();
            write_header(&conn, PLOTFAST_SCHEMA_VERSION).unwrap();
            let (_a, _b) = checkpoint_truncate(&conn).unwrap();
        }
        cleanup(&path);
    }
}
