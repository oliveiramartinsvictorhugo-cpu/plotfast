//! `crash_harness` — processo gravador que é **morto à força** no meio de
//! escritas em WAL (Spike F0-4, Tarefa 6). Simula o fechamento à força com
//! `std::process::abort()`: encerra o processo imediatamente, **sem** rodar
//! destrutores nem fechar a conexão a limpo (equivale a um kill para o modelo
//! de durabilidade do SQLite — o SO ainda tem o arquivo e o WAL recupera).
//!
//! Uso:
//!   crash_harness <caminho.plotfast> <base> <committed> <abort_point>
//!     base         = deslocamento do `n` (ids únicos por execução/rep)
//!     committed    = nº de alterações a CONFIRMAR antes do ponto de aborto
//!     abort_point  = before-commit | after-commit | during-checkpoint | none
//!
//! As alterações confirmadas usam n = base..base+committed; a transação em voo
//! do `before-commit` usa n = base + 1_000_000 (fora da faixa). Escreve a
//! "expectativa" (maior n confirmado) em `<caminho>.expect` ANTES de abortar.

use plotfast_spike_f0_4_lib::save::apply_change;
use plotfast_spike_f0_4_lib::tree::open_validated;
use rusqlite::{params, wal::CheckpointMode};
use std::io::Write;

fn write_expectation(path: &str, last_committed: i64) {
    // Grava e dá flush ANTES do abort: o verificador lê este arquivo.
    if let Ok(mut f) = std::fs::File::create(format!("{path}.expect")) {
        let _ = writeln!(f, "{last_committed}");
        let _ = f.flush();
    }
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.len() < 4 {
        eprintln!("uso: crash_harness <caminho.plotfast> <base> <committed> <abort_point>");
        std::process::exit(2);
    }
    let path = &args[0];
    let base: u64 = args[1].parse().expect("base inválida");
    let committed: u64 = args[2].parse().expect("committed inválido");
    let abort_point = args[3].as_str();

    let mut conn = open_validated(path).expect("abrir projeto");
    let dataset_id: String = conn
        .query_row("SELECT id FROM dataset LIMIT 1", [], |r| r.get(0))
        .expect("dataset");

    // 1) Confirma `committed` alterações (n = base..base+committed), cada uma
    //    em sua transação. Registra a expectativa após CADA commit.
    let mut last_committed: i64 = -1;
    for i in 0..committed {
        let n = base + i;
        apply_change(&mut conn, &dataset_id, n).expect("apply_change");
        last_committed = n as i64;
        write_expectation(path, last_committed);
    }

    // 2) Ponto de aborto.
    match abort_point {
        // Abre uma transação, insere linhas, e aborta ANTES do commit.
        // Esperado na reabertura: esta transação é descartada (rollback do WAL).
        "before-commit" => {
            let inflight = base + 1_000_000; // n fora da faixa das confirmadas
            let tx = conn.transaction().expect("begin");
            tx.execute(
                "INSERT INTO step (id,dataset_id,position,kind,kind_version,params_json,enabled) \
                 VALUES (?1,?2,?3,?4,?5,?6,?7)",
                params![
                    format!("chg-{inflight}-step"),
                    dataset_id,
                    9_999_999_i64,
                    "inflight",
                    1,
                    "{}",
                    1
                ],
            )
            .expect("insert inflight");
            // NÃO faz commit. Aborta com a transação aberta.
            std::process::abort();
        }
        // Confirma mais uma alteração e aborta ANTES de qualquer checkpoint.
        // Esperado: a alteração confirmada sobrevive (está no -wal).
        "after-commit" => {
            let n = base + committed; // próxima n
            apply_change(&mut conn, &dataset_id, n).expect("apply_change final");
            write_expectation(path, n as i64);
            std::process::abort();
        }
        // Dispara um checkpoint e aborta no meio dele (outra thread executa o
        // checkpoint; a main aborta sem join). Esperado: integridade ok e
        // alterações confirmadas intactas.
        "during-checkpoint" => {
            let n = base + committed;
            apply_change(&mut conn, &dataset_id, n).expect("apply_change final");
            write_expectation(path, n as i64);
            // Lança o checkpoint em paralelo e aborta imediatamente.
            std::thread::spawn(move || {
                let _ = conn.wal_checkpoint_v2(None::<&str>, CheckpointMode::TRUNCATE);
            });
            // Pequena janela para o checkpoint começar a escrever.
            std::thread::sleep(std::time::Duration::from_micros(50));
            std::process::abort();
        }
        // Encerramento limpo (controle): sem aborto.
        "none" => {
            println!("concluído sem aborto; last_committed={last_committed}");
        }
        other => {
            eprintln!("abort_point desconhecido: {other}");
            std::process::exit(2);
        }
    }
}
