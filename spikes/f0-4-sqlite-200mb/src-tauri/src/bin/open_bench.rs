//! `open_bench` — mede "open → árvore pronta" num `.plotfast` de ~200 MB
//! (Spike F0-4, Tarefa 4). Sem GUI: a medição na janela WebView2 é a Tarefa 8.
//!
//! Uso:
//!   cargo run --release --bin open_bench -- [caminho.plotfast] [repeticoes]
//!
//! Se o caminho não existir (ou não for dado), gera um projeto padrão (~200 MB)
//! antes de medir. Reporta o tempo de abertura + validação + montagem da árvore
//! (só metadados), e prova a leitura lazy lendo 1 bloco sob demanda.

use plotfast_spike_f0_4_lib::gen::{generate, GenConfig};
use plotfast_spike_f0_4_lib::tree::{build_tree, open_validated, read_dataset_chunk};
use std::path::Path;
use std::time::Instant;

fn main() {
    let mut args = std::env::args().skip(1);
    let path = args.next().unwrap_or_else(|| {
        std::env::temp_dir()
            .join("pf_open_bench.plotfast")
            .to_string_lossy()
            .into_owned()
    });
    let reps: usize = args.next().and_then(|s| s.parse().ok()).unwrap_or(5);

    if !Path::new(&path).exists() {
        let cfg = GenConfig::default();
        eprintln!("gerando projeto de medição em {path} ...");
        let t = Instant::now();
        if let Err(e) = generate(&path, &cfg) {
            eprintln!("falha ao gerar: {e}");
            std::process::exit(1);
        }
        eprintln!("gerado em {:.2} s", t.elapsed().as_secs_f64());
    }

    let size_mb = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0) as f64 / (1024.0 * 1024.0);
    println!("arquivo: {path} ({size_mb:.1} MB)");
    println!("repetições: {reps}");

    let mut times = Vec::with_capacity(reps);
    let mut validate_times = Vec::with_capacity(reps);
    let mut tree_times = Vec::with_capacity(reps);
    for i in 0..reps {
        let t0 = Instant::now();
        let conn = match open_validated(&path) {
            Ok(c) => c,
            Err(e) => {
                eprintln!("falha ao abrir: {e}");
                std::process::exit(1);
            }
        };
        let t_validate = t0.elapsed().as_secs_f64() * 1000.0;
        let t1 = Instant::now();
        let tree = match build_tree(&conn) {
            Ok(t) => t,
            Err(e) => {
                eprintln!("falha ao montar árvore: {e}");
                std::process::exit(1);
            }
        };
        let t_tree = t1.elapsed().as_secs_f64() * 1000.0;
        let ms = t0.elapsed().as_secs_f64() * 1000.0;
        times.push(ms);
        validate_times.push(t_validate);
        tree_times.push(t_tree);
        println!(
            "  run {}: open+validate = {:.2} ms | árvore = {:.2} ms | total = {:.2} ms ({} amostras, {} medições)",
            i + 1,
            t_validate,
            t_tree,
            ms,
            tree.sample_count,
            tree.measurement_count
        );
    }

    // Leitura lazy de 1 bloco sob demanda (prova de que os arrays não entram na
    // abertura: aqui carregamos UM bloco, explicitamente).
    let conn = open_validated(&path).unwrap();
    let tree = build_tree(&conn).unwrap();
    if let Some(ds) = tree
        .samples
        .first()
        .and_then(|s| s.measurements.first())
        .and_then(|m| m.dataset_id.clone())
    {
        let t = Instant::now();
        let chunk = read_dataset_chunk(&conn, &ds, 0).unwrap();
        let ms = t.elapsed().as_secs_f64() * 1000.0;
        println!(
            "leitura lazy de 1 bloco ({} bytes) do dataset {ds}: {:.3} ms",
            chunk.len(),
            ms
        );
    }

    let med = |v: &mut Vec<f64>| {
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        (
            v.first().copied().unwrap_or(0.0),
            v[v.len() / 2],
            v.last().copied().unwrap_or(0.0),
        )
    };
    let (tmin, tmed, tmax) = med(&mut times);
    let (_, vmed, _) = med(&mut validate_times);
    let (_, trmed, _) = med(&mut tree_times);
    println!("open→árvore total: min {tmin:.2} ms | mediana {tmed:.2} ms | max {tmax:.2} ms");
    println!("  mediana open+validate (inclui integrity_check): {vmed:.2} ms");
    println!("  mediana árvore (só metadados): {trmed:.2} ms");
    if tmed > 1000.0 {
        eprintln!("AVISO: mediana acima de 1000 ms — investigar abertura.");
    }
}
