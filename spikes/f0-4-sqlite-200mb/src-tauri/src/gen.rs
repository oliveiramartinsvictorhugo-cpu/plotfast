//! Gerador determinístico do `.plotfast` de ~200 MB (Spike F0-4, Tarefa 3).
//!
//! Dados **sintéticos** (nenhum dado de fabricante — AGENTS.md §3): séries x/y
//! suaves com ruído, geradas por um PRNG com semente fixa (SplitMix64). O mesmo
//! `GenConfig` + semente produz o **mesmo arquivo byte a byte** (gate da Tarefa
//! 3), desde que o SQLite escreva as páginas na mesma ordem.
//!
//! Arrays grandes vão para `dataset_chunk` em blocos de `CHUNK_BYTES`
//! (`design.md` §3, Opção B). A árvore (Seção 5) é preenchida com metadados
//! coerentes para as Tarefas 4–6.

use crate::project::{self, PLOTFAST_SCHEMA_VERSION};
use crate::schema::{self, CHUNK_BYTES};
use rusqlite::{params, Connection, Result};

/// Composição do projeto gerado. Os padrões miram **~200 MB** de payload de
/// arrays (`datasets * points_per_dataset * 2 colunas * 8 bytes`), mais os
/// `raw_file.content` embutidos e o overhead de esquema/índices do SQLite.
#[derive(Debug, Clone)]
pub struct GenConfig {
    pub seed: u64,
    /// Número de amostras.
    pub samples: usize,
    /// Medições por amostra (cada uma com 1 raw_file + 1 dataset).
    pub measurements_per_sample: usize,
    /// Pontos (pares x,y) por dataset.
    pub points_per_dataset: usize,
    /// Tamanho do `raw_file.content` sintético embutido, por medição (bytes).
    pub raw_file_bytes: usize,
    /// Passos de processamento por dataset (metadados; arrays não são copiados).
    pub steps_per_dataset: usize,
}

impl Default for GenConfig {
    fn default() -> Self {
        // 20 datasets * 650_000 pontos * 2 col * 8 B = ~198,4 MB de arrays.
        // + 20 * 64 KiB de raw_file + overhead do SQLite. Medido: ~200 MB
        // (alvo 200 MB ± 10 MB). Ver docs/spikes/F0-4-sqlite-200mb.md §Tarefa 3.
        Self {
            seed: 0x504C_4654_0000_0004,
            samples: 5,
            measurements_per_sample: 4,
            points_per_dataset: 650_000,
            raw_file_bytes: 64 * 1024,
            steps_per_dataset: 3,
        }
    }
}

/// PRNG determinístico SplitMix64 (sem dependência externa).
struct SplitMix64 {
    state: u64,
}

impl SplitMix64 {
    fn new(seed: u64) -> Self {
        Self { state: seed }
    }
    fn next_u64(&mut self) -> u64 {
        self.state = self.state.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.state;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }
    /// Float em [0, 1) a partir de 53 bits — determinístico e portátil.
    fn next_unit(&mut self) -> f64 {
        (self.next_u64() >> 11) as f64 / (1u64 << 53) as f64
    }
}

/// Gera a série (x, y) interleaved de um dataset como bytes little-endian.
/// y é uma curva suave (soma de gaussianas + linha de base) com ruído pequeno —
/// perfil realista para a medição de compressão (Tarefa 7) não ficar irreal.
fn dataset_bytes(rng: &mut SplitMix64, n_points: usize) -> Vec<u8> {
    let mut out = Vec::with_capacity(n_points * 2 * 8);
    // Parâmetros da curva, sorteados por dataset (determinísticos).
    let center1 = 0.3 + 0.4 * rng.next_unit();
    let center2 = 0.5 + 0.4 * rng.next_unit();
    let width1 = 0.02 + 0.05 * rng.next_unit();
    let width2 = 0.02 + 0.05 * rng.next_unit();
    let amp1 = 0.5 + rng.next_unit();
    let amp2 = 0.3 + rng.next_unit();
    let baseline = 0.1 * rng.next_unit();
    for i in 0..n_points {
        let x = i as f64 / (n_points as f64 - 1.0);
        let g1 = amp1 * (-((x - center1) / width1).powi(2)).exp();
        let g2 = amp2 * (-((x - center2) / width2).powi(2)).exp();
        let noise = (rng.next_unit() - 0.5) * 0.01;
        let y = baseline + g1 + g2 + noise;
        out.extend_from_slice(&x.to_le_bytes());
        out.extend_from_slice(&y.to_le_bytes());
    }
    out
}

