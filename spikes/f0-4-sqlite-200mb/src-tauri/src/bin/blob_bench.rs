//! `blob_bench` — mede o impacto do **tamanho de bloco** (64 KiB / 256 KiB /
//! 1 MiB) e da **compressão** (nenhuma vs. zstd) dos arrays em `dataset_chunk`
//! (Spike F0-4, Tarefa 7). Sem GUI; reprodutível.
//!
//! Para cada combinação mede: tamanho do arquivo (→ razão de compressão), tempo
//! de abertura+validação, leitura aleatória de 1 bloco (inclui descompressão) e
//! tempo de commit de uma alteração pequena (WAL). Decide o vencedor com
//! números reais.
//!
//! Esquema isolado do benchmark (não mexe no esquema de produção das Tarefas
//! 3–6): a tabela `dataset_chunk` ganha `compression` e `uncompressed_len` para
//! o leitor saber descomprimir.
//!
//! Uso: cargo run --release --bin blob_bench [-- payload_mb]

use rusqlite::{params, Connection};
use std::io::Read;
use std::time::Instant;

const APP_ID: i32 = 0x504C_4654;

#[derive(Clone, Copy)]
enum Comp {
    None,
    Zstd(i32),
}
impl Comp {
    fn label(&self) -> String {
        match self {
            Comp::None => "nenhuma".to_string(),
            Comp::Zstd(l) => format!("zstd-{l}"),
        }
    }
    fn encode(&self, raw: &[u8]) -> Vec<u8> {
        match self {
            Comp::None => raw.to_vec(),
            Comp::Zstd(l) => zstd::bulk::compress(raw, *l).expect("zstd compress"),
        }
    }
    fn decode(&self, stored: &[u8], raw_len: usize) -> Vec<u8> {
        match self {
            Comp::None => stored.to_vec(),
            Comp::Zstd(_) => zstd::bulk::decompress(stored, raw_len).expect("zstd decompress"),
        }
    }
}

/// PRNG determinístico SplitMix64 (igual ao gen.rs).
struct Rng(u64);
impl Rng {
    fn next_u64(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }
    fn unit(&mut self) -> f64 {
        (self.next_u64() >> 11) as f64 / (1u64 << 53) as f64
    }
}

/// Mesma curva suave do gerador de produção (perfil realista p/ compressão).
fn series_bytes(rng: &mut Rng, n_points: usize) -> Vec<u8> {
    let mut out = Vec::with_capacity(n_points * 16);
    let c1 = 0.3 + 0.4 * rng.unit();
    let c2 = 0.5 + 0.4 * rng.unit();
    let w1 = 0.02 + 0.05 * rng.unit();
    let w2 = 0.02 + 0.05 * rng.unit();
    let a1 = 0.5 + rng.unit();
    let a2 = 0.3 + rng.unit();
    let base = 0.1 * rng.unit();
    for i in 0..n_points {
        let x = i as f64 / (n_points as f64 - 1.0);
        let g1 = a1 * (-((x - c1) / w1).powi(2)).exp();
        let g2 = a2 * (-((x - c2) / w2).powi(2)).exp();
        let noise = (rng.unit() - 0.5) * 0.01;
        let y = base + g1 + g2 + noise;
        out.extend_from_slice(&x.to_le_bytes());
        out.extend_from_slice(&y.to_le_bytes());
    }
    out
}

fn build(path: &str, chunk_bytes: usize, comp: Comp, datasets: usize, points: usize) {
    let _ = std::fs::remove_file(path);
    let _ = std::fs::remove_file(format!("{path}-wal"));
    let _ = std::fs::remove_file(format!("{path}-shm"));
    let conn = Connection::open(path).unwrap();
    conn.pragma_update(None, "application_id", APP_ID).unwrap();
    conn.execute_batch(
        "CREATE TABLE dataset (id TEXT PRIMARY KEY, n_rows INTEGER, n_chunks INTEGER, \
            chunk_bytes INTEGER, compression TEXT);
         CREATE TABLE dataset_chunk (dataset_id TEXT, chunk_index INTEGER, \
            uncompressed_len INTEGER, bytes BLOB, PRIMARY KEY(dataset_id, chunk_index));
         CREATE TABLE step (id TEXT PRIMARY KEY, dataset_id TEXT, params_json TEXT);
         CREATE TABLE history (seq INTEGER PRIMARY KEY AUTOINCREMENT, command TEXT, inverse_json TEXT);",
    )
    .unwrap();

    let mut rng = Rng(0x0004_0007);
    conn.execute_batch("BEGIN").unwrap();
    for d in 0..datasets {
        let ds = format!("ds-{d:03}");
        let data = series_bytes(&mut rng, points);
        let n_chunks = data.len().div_ceil(chunk_bytes) as i64;
        conn.execute(
            "INSERT INTO dataset (id,n_rows,n_chunks,chunk_bytes,compression) VALUES (?1,?2,?3,?4,?5)",
            params![ds, points as i64, n_chunks, chunk_bytes as i64, comp.label()],
        )
        .unwrap();
        let mut stmt = conn
            .prepare("INSERT INTO dataset_chunk (dataset_id,chunk_index,uncompressed_len,bytes) VALUES (?1,?2,?3,?4)")
            .unwrap();
        for (i, raw) in data.chunks(chunk_bytes).enumerate() {
            let stored = comp.encode(raw);
            stmt.execute(params![ds, i as i64, raw.len() as i64, stored])
                .unwrap();
        }
    }
    conn.execute_batch("COMMIT").unwrap();
}

