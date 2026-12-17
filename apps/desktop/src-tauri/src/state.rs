//! `ProjectRegistry` — ciclo de vida da **conexão quente por projeto** (design.md
//! §5.1), o coração desta spec.
//!
//! Novo em relação ao Spike F0-4, que reabria a conexão a cada comando (gargalo
//! de ~6 ms/commit medido). Aqui o núcleo mantém **uma conexão SQLite aberta por
//! projeto** (ADR-0005): `open_project` abre e valida uma vez e guarda a conexão
//! no registro; os comandos seguintes a pegam do registro sem reabrir.
//!
//! O registro é o estado gerenciado do Tauri (um por aplicação). Os comandos da
//! ponte (`open_project`, `apply_command`, …) entram nas Tarefas 7–8 e operam
//! sobre este registro.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Instant;

use rusqlite::Connection;

use crate::project::{checkpoint_truncate, OpenError, SchemaTooNew};
use crate::recovery::{end_session, RecoveryReport};
use crate::tree::{build_tree, open_validated, OpenResult};

/// Identificador opaco de um projeto aberto, mapeado à sua conexão quente. O
/// webview nunca segura a conexão nem o caminho depois de abrir (ponte, R2).
pub type ProjectHandle = String;

/// Conexão quente de um projeto: a `Connection` SQLite viva, protegida por um
/// `Mutex` que serializa as escritas (coerente com a serialização do próprio
/// SQLite — R3.6).
pub struct HotConnection {
    conn: Mutex<Connection>,
    path: PathBuf,
    read_only: bool,
    recovery_report: Option<RecoveryReport>,
}

impl HotConnection {
    /// Caminho do arquivo `.plotfast` deste projeto.
    pub fn path(&self) -> &std::path::Path {
        &self.path
    }

    /// `true` se o projeto foi aberto em somente leitura (esquema mais novo).
    pub fn is_read_only(&self) -> bool {
        self.read_only
    }

    /// Executa `f` com a conexão travada. É o único caminho de acesso à
    /// `Connection`, o que mantém as escritas serializadas.
    pub fn with_conn<R>(&self, f: impl FnOnce(&Connection) -> R) -> R {
        let guard = self.conn.lock().expect("mutex da conexão envenenado");
        f(&guard)
    }

    /// Como [`with_conn`], mas com acesso mutável (para transações).
    pub fn with_conn_mut<R>(&self, f: impl FnOnce(&mut Connection) -> R) -> R {
        let mut guard = self.conn.lock().expect("mutex da conexão envenenado");
        f(&mut guard)
    }
}

/// Resultado de abrir um projeto no registro: o handle, o modo somente leitura
/// e o aviso de esquema mais novo (se houver). A árvore de metadados e o tempo
/// de abertura são montados pela Tarefa 6 sobre a conexão já registrada.
#[derive(Debug)]
pub struct OpenedProject {
    pub handle: ProjectHandle,
    pub read_only: bool,
    /// `Some` se o esquema do arquivo é mais novo que o suportado (aviso, R3.4).
    pub too_new: Option<SchemaTooNew>,
}

/// Registro das conexões quentes abertas (estado gerenciado do Tauri).
#[derive(Default)]
pub struct ProjectRegistry {
    open: Mutex<HashMap<ProjectHandle, Arc<HotConnection>>>,
    next_id: Mutex<u64>,
}

impl ProjectRegistry {
    pub fn new() -> Self {
        Self::default()
    }

