//! `crash_test` — controlador do harness de fechamento à força (Spike F0-4,
//! Tarefa 6). Para cada ponto de aborto, roda `crash_harness` como processo
//! filho ≥N vezes (o filho se mata com `abort()`) e, após cada queda, reabre o
//! projeto e verifica: `integrity_check == ok`, dados brutos inalterados
//! (SHA-256), `history` coerente e estado compatível com a expectativa.
//!
//! Uso:
//!   crash_test [caminho.plotfast] [reps_por_ponto]
//!
//! Sem GUI; reprodutível em CI. Dados sintéticos (AGENTS.md §3).

use plotfast_spike_f0_4_lib::gen::{generate, GenConfig};
use plotfast_spike_f0_4_lib::recovery::{
    history_is_coherent, last_committed_change, raw_data_fingerprint, reopen_and_report,
};
use plotfast_spike_f0_4_lib::tree::open_validated;
use std::path::Path;
use std::process::Command;

fn harness_exe() -> String {
    // Mesmo diretório deste binário.
    let mut p = std::env::current_exe().expect("current_exe");
    p.pop();
    p.push(if cfg!(windows) {
        "crash_harness.exe"
    } else {
        "crash_harness"
    });
    p.to_string_lossy().into_owned()
}

fn read_expectation(path: &str) -> i64 {
    std::fs::read_to_string(format!("{path}.expect"))
        .ok()
        .and_then(|s| s.trim().parse().ok())
        .unwrap_or(-1)
}

fn main() {
    let mut args = std::env::args().skip(1);
    let path = args.next().unwrap_or_else(|| {
        std::env::temp_dir()
            .join("pf_crash_test.plotfast")
            .to_string_lossy()
            .into_owned()
    });
    let reps: u64 = args.next().and_then(|s| s.parse().ok()).unwrap_or(10);

    // Gera o projeto de medição (pequeno basta para exercitar a recuperação;
    // a integridade do WAL não depende do tamanho). Usa uma config menor que a
    // de 200 MB para o teste rodar rápido e repetidas vezes.
    let cfg = GenConfig {
        seed: 0x0004_0006,
        samples: 2,
        measurements_per_sample: 2,
        points_per_dataset: 5_000,
        raw_file_bytes: 4096,
        steps_per_dataset: 2,
    };
    // Sempre regenera para partir de um estado limpo e conhecido.
    let _ = std::fs::remove_file(format!("{path}.expect"));
    generate(&path, &cfg).expect("gerar projeto");

    // Fingerprint dos dados brutos ANTES de qualquer queda.
    let fp_before = {
        let conn = open_validated(&path).expect("abrir");
        raw_data_fingerprint(&conn).expect("fingerprint")
    };
    println!("fingerprint dos dados brutos: {fp_before}");

    let exe = harness_exe();
    if !Path::new(&exe).exists() {
        eprintln!("crash_harness não encontrado em {exe}; compile os binários primeiro.");
        std::process::exit(1);
    }

    let points = ["before-commit", "after-commit", "during-checkpoint"];
    let mut total = 0u64;
    let mut failures = 0u64;
    // Base monotônica: cada execução usa uma faixa de `n` única (os ids
    // chg-<n>-step nunca colidem entre reps/pontos; sem isso, o INSERT
    // repetiria a PK e o harness falharia ANTES do ponto de aborto).
    let mut base: u64 = 0;

    for point in points {
        println!("\n=== ponto de aborto: {point} ({reps} repetições) ===");
        for rep in 0..reps {
            total += 1;
            // committed cresce a cada rep para variar o estado antes da queda.
            let committed = (rep % 5) + 1;
            let this_base = base;
            // Reserva uma faixa larga para esta execução (confirmadas + in-flight).
            base += 2_000_000;

            // Roda o harness como filho; ele se mata com abort() (código de
            // saída anormal no Windows/Unix). Não tratamos o status como erro.
            let status = Command::new(&exe)
                .args([
                    path.as_str(),
                    &this_base.to_string(),
                    &committed.to_string(),
                    point,
                ])
                .status()
                .expect("spawn crash_harness");
            let _ = status; // abortou de propósito; o que importa é a recuperação

            // Reabre e verifica.
            let report = match reopen_and_report(&path) {
                Ok(r) => r,
                Err(e) => {
                    println!("  rep {rep}: FALHA ao reabrir: {e}");
                    failures += 1;
                    continue;
                }
            };
            let conn = open_validated(&path).expect("reabrir validado");
            let fp_after = raw_data_fingerprint(&conn).expect("fingerprint pós");
            let coherent = history_is_coherent(&conn).expect("history coerente");
            let _ = last_committed_change(&conn).expect("last committed");

            let expect = read_expectation(&path); // maior n confirmado nesta exec
                                                  // A última alteração confirmada POR ESTA execução deve estar
                                                  // presente (não se perdeu).
            let expected_id = format!("chg-{expect}-step");
            let committed_present: i64 = conn
                .query_row(
                    "SELECT count(*) FROM step WHERE id = ?1",
                    [&expected_id],
                    |r| r.get(0),
                )
                .expect("checar confirmada");
            // Nenhuma transação pela metade: o step "in-flight" do before-commit
            // (id chg-<this_base+1_000_000>-step) nunca pode sobreviver.
            let inflight_id = format!("chg-{}-step", this_base + 1_000_000);
            let inflight_leaked: i64 = conn
                .query_row(
                    "SELECT count(*) FROM step WHERE id = ?1",
                    [&inflight_id],
                    |r| r.get(0),
                )
                .expect("checar inflight");
            drop(conn);

            // Critérios de recuperação:
            let mut ok = true;
            let mut why = String::new();
            if !report.integrity_ok {
                ok = false;
                why.push_str("integrity_check falhou; ");
            }
            if fp_after != fp_before {
                ok = false;
                why.push_str("dados brutos MUDARAM; ");
            }
            if !coherent {
                ok = false;
                why.push_str("history incoerente; ");
            }
            // A última alteração confirmada por esta execução deve persistir:
            // - before-commit: confirma base..base+committed; a transação em
            //   voo (base+1_000_000) é descartada.
            // - after-commit / during-checkpoint: confirma uma a mais
            //   (base+committed), que deve estar presente.
            if committed_present != 1 {
                ok = false;
                why.push_str(&format!(
                    "alteração confirmada #{expect} ausente (perda após a queda); "
                ));
            }
            if inflight_leaked != 0 {
                ok = false;
                why.push_str("transação não confirmada VAZOU (step in-flight presente); ");
            }

            if !ok {
                failures += 1;
                println!("  rep {rep} [{point}] FALHOU: {why}(expect #{expect})");
            } else if rep == 0 {
                // Imprime um exemplo por ponto para não poluir.
                println!(
                    "  rep {rep}: OK — integrity ok, fingerprint estável, confirmada #{expect} presente, in-flight descartada. ({})",
                    report.message
                );
            }
        }
    }

    // Limpeza do projeto de teste.
    let _ = std::fs::remove_file(&path);
    let _ = std::fs::remove_file(format!("{path}-wal"));
    let _ = std::fs::remove_file(format!("{path}-shm"));
    let _ = std::fs::remove_file(format!("{path}.expect"));

    println!("\n=== resultado ===");
    println!("execuções: {total} | falhas: {failures}");
    if failures == 0 {
        println!("GATE OK: nenhuma queda corrompeu o arquivo nem alterou dados brutos.");
    } else {
        eprintln!("GATE FALHOU: {failures} de {total} execuções com problema.");
        std::process::exit(1);
    }
}
