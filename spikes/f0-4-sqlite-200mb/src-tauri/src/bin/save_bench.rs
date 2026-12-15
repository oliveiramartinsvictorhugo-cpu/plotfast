//! `save_bench` — mede o salvamento incremental em WAL num `.plotfast` de
//! ~200 MB (Spike F0-4, Tarefa 5). Sem GUI (a janela é a Tarefa 8).
//!
//! Uso:
//!   cargo run --release --bin save_bench -- [caminho.plotfast] [n_alteracoes]
//!
//! Mede: tempo de commit de uma alteração pequena (muitas reps), crescimento do
//! `-wal`, custo do checkpoint TRUNCATE, e compara com reescrever o arquivo
//! inteiro (cópia dos ~200 MB) — evidência de que o salvamento é incremental.

use plotfast_spike_f0_4_lib::gen::{generate, GenConfig};
use plotfast_spike_f0_4_lib::save::{apply_change, checkpoint_truncate};
use plotfast_spike_f0_4_lib::tree::open_validated;
use std::path::Path;
use std::time::Instant;

fn wal_size(path: &str) -> u64 {
    std::fs::metadata(format!("{path}-wal"))
        .map(|m| m.len())
        .unwrap_or(0)
}

fn median(v: &mut [f64]) -> f64 {
    v.sort_by(|a, b| a.partial_cmp(b).unwrap());
    v[v.len() / 2]
}

fn main() {
    let mut args = std::env::args().skip(1);
    let path = args.next().unwrap_or_else(|| {
        std::env::temp_dir()
            .join("pf_save_bench.plotfast")
            .to_string_lossy()
            .into_owned()
    });
    let n: u64 = args.next().and_then(|s| s.parse().ok()).unwrap_or(200);

    if !Path::new(&path).exists() {
        eprintln!("gerando projeto de medição em {path} ...");
        let t = Instant::now();
        if let Err(e) = generate(&path, &GenConfig::default()) {
            eprintln!("falha ao gerar: {e}");
            std::process::exit(1);
        }
        eprintln!("gerado em {:.2} s", t.elapsed().as_secs_f64());
    }

    let size_mb = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0) as f64 / (1024.0 * 1024.0);
    println!("arquivo: {path} ({size_mb:.1} MB)");
    println!("alterações: {n}");

    let mut conn = open_validated(&path).unwrap();
    let dataset_id: String = conn
        .query_row("SELECT id FROM dataset LIMIT 1", [], |r| r.get(0))
        .unwrap();

    // 1) Tempo de commit de cada alteração pequena.
    let wal_start = wal_size(&path);
    let mut commit_ms = Vec::with_capacity(n as usize);
    for i in 0..n {
        let t0 = Instant::now();
        apply_change(&mut conn, &dataset_id, i).unwrap();
        commit_ms.push(t0.elapsed().as_secs_f64() * 1000.0);
    }
    let wal_after = wal_size(&path);
    let min = commit_ms.iter().cloned().fold(f64::INFINITY, f64::min);
    let max = commit_ms.iter().cloned().fold(0.0, f64::max);
    let med = median(&mut commit_ms);
    println!("--- commit incremental (WAL) ---");
    println!("  por alteração: min {min:.3} ms | mediana {med:.3} ms | max {max:.3} ms");
    println!(
        "  -wal: {:.1} KiB antes → {:.1} KiB depois de {n} alterações (cresceu {:.1} KiB)",
        wal_start as f64 / 1024.0,
        wal_after as f64 / 1024.0,
        (wal_after - wal_start) as f64 / 1024.0
    );

    // 2) Custo do checkpoint TRUNCATE.
    let t_ck = Instant::now();
    let (total, done) = checkpoint_truncate(&conn).unwrap();
    let ck_ms = t_ck.elapsed().as_secs_f64() * 1000.0;
    let wal_post_ck = wal_size(&path);
    println!("--- checkpoint TRUNCATE ---");
    println!("  tempo: {ck_ms:.2} ms | frames log={total} aplicadas={done}");
    println!(
        "  -wal após checkpoint: {:.1} KiB",
        wal_post_ck as f64 / 1024.0
    );
    drop(conn);

    // 3) Comparação: reescrever o arquivo inteiro (custo que o WAL evita).
    let copy = format!("{path}.rewrite-copy");
    let _ = std::fs::remove_file(&copy);
    let t_rw = Instant::now();
    std::fs::copy(&path, &copy).unwrap();
    let rw_ms = t_rw.elapsed().as_secs_f64() * 1000.0;
    let _ = std::fs::remove_file(&copy);
    println!("--- referência: reescrever o arquivo inteiro ---");
    println!("  copiar {size_mb:.1} MB: {rw_ms:.1} ms");
    println!(
        "  razão (reescrita_total / commit_incremental_mediana): {:.0}x",
        rw_ms / med
    );
}