fn open_ms(path: &str) -> f64 {
    let t = Instant::now();
    let conn = Connection::open(path).unwrap();
    // valida application_id + integrity_check (como open_validated)
    let mut id = 0i32;
    conn.pragma_query(None, "application_id", |r| {
        id = r.get(0)?;
        Ok(())
    })
    .unwrap();
    assert_eq!(id, APP_ID);
    let mut ok = false;
    conn.pragma_query(None, "integrity_check", |r| {
        ok = r.get::<_, String>(0)? == "ok";
        Ok(())
    })
    .unwrap();
    assert!(ok);
    // "árvore": só metadados do dataset
    let _n: i64 = conn
        .query_row("SELECT count(*) FROM dataset", [], |r| r.get(0))
        .unwrap();
    t.elapsed().as_secs_f64() * 1000.0
}

/// Lê um bloco aleatório de cada dataset (inclui descompressão) e devolve o
/// tempo total em ms + nº de blocos lidos.
fn random_read_ms(path: &str, comp: Comp, reads: usize) -> f64 {
    let conn = Connection::open(path).unwrap();
    let dsids: Vec<(String, i64)> = {
        let mut stmt = conn.prepare("SELECT id, n_chunks FROM dataset").unwrap();
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))
            .unwrap();
        rows.map(|r| r.unwrap()).collect()
    };
    let mut rng = Rng(0xBEEF);
    let t = Instant::now();
    for _ in 0..reads {
        let (ds, nc) = &dsids[(rng.next_u64() % dsids.len() as u64) as usize];
        let idx = (rng.next_u64() % *nc as u64) as i64;
        let (ulen, rowid): (i64, i64) = conn
            .query_row(
                "SELECT uncompressed_len, rowid FROM dataset_chunk WHERE dataset_id=?1 AND chunk_index=?2",
                params![ds, idx],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        let mut blob = conn
            .blob_open(rusqlite::MAIN_DB, "dataset_chunk", "bytes", rowid, true)
            .unwrap();
        let mut stored = vec![0u8; blob.len()];
        blob.read_exact(&mut stored).unwrap();
        let raw = comp.decode(&stored, ulen as usize);
        std::hint::black_box(&raw);
    }
    t.elapsed().as_secs_f64() * 1000.0 / reads as f64
}

fn commit_ms(path: &str, iters: usize) -> f64 {
    let mut conn = Connection::open(path).unwrap();
    conn.pragma_update_and_check(None, "journal_mode", "WAL", |_| Ok(()))
        .unwrap();
    conn.pragma_update(None, "synchronous", "NORMAL").unwrap();
    let mut times = Vec::with_capacity(iters);
    for i in 0..iters {
        let t = Instant::now();
        let tx = conn.transaction().unwrap();
        tx.execute(
            "INSERT INTO step (id,dataset_id,params_json) VALUES (?1,?2,?3)",
            params![format!("bchg-{i}"), "ds-000", "{\"w\":3}"],
        )
        .unwrap();
        tx.execute(
            "INSERT INTO history (command,inverse_json) VALUES (?1,?2)",
            params!["add", "{\"remove\":1}"],
        )
        .unwrap();
        tx.commit().unwrap();
        times.push(t.elapsed().as_secs_f64() * 1000.0);
    }
    times.sort_by(|a, b| a.partial_cmp(b).unwrap());
    times[times.len() / 2]
}

fn main() {
    let payload_mb: f64 = std::env::args()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(50.0);
    // payload = datasets * points * 16 B. Fixa datasets=10 e deriva points.
    let datasets = 10usize;
    let points = ((payload_mb * 1024.0 * 1024.0) / (datasets as f64 * 16.0)) as usize;
    let actual_mb = (datasets * points * 16) as f64 / (1024.0 * 1024.0);
    println!(
        "payload de arrays alvo: {payload_mb:.0} MB → {datasets} datasets x {points} pontos (~{actual_mb:.1} MB)"
    );
    println!();
    println!(
        "{:<12} {:<10} {:>10} {:>8} {:>10} {:>12} {:>10}",
        "bloco", "compress", "arquivo_MB", "razao", "abrir_ms", "leit_bloco_ms", "commit_ms"
    );

    let chunks = [
        ("64 KiB", 64 * 1024usize),
        ("256 KiB", 256 * 1024),
        ("1 MiB", 1024 * 1024),
    ];
    let comps = [("nenhuma", Comp::None), ("zstd-3", Comp::Zstd(3))];

    let dir = std::env::temp_dir();
    // baseline de tamanho (sem compressão) para a razão.
    let mut baseline_bytes = 0f64;

    for (clabel, cbytes) in chunks {
        for (_plabel, comp) in comps {
            let path = dir
                .join(format!(
                    "pf_blob_{}_{}.plotfast",
                    cbytes,
                    comp.label().replace('-', "")
                ))
                .to_string_lossy()
                .into_owned();
            build(&path, cbytes, comp, datasets, points);
            let size = std::fs::metadata(&path).unwrap().len() as f64;
            let size_mb = size / (1024.0 * 1024.0);
            if matches!(comp, Comp::None) {
                baseline_bytes = size;
            }
            let ratio = baseline_bytes / size;
            // Médias de algumas repetições para abrir/ler.
            let open = (0..5).map(|_| open_ms(&path)).fold(f64::INFINITY, f64::min);
            let rread = random_read_ms(&path, comp, 500);
            let commit = commit_ms(&path, 100);
            println!(
                "{:<12} {:<10} {:>10.1} {:>8.2} {:>10.2} {:>12.4} {:>10.4}",
                clabel,
                comp.label(),
                size_mb,
                ratio,
                open,
                rread,
                commit
            );
            let _ = std::fs::remove_file(&path);
            let _ = std::fs::remove_file(format!("{path}-wal"));
            let _ = std::fs::remove_file(format!("{path}-shm"));
        }
    }
}