    /// Abre um `.plotfast`, valida o cabeçalho e **registra** a conexão quente.
    ///
    /// Abre com WAL + `synchronous = NORMAL`, confere `application_id` e resolve
    /// o modo pelo `user_version` (esquema mais novo → somente leitura, R3.4).
    /// **Não** roda `integrity_check` (caminho feliz; recuperação na Tarefa 8)
    /// nem monta a árvore (Tarefa 6). Devolve o handle recém-criado.
    pub fn open_project(&self, path: &str) -> Result<OpenResult, OpenError> {
        let started = Instant::now();
        // A validação acontece antes de PRAGMAs de escrita; esquema futuro
        // permanece somente leitura e recebe aviso.
        let mut open_guard = self.open.lock().expect("mutex do registro envenenado");
        if open_guard
            .values()
            .any(|hot| hot.path() == std::path::Path::new(path))
        {
            return Err(OpenError::ProjectAlreadyOpen);
        }
        let (conn, mode, recovery_report) = open_validated(path)?;
        let tree = match build_tree(&conn) {
            Ok(tree) => tree,
            Err(error) => {
                if !mode.read_only {
                    let _ = end_session(&conn);
                }
                return Err(OpenError::Sqlite(error));
            }
        };

        let hot = Arc::new(HotConnection {
            conn: Mutex::new(conn),
            path: PathBuf::from(path),
            read_only: mode.read_only,
            recovery_report,
        });

        let handle = self.alloc_handle();
        open_guard.insert(handle.clone(), hot);
        Ok(OpenResult {
            handle,
            tree,
            open_ms: started.elapsed().as_secs_f64() * 1000.0,
            read_only: mode.read_only,
            too_new: mode.too_new,
        })
    }

    /// Devolve a conexão quente de um projeto aberto (sem reabrir o arquivo).
    pub fn get(&self, handle: &str) -> Option<Arc<HotConnection>> {
        self.open
            .lock()
            .expect("mutex do registro envenenado")
            .get(handle)
            .cloned()
    }

    pub fn recovery_report(&self, handle: &str) -> Option<RecoveryReport> {
        self.get(handle).and_then(|hot| hot.recovery_report.clone())
    }

    /// Fecha um projeto: faz `wal_checkpoint(TRUNCATE)` e remove do registro,
    /// liberando a conexão (não vaza ao abrir outro projeto — R3.5). Idempotente.
    pub fn close_project(&self, handle: &str) -> Result<(), OpenError> {
        let mut open = self.open.lock().expect("mutex do registro envenenado");
        if let Some(hot) = open.get(handle).cloned() {
            // Checkpoint só se houver escrita pendente; em somente leitura não
            // há o que consolidar, mas o TRUNCATE é inócuo.
            if !hot.is_read_only() {
                hot.with_conn(|conn| {
                    end_session(conn)?;
                    checkpoint_truncate(conn)?;
                    Ok::<(), OpenError>(())
                })?;
            }
            open.remove(handle);
            // `hot` é descartado aqui: se for o último Arc, a Connection fecha.
        }
        Ok(())
    }

    /// Consolida todos os projetos antes de fechar a janela principal.
    pub fn close_all_projects(&self) -> Result<(), OpenError> {
        let handles: Vec<ProjectHandle> = self
            .open
            .lock()
            .expect("mutex do registro envenenado")
            .keys()
            .cloned()
            .collect();
        for handle in handles {
            self.close_project(&handle)?;
        }
        Ok(())
    }

    /// Quantidade de projetos abertos no registro (para testes de vazamento).
    pub fn open_count(&self) -> usize {
        self.open
            .lock()
            .expect("mutex do registro envenenado")
            .len()
    }

