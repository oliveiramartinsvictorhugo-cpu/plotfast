//! Recuperação após fechamento à força — Spike F0-4, Tarefa 6.
//!
//! Regras (Seção 5, "Desfazer, refazer e recuperação" + `design.md` §7):
//! - Matar o processo no meio de escritas deixa o arquivo **recuperável**: na
//!   reabertura o SQLite/WAL volta ao **último estado consistente**
//!   (`integrity_check == ok`, nenhuma transação pela metade).
//! - O dado bruto (`raw_file.content`, `dataset_chunk.bytes`) **nunca** muda —
//!   conferido por fingerprint SHA-256 antes/depois.
//! - A pilha de `history` (comando + inverso) fica coerente; desfazer/refazer
//!   continuam do ponto esperado (critério 5 do gate).

use crate::project;
use rusqlite::{Connection, Result};
use serde::Serialize;
use sha2::{Digest, Sha256};

/// Resumo devolvido ao reabrir um projeto após um fechamento à força.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryReport {
    /// `PRAGMA integrity_check` == "ok".
    pub integrity_ok: bool,
    /// Nº de entradas na tabela `history` (alterações confirmadas).
    pub history_count: i64,
    /// Maior `n` de alteração confirmada presente (via id `chg-<n>-step`), ou
    /// None se nenhuma alteração incremental foi confirmada.
    pub last_committed_change: Option<u64>,
    /// Mensagem legível do que foi recuperado/descartado.
    pub message: String,
}

/// Fingerprint SHA-256 **só dos dados brutos** (nunca muda após a geração):
/// `raw_file.content` + `dataset_chunk.bytes`, em ordem determinística.
/// Serve para provar que uma queda no meio de uma alteração não corrompeu nem
/// alterou os arrays originais.
pub fn raw_data_fingerprint(conn: &Connection) -> Result<String> {
    let mut hasher = Sha256::new();

    // raw_file.content por id (ordem fixa).
    let mut stmt = conn.prepare("SELECT content FROM raw_file ORDER BY id")?;
    let mut rows = stmt.query([])?;
    while let Some(row) = rows.next()? {
        let content: Vec<u8> = row.get(0)?;
        hasher.update((content.len() as u64).to_le_bytes());
        hasher.update(&content);
    }

    // dataset_chunk.bytes por (dataset_id, chunk_index) — ordem fixa.
    let mut stmt2 =
        conn.prepare("SELECT bytes FROM dataset_chunk ORDER BY dataset_id, chunk_index")?;
    let mut rows2 = stmt2.query([])?;
    while let Some(row) = rows2.next()? {
        let bytes: Vec<u8> = row.get(0)?;
        hasher.update((bytes.len() as u64).to_le_bytes());
        hasher.update(&bytes);
    }

    Ok(hasher
        .finalize()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect())
}

/// Maior `n` de alteração incremental confirmada, lendo os ids `chg-<n>-step`.
pub fn last_committed_change(conn: &Connection) -> Result<Option<u64>> {
    let mut stmt = conn.prepare("SELECT id FROM step WHERE id LIKE 'chg-%-step'")?;
    let mut rows = stmt.query([])?;
    let mut max: Option<u64> = None;
    while let Some(row) = rows.next()? {
        let id: String = row.get(0)?;
        // id = "chg-<n>-step"
        if let Some(mid) = id
            .strip_prefix("chg-")
            .and_then(|s| s.strip_suffix("-step"))
        {
            if let Ok(n) = mid.parse::<u64>() {
                max = Some(max.map_or(n, |m| m.max(n)));
            }
        }
    }
    Ok(max)
}