/// Grava os bytes de um dataset em `dataset_chunk`, em blocos de `CHUNK_BYTES`.
/// Devolve o número de blocos escritos.
fn write_chunks(conn: &Connection, dataset_id: &str, data: &[u8]) -> Result<i64> {
    let mut stmt = conn
        .prepare("INSERT INTO dataset_chunk (dataset_id, chunk_index, bytes) VALUES (?1,?2,?3)")?;
    let mut idx: i64 = 0;
    for chunk in data.chunks(CHUNK_BYTES) {
        stmt.execute(params![dataset_id, idx, chunk])?;
        idx += 1;
    }
    Ok(idx)
}

/// Gera o projeto `.plotfast` no caminho dado. Sobrescreve se já existir.
pub fn generate(path: &str, cfg: &GenConfig) -> Result<()> {
    // Começa de um arquivo limpo para a reprodutibilidade não depender de
    // resíduo anterior.
    let _ = std::fs::remove_file(path);
    let _ = std::fs::remove_file(format!("{path}-wal"));
    let _ = std::fs::remove_file(format!("{path}-shm"));

    // Geração em modo padrão (sem WAL) e em UMA transação: a ordem de escrita
    // das páginas fica determinística, essencial para o SHA-256 reprodutível.
    let conn = Connection::open(path)?;
    project::write_header(&conn, PLOTFAST_SCHEMA_VERSION)?;
    schema::create_schema(&conn)?;

    let mut rng = SplitMix64::new(cfg.seed);
    conn.execute_batch("BEGIN")?;

    for s in 0..cfg.samples {
        let sample_id = format!("sample-{s:04}");
        conn.execute(
            "INSERT INTO sample (id,name,formula,molar_mass_g_mol,mass_mg,notes) VALUES (?1,?2,?3,?4,?5,?6)",
            params![
                sample_id,
                format!("Amostra sintética {s}"),
                "C_x H_y O_z",
                // Massa/massa molar são sintéticas e NÃO deduzidas de nada:
                // valores fixos por índice, só para preencher a árvore.
                100.0 + s as f64,
                10.0 + s as f64,
                "dados sintéticos (spike F0-4)"
            ],
        )?;

        for m in 0..cfg.measurements_per_sample {
            let meas_id = format!("{sample_id}-meas-{m:03}");
            conn.execute(
                "INSERT INTO measurement (id,sample_id,technique,instrument_profile,acquired_at,meta_json) VALUES (?1,?2,?3,?4,?5,?6)",
                params![
                    meas_id,
                    sample_id,
                    "DRX",
                    "sintetico-v1",
                    // Timestamp FIXO (determinismo): não usar CURRENT_TIMESTAMP.
                    "2026-12-15T00:00:00Z",
                    "{\"synthetic\":true}"
                ],
            )?;

            // raw_file sintético embutido (storage = embedded). O SHA-256 aqui
            // é só um rótulo sintético fixo; não é o hash do content gerado
            // (isso não importa para o spike de persistência).
            let raw_id = format!("{meas_id}-raw");
            let mut raw_content = vec![0u8; cfg.raw_file_bytes];
            for b in raw_content.iter_mut() {
                *b = (rng.next_u64() & 0xFF) as u8;
            }
            conn.execute(
                "INSERT INTO raw_file (id,measurement_id,name,sha256,size_bytes,storage,link_path,content) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
                params![
                    raw_id,
                    meas_id,
                    "raw.synthetic.bin",
                    format!("{:064x}", s * 1000 + m),
                    cfg.raw_file_bytes as i64,
                    "embedded",
                    Option::<String>::None,
                    raw_content
                ],
            )?;

            let ds_id = format!("{meas_id}-ds");
            let data = dataset_bytes(&mut rng, cfg.points_per_dataset);
            let n_chunks = data.len().div_ceil(CHUNK_BYTES) as i64;
            // Insere o dataset ANTES dos blocos (dataset_chunk referencia
            // dataset por chave estrangeira).
            conn.execute(
                "INSERT INTO dataset (id,raw_file_id,importer,importer_version,columns_json,n_rows,n_chunks,chunk_bytes) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
                params![
                    ds_id,
                    raw_id,
                    "synthetic-importer",
                    "0.0.0",
                    "[{\"name\":\"x\",\"unit\":\"deg\"},{\"name\":\"y\",\"unit\":\"counts\"}]",
                    cfg.points_per_dataset as i64,
                    n_chunks,
                    CHUNK_BYTES as i64
                ],
            )?;
            let written_chunks = write_chunks(&conn, &ds_id, &data)?;
            debug_assert_eq!(written_chunks, n_chunks);

            for p in 0..cfg.steps_per_dataset {
                conn.execute(
                    "INSERT INTO step (id,dataset_id,position,kind,kind_version,params_json,enabled) VALUES (?1,?2,?3,?4,?5,?6,?7)",
                    params![
                        format!("{ds_id}-step-{p}"),
                        ds_id,
                        p as i64,
                        "baseline",
                        1,
                        "{\"synthetic\":true}",
                        1
                    ],
                )?;
            }

            conn.execute(
                "INSERT INTO analysis (id,dataset_id,model_id,model_version,engine,settings_json,result_json) VALUES (?1,?2,?3,?4,?5,?6,?7)",
                params![
                    format!("{ds_id}-an"),
                    ds_id,
                    "gaussian-2",
                    "0.0.0",
                    "synthetic",
                    "{}",
                    "{\"r2\":0.99}"
                ],
            )?;

            // Uma entrada de histórico (comando + inverso) por medição — a
            // durabilidade do desfazer/refazer entre sessões é checada na
            // Tarefa 6.
            conn.execute(
                "INSERT INTO history (ts,command,patch_json,inverse_json) VALUES (?1,?2,?3,?4)",
                params![
                    "2026-12-15T00:00:00Z",
                    "import_dataset",
                    format!("{{\"dataset\":\"{ds_id}\"}}"),
                    format!("{{\"remove_dataset\":\"{ds_id}\"}}")
                ],
            )?;
        }
    }

    conn.execute_batch("COMMIT")?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Config pequena (rápida) para testes de forma/header; o alvo de 200 MB é
    /// medido fora de teste unitário (ver bin gen_project + relatório).
    fn tiny() -> GenConfig {
        GenConfig {
            seed: 42,
            samples: 2,
            measurements_per_sample: 2,
            points_per_dataset: 1_000,
            raw_file_bytes: 256,
            steps_per_dataset: 2,
        }
    }

    fn tmp(name: &str) -> String {
        std::env::temp_dir()
            .join(format!(
                "plotfast_gen_{}_{}.plotfast",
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
    fn header_and_counts_are_correct() {
        let path = tmp("counts");
        let cfg = tiny();
        generate(&path, &cfg).unwrap();

        let conn = Connection::open(&path).unwrap();
        assert_eq!(
            project::read_application_id(&conn).unwrap(),
            project::PLOTFAST_APPLICATION_ID
        );
        let uv: i32 = conn
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .unwrap();
        assert_eq!(uv, PLOTFAST_SCHEMA_VERSION);

        let n_samples: i64 = conn
            .query_row("SELECT count(*) FROM sample", [], |r| r.get(0))
            .unwrap();
        assert_eq!(n_samples, cfg.samples as i64);
        let n_ds: i64 = conn
            .query_row("SELECT count(*) FROM dataset", [], |r| r.get(0))
            .unwrap();
        assert_eq!(n_ds, (cfg.samples * cfg.measurements_per_sample) as i64);

        // Blocos: cada dataset tem ceil(points*2*8 / CHUNK_BYTES) blocos.
        let payload = cfg.points_per_dataset * 2 * 8;
        let expect_chunks = payload.div_ceil(CHUNK_BYTES);
        let n_chunks_db: i64 = conn
            .query_row("SELECT n_chunks FROM dataset LIMIT 1", [], |r| r.get(0))
            .unwrap();
        assert_eq!(n_chunks_db, expect_chunks as i64);
        drop(conn);
        cleanup(&path);
    }

    #[test]
    fn same_seed_same_bytes() {
        let a = tmp("repro_a");
        let b = tmp("repro_b");
        let cfg = tiny();
        generate(&a, &cfg).unwrap();
        generate(&b, &cfg).unwrap();
        let ba = std::fs::read(&a).unwrap();
        let bb = std::fs::read(&b).unwrap();
        assert_eq!(
            ba, bb,
            "mesma semente deve produzir o mesmo arquivo byte a byte"
        );
        cleanup(&a);
        cleanup(&b);
    }

    #[test]
    fn different_seed_differs() {
        let a = tmp("seed_a");
        let b = tmp("seed_b");
        let mut cfg = tiny();
        generate(&a, &cfg).unwrap();
        cfg.seed = 43;
        generate(&b, &cfg).unwrap();
        let ba = std::fs::read(&a).unwrap();
        let bb = std::fs::read(&b).unwrap();
        assert_ne!(
            ba, bb,
            "sementes diferentes devem gerar arquivos diferentes"
        );
        cleanup(&a);
        cleanup(&b);
    }
}