    fn alloc_handle(&self) -> ProjectHandle {
        let mut n = self.next_id.lock().expect("mutex de id envenenado");
        *n += 1;
        format!("proj-{n}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::project::{open_with_wal, write_header, OpenError};
    use crate::schema::{create_schema, PLOTFAST_SCHEMA_VERSION};

    fn tmp(name: &str) -> String {
        std::env::temp_dir()
            .join(format!(
                "plotfast_f1_1_state_{}_{}.plotfast",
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

    /// Cria um `.plotfast` válido (esquema v1 + cabeçalho) em `path`.
    fn make_project(path: &str, user_version: i32) {
        let conn = open_with_wal(path).unwrap();
        create_schema(&conn).unwrap();
        write_header(&conn, user_version).unwrap();
        // Fecha a conexão desta preparação (Drop) antes de o registro abrir.
    }

    #[test]
    fn open_registers_hot_connection_and_get_reuses_it() {
        let path = tmp("open");
        make_project(&path, PLOTFAST_SCHEMA_VERSION);
        let reg = ProjectRegistry::new();

        let opened = reg.open_project(&path).unwrap();
        assert!(!opened.read_only);
        assert_eq!(reg.open_count(), 1);

        // get() devolve a MESMA conexão (sem reabrir): dois Arc para o mesmo HotConnection.
        let a = reg.get(&opened.handle).unwrap();
        let b = reg.get(&opened.handle).unwrap();
        assert!(Arc::ptr_eq(&a, &b));

        // A conexão é usável sem reabrir o arquivo.
        let n: i64 = a.with_conn(|c| {
            c.query_row("SELECT count(*) FROM sample", [], |r| r.get(0))
                .unwrap()
        });
        assert_eq!(n, 0);

        drop(a);
        drop(b);
        reg.close_project(&opened.handle).unwrap();
        cleanup(&path);
    }

    #[test]
    fn open_close_open_another_does_not_leak() {
        let p1 = tmp("p1");
        let p2 = tmp("p2");
        make_project(&p1, PLOTFAST_SCHEMA_VERSION);
        make_project(&p2, PLOTFAST_SCHEMA_VERSION);
        let reg = ProjectRegistry::new();

        let o1 = reg.open_project(&p1).unwrap();
        assert_eq!(reg.open_count(), 1);
        reg.close_project(&o1.handle).unwrap();
        assert_eq!(reg.open_count(), 0, "fechar deve liberar a conexão (R3.5)");

        let o2 = reg.open_project(&p2).unwrap();
        assert_eq!(reg.open_count(), 1);
        // O handle antigo não resolve mais.
        assert!(reg.get(&o1.handle).is_none());
        assert!(reg.get(&o2.handle).is_some());
        reg.close_project(&o2.handle).unwrap();
        assert_eq!(reg.open_count(), 0);

        cleanup(&p1);
        cleanup(&p2);
    }

    #[test]
    fn close_all_checkpoints_and_releases_sidecars() {
        let p1 = tmp("close_all_a");
        let p2 = tmp("close_all_b");
        make_project(&p1, PLOTFAST_SCHEMA_VERSION);
        make_project(&p2, PLOTFAST_SCHEMA_VERSION);
        let registry = ProjectRegistry::new();
        let first = registry.open_project(&p1).unwrap();
        let second = registry.open_project(&p2).unwrap();
        for handle in [&first.handle, &second.handle] {
            registry.get(handle).unwrap().with_conn(|conn| {
                conn.execute("INSERT INTO sample(id,name) VALUES (?1,'manual')", [handle])
                    .unwrap();
            });
        }
        registry.close_all_projects().unwrap();
        assert_eq!(registry.open_count(), 0);
        for path in [&p1, &p2] {
            assert!(!std::path::Path::new(&format!("{path}-wal")).exists());
            assert!(!std::path::Path::new(&format!("{path}-shm")).exists());
            let conn = rusqlite::Connection::open(path).unwrap();
            let count: i64 = conn
                .query_row("SELECT count(*) FROM sample", [], |row| row.get(0))
                .unwrap();
            assert_eq!(count, 1);
            drop(conn);
            cleanup(path);
        }
    }

    #[test]
    fn close_is_idempotent() {
        let path = tmp("idem");
        make_project(&path, PLOTFAST_SCHEMA_VERSION);
        let reg = ProjectRegistry::new();
        let o = reg.open_project(&path).unwrap();
        reg.close_project(&o.handle).unwrap();
        // Fechar de novo não é erro.
        reg.close_project(&o.handle).unwrap();
        assert_eq!(reg.open_count(), 0);
        cleanup(&path);
    }

    #[test]
    fn rejects_non_plotfast_file() {
        let path = tmp("notpf");
        // Banco SQLite sem o application_id do PlotFast.
        {
            let conn = open_with_wal(&path).unwrap();
            conn.execute_batch("CREATE TABLE x (a);").unwrap();
        }
        let reg = ProjectRegistry::new();
        match reg.open_project(&path) {
            Err(OpenError::NotPlotfast) => {}
            other => panic!("esperava NotPlotfast, veio {other:?}"),
        }
        assert_eq!(reg.open_count(), 0, "abertura falha não registra conexão");
        cleanup(&path);
    }

    #[test]
    fn schema_too_new_opens_read_only_with_warning() {
        let path = tmp("toonew");
        make_project(&path, PLOTFAST_SCHEMA_VERSION + 1);
        let reg = ProjectRegistry::new();
        // Esquema mais novo NÃO falha: abre em somente leitura com aviso (R3.4).
        let opened = reg.open_project(&path).unwrap();
        assert!(
            opened.read_only,
            "esquema mais novo deve abrir somente leitura"
        );
        let tn = opened.too_new.expect("esperava aviso too_new");
        assert_eq!(tn.found, PLOTFAST_SCHEMA_VERSION + 1);
        let hot = reg.get(&opened.handle).unwrap();
        assert!(hot.is_read_only());
        reg.close_project(&opened.handle).unwrap();
        cleanup(&path);
    }

    #[test]
    fn history_and_cursor_survive_close_and_reopen() {
        let path = tmp("history-reopen");
        make_project(&path, PLOTFAST_SCHEMA_VERSION);
        let registry = ProjectRegistry::new();
        let opened = registry.open_project(&path).unwrap();
        let hot = registry.get(&opened.handle).unwrap();
        hot.with_conn_mut(|conn| {
            crate::history::apply_command(
                conn,
                &crate::history::Command::AddSample {
                    id: "durable".into(),
                    name: "Persistida".into(),
                    formula: None,
                },
            )
            .unwrap();
        });
        registry.close_project(&opened.handle).unwrap();

        let reopened = registry.open_project(&path).unwrap();
        assert_eq!(reopened.tree.sample_count, 1);
        let hot = registry.get(&reopened.handle).unwrap();
        assert_eq!(
            hot.with_conn(crate::history::history_state)
                .unwrap()
                .position,
            1
        );
        hot.with_conn_mut(crate::history::undo).unwrap();
        assert_eq!(
            hot.with_conn(crate::history::history_state)
                .unwrap()
                .position,
            0
        );
        hot.with_conn_mut(crate::history::redo).unwrap();
        assert_eq!(
            hot.with_conn(crate::history::history_state)
                .unwrap()
                .position,
            1
        );
        registry.close_project(&reopened.handle).unwrap();
        cleanup(&path);
    }

    #[test]
    fn recovery_report_is_present_only_for_interrupted_session_marker() {
        let path = tmp("dirty-session");
        make_project(&path, PLOTFAST_SCHEMA_VERSION);
        {
            let conn = open_with_wal(&path).unwrap();
            conn.execute("UPDATE app_state SET session_open=1 WHERE id=0", [])
                .unwrap();
        }
        let registry = ProjectRegistry::new();
        let opened = registry.open_project(&path).unwrap();
        let report = registry.recovery_report(&opened.handle).unwrap();
        assert!(report.integrity_ok);
        assert_eq!(report.history_count, 0);
        assert!(report.last_committed_seq.is_none());
        registry.close_project(&opened.handle).unwrap();
        let clean_open = registry.open_project(&path).unwrap();
        assert!(registry.recovery_report(&clean_open.handle).is_none());
        registry.close_project(&clean_open.handle).unwrap();
        cleanup(&path);
    }
}
