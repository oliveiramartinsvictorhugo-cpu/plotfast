//! Salvamento incremental em WAL — Spike F0-4, Tarefa 5.
//!
//! Cada alteração do usuário é uma **transação pequena** (Seção 5, "salvamento
//! contínuo"): insere um `step` e uma `figure` novos e a linha de `history` com
//! o comando e o seu **inverso** (reversibilidade, AGENTS.md §3). Em modo WAL,
//! o commit grava só as páginas tocadas no `-wal`; o custo **não** escala com os
//! 200 MB do arquivo (é isso que a medição confirma).

use rusqlite::wal::CheckpointMode;
use rusqlite::{params, Connection, Result};

/// Identificador opaco de uma alteração aplicada, para a UI/relatório.
#[derive(Debug)]
pub struct ChangeIds {
    pub step_id: String,
    pub figure_id: String,
    pub history_seq: i64,
}

/// Aplica uma alteração pequena numa transação única e confirma (commit).
///
/// `n` identifica a alteração (para gerar ids estáveis); `dataset_id` é o alvo
/// do novo `step`. Tudo em uma transação: step + figure + history (comando e
/// inverso). O `history` sustenta desfazer/refazer entre sessões (Tarefa 6).
pub fn apply_change(conn: &mut Connection, dataset_id: &str, n: u64) -> Result<ChangeIds> {
    let step_id = format!("chg-{n}-step");
    let figure_id = format!("chg-{n}-fig");

    let tx = conn.transaction()?;
    // Novo passo de processamento (posição alta para não colidir com os da
    // geração). Parâmetros, não arrays (processamento não destrutivo).
    tx.execute(
        "INSERT INTO step (id,dataset_id,position,kind,kind_version,params_json,enabled) \
         VALUES (?1,?2,?3,?4,?5,?6,?7)",
        params![
            step_id,
            dataset_id,
            1000 + n as i64,
            "smooth",
            1,
            format!("{{\"window\":{}}}", 3 + (n % 5)),
            1
        ],
    )?;
    // Nova figura declarativa (spec pequena).
    tx.execute(
        "INSERT INTO figure (id,spec_json,preset) VALUES (?1,?2,?3)",
        params![
            figure_id,
            format!("{{\"dataset\":\"{dataset_id}\",\"change\":{n}}}"),
            "article"
        ],
    )?;
    // Histórico: comando + inverso (reversível).
    tx.execute(
        "INSERT INTO history (ts,command,patch_json,inverse_json) VALUES (?1,?2,?3,?4)",
        params![
            "2026-12-15T00:00:00Z",
            "add_smooth_step",
            format!("{{\"add_step\":\"{step_id}\",\"add_figure\":\"{figure_id}\"}}"),
            format!("{{\"remove_step\":\"{step_id}\",\"remove_figure\":\"{figure_id}\"}}")
        ],
    )?;
    let history_seq = tx.last_insert_rowid();
    tx.commit()?;

    Ok(ChangeIds {
        step_id,
        figure_id,
        history_seq,
    })
}

/// Checkpoint do WAL em modo TRUNCATE (devolve as frames do log ao arquivo
/// principal e **zera** o `-wal`). Política: chamar em pontos lógicos (ex.: ao
/// fechar), não a cada alteração. Devolve `(frames_no_log, frames_aplicadas)`.
pub fn checkpoint_truncate(conn: &Connection) -> Result<(i32, i32)> {
    conn.wal_checkpoint_v2(None::<&str>, CheckpointMode::TRUNCATE)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::gen::{generate, GenConfig};
    use crate::tree::open_validated;

    fn tiny() -> GenConfig {
        GenConfig {
            seed: 11,
            samples: 1,
            measurements_per_sample: 1,
            points_per_dataset: 1_000,
            raw_file_bytes: 256,
            steps_per_dataset: 1,
        }
    }

    fn tmp(name: &str) -> String {
        std::env::temp_dir()
            .join(format!(
                "plotfast_save_{}_{}.plotfast",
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

    fn one_dataset_id(conn: &Connection) -> String {
        conn.query_row("SELECT id FROM dataset LIMIT 1", [], |r| r.get(0))
            .unwrap()
    }

    #[test]
    fn apply_change_inserts_step_figure_history() {
        let path = tmp("apply");
        generate(&path, &tiny()).unwrap();
        let mut conn = open_validated(&path).unwrap();
        let ds = one_dataset_id(&conn);

        let steps_before: i64 = conn
            .query_row("SELECT count(*) FROM step", [], |r| r.get(0))
            .unwrap();
        let figs_before: i64 = conn
            .query_row("SELECT count(*) FROM figure", [], |r| r.get(0))
            .unwrap();
        let hist_before: i64 = conn
            .query_row("SELECT count(*) FROM history", [], |r| r.get(0))
            .unwrap();

        let ids = apply_change(&mut conn, &ds, 1).unwrap();

        let steps_after: i64 = conn
            .query_row("SELECT count(*) FROM step", [], |r| r.get(0))
            .unwrap();
        let figs_after: i64 = conn
            .query_row("SELECT count(*) FROM figure", [], |r| r.get(0))
            .unwrap();
        let hist_after: i64 = conn
            .query_row("SELECT count(*) FROM history", [], |r| r.get(0))
            .unwrap();

        assert_eq!(steps_after, steps_before + 1);
        assert_eq!(figs_after, figs_before + 1);
        assert_eq!(hist_after, hist_before + 1);

        // O history guarda comando E inverso (reversibilidade).
        let (cmd, inv): (String, String) = conn
            .query_row(
                "SELECT command, inverse_json FROM history WHERE seq = ?1",
                params![ids.history_seq],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        assert_eq!(cmd, "add_smooth_step");
        assert!(inv.contains("remove_step"));
        assert!(inv.contains("remove_figure"));
        drop(conn);
        cleanup(&path);
    }

    #[test]
    fn change_is_durable_across_reopen() {
        let path = tmp("durable");
        generate(&path, &tiny()).unwrap();
        let ds;
        {
            let mut conn = open_validated(&path).unwrap();
            ds = one_dataset_id(&conn);
            apply_change(&mut conn, &ds, 42).unwrap();
            // Fecha a conexão (Drop) — commit já feito; sem checkpoint manual.
        }
        // Reabre: a alteração confirmada deve estar presente (WAL durável).
        let conn = open_validated(&path).unwrap();
        let found: i64 = conn
            .query_row(
                "SELECT count(*) FROM step WHERE id = 'chg-42-step'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(found, 1);
        drop(conn);
        cleanup(&path);
    }

    #[test]
    fn checkpoint_truncate_shrinks_wal() {
        let path = tmp("ckpt");
        generate(&path, &tiny()).unwrap();
        let mut conn = open_validated(&path).unwrap();
        let ds = one_dataset_id(&conn);
        for i in 0..20 {
            apply_change(&mut conn, &ds, i).unwrap();
        }
        let wal = format!("{path}-wal");
        let wal_before = std::fs::metadata(&wal).map(|m| m.len()).unwrap_or(0);
        assert!(wal_before > 0, "o -wal deve ter crescido com as alterações");
        let (_total, _done) = checkpoint_truncate(&conn).unwrap();
        let wal_after = std::fs::metadata(&wal).map(|m| m.len()).unwrap_or(0);
        assert!(
            wal_after < wal_before,
            "TRUNCATE deve encolher o -wal (antes {wal_before}, depois {wal_after})"
        );
        drop(conn);
        cleanup(&path);
    }
}