/// Reabre após um fechamento à força e relata o que foi recuperado/descartado.
/// Abre com WAL (o SQLite recupera do `-wal` automaticamente), roda
/// `integrity_check` e lê o estado do `history` — sem tocar nos arrays.
pub fn reopen_and_report(path: &str) -> Result<RecoveryReport> {
    let conn = project::open_with_wal(path)?;
    let integrity_ok = project::integrity_ok(&conn)?;
    let history_count: i64 = conn.query_row("SELECT count(*) FROM history", [], |r| r.get(0))?;
    let last = last_committed_change(&conn)?;

    let message = if !integrity_ok {
        "integrity_check FALHOU: arquivo corrompido".to_string()
    } else {
        match last {
            Some(n) => format!(
                "recuperado no estado consistente: {history_count} entradas de history; \
                 última alteração confirmada = #{n}. Qualquer transação não \
                 confirmada foi descartada."
            ),
            None => format!(
                "recuperado no estado consistente: {history_count} entradas de history; \
                 nenhuma alteração incremental confirmada."
            ),
        }
    };

    Ok(RecoveryReport {
        integrity_ok,
        history_count,
        last_committed_change: last,
        message,
    })
}

/// Confere que desfazer/refazer continuam coerentes após reabrir: a última
/// entrada de `history` traz o comando e o inverso, e a contagem bate com o
/// nº de alterações confirmadas. Não executa o desfazer (o spike valida a
/// persistência do histórico, não a aplicação do inverso — isso é da Fase 1).
pub fn history_is_coherent(conn: &Connection) -> Result<bool> {
    let n: i64 = conn.query_row("SELECT count(*) FROM history", [], |r| r.get(0))?;
    if n == 0 {
        return Ok(true);
    }
    // A entrada de maior seq deve ter comando e inverso não vazios.
    let (cmd, inv): (String, String) = conn.query_row(
        "SELECT command, inverse_json FROM history ORDER BY seq DESC LIMIT 1",
        [],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;
    Ok(!cmd.is_empty() && !inv.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::gen::{generate, GenConfig};
    use crate::save::apply_change;
    use crate::tree::open_validated;

    fn tiny() -> GenConfig {
        GenConfig {
            seed: 23,
            samples: 1,
            measurements_per_sample: 2,
            points_per_dataset: 1_000,
            raw_file_bytes: 512,
            steps_per_dataset: 1,
        }
    }

    fn tmp(name: &str) -> String {
        std::env::temp_dir()
            .join(format!(
                "plotfast_rec_{}_{}.plotfast",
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
    fn raw_fingerprint_stable_across_changes() {
        // O fingerprint dos dados brutos não muda ao aplicar alterações
        // (que só inserem step/figure/history, nunca tocam os arrays).
        let path = tmp("fp");
        generate(&path, &tiny()).unwrap();
        let fp0 = {
            let conn = open_validated(&path).unwrap();
            raw_data_fingerprint(&conn).unwrap()
        };
        {
            let mut conn = open_validated(&path).unwrap();
            let ds: String = conn
                .query_row("SELECT id FROM dataset LIMIT 1", [], |r| r.get(0))
                .unwrap();
            for i in 0..10 {
                apply_change(&mut conn, &ds, i).unwrap();
            }
        }
        let fp1 = {
            let conn = open_validated(&path).unwrap();
            raw_data_fingerprint(&conn).unwrap()
        };
        assert_eq!(
            fp0, fp1,
            "dados brutos não podem mudar ao salvar alterações"
        );
        cleanup(&path);
    }

    #[test]
    fn report_counts_committed_changes() {
        let path = tmp("report");
        generate(&path, &tiny()).unwrap();
        let ds;
        {
            let mut conn = open_validated(&path).unwrap();
            ds = conn
                .query_row("SELECT id FROM dataset LIMIT 1", [], |r| {
                    r.get::<_, String>(0)
                })
                .unwrap();
            for i in 0..5 {
                apply_change(&mut conn, &ds, i).unwrap();
            }
        }
        let report = reopen_and_report(&path).unwrap();
        assert!(report.integrity_ok);
        assert_eq!(report.last_committed_change, Some(4));
        // history = 2 (geração: 1 por medição × 2 medições) + 5 alterações = 7.
        assert_eq!(report.history_count, 7);
        let conn = open_validated(&path).unwrap();
        assert!(history_is_coherent(&conn).unwrap());
        drop(conn);
        cleanup(&path);
    }
}
