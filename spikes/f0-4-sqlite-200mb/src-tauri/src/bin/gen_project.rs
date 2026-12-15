//! `gen_project` — gera o `.plotfast` de ~200 MB do Spike F0-4 (Tarefa 3).
//!
//! Uso:
//!   cargo run --bin gen_project [--release] -- <caminho.plotfast> [seed]
//!
//! Relata tamanho e SHA-256 do arquivo. Mesma semente → mesmo SHA-256 (gate).
//! Dados sintéticos (AGENTS.md §3); o arquivo é gitignored.

use plotfast_spike_f0_4_lib::gen::{generate, GenConfig};
use sha2::{Digest, Sha256};
use std::time::Instant;

fn main() {
    let mut args = std::env::args().skip(1);
    let path = match args.next() {
        Some(p) => p,
        None => {
            eprintln!("uso: gen_project <caminho.plotfast> [seed]");
            std::process::exit(2);
        }
    };
    let mut cfg = GenConfig::default();
    if let Some(seed_arg) = args.next() {
        match seed_arg.parse::<u64>() {
            Ok(s) => cfg.seed = s,
            Err(e) => {
                eprintln!("seed inválida: {e}");
                std::process::exit(2);
            }
        }
    }

    let t0 = Instant::now();
    if let Err(e) = generate(&path, &cfg) {
        eprintln!("falha ao gerar: {e}");
        std::process::exit(1);
    }
    let dt = t0.elapsed();

    let bytes = match std::fs::read(&path) {
        Ok(b) => b,
        Err(e) => {
            eprintln!("falha ao reler o arquivo: {e}");
            std::process::exit(1);
        }
    };
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    let digest = hasher.finalize();
    let digest_hex: String = digest.iter().map(|b| format!("{b:02x}")).collect();

    let size_mb = bytes.len() as f64 / (1024.0 * 1024.0);
    let array_payload = cfg.samples * cfg.measurements_per_sample * cfg.points_per_dataset * 2 * 8;
    println!("arquivo:   {path}");
    println!("seed:      {}", cfg.seed);
    println!(
        "composição: {} amostras x {} medições x {} pontos (2 col f64)",
        cfg.samples, cfg.measurements_per_sample, cfg.points_per_dataset
    );
    println!(
        "payload de arrays: {:.1} MB (antes do overhead do SQLite)",
        array_payload as f64 / (1024.0 * 1024.0)
    );
    println!("tamanho:   {:.1} MB ({} bytes)", size_mb, bytes.len());
    println!("sha256:    {digest_hex}");
    println!("geração:   {:.2} s", dt.as_secs_f64());

    // Aviso do alvo (200 MB ± 10 MB) sem falhar o processo: a composição é
    // ajustável e o número real fica no relatório.
    if !(190.0..=210.0).contains(&size_mb) {
        eprintln!(
            "AVISO: tamanho {:.1} MB fora do alvo 200 MB ± 10 MB; ajuste GenConfig.",
            size_mb
        );
    }
}
