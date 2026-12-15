//! Spike 4 (F0-4) — casca Tauri 2 do projeto `.plotfast` (SQLite).
//!
//! Núcleo Rust fino: o webview nunca fala SQL; chama os comandos abaixo pela
//! ponte `PlotFastHost` (TS). Tarefa 4 entrega a abertura rápida + árvore
//! só-metadados; salvamento incremental (5) e recuperação (6) seguem stubs.

pub mod gen;
pub mod project;
pub mod recovery;
pub mod save;
pub mod schema;
pub mod tree;

use serde::Serialize;
use std::time::Instant;
use tree::{build_tree, open_validated, ProjectTree};

/// Resultado de abrir um projeto: a árvore (só metadados) + o tempo medido
/// "open → árvore pronta" em milissegundos (critério 2 do gate).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenResult {
    pub tree: ProjectTree,
    pub open_ms: f64,
}

/// Teste de ponte (como no F0-3): confirma que o webview alcança o núcleo Rust.
#[tauri::command]
fn ping() -> String {
    "pong".to_string()
}

/// Abre, valida e monta a árvore de um `.plotfast` (Tarefa 4), medindo o tempo
/// total "open → árvore pronta". Nenhum BLOB (`content`/`bytes`) é carregado.
/// Rejeita arquivo que não seja `.plotfast` ou com integridade quebrada.
#[tauri::command]
fn open_project(path: String) -> Result<OpenResult, String> {
    let t0 = Instant::now();
    let conn = open_validated(&path).map_err(|e| e.to_string())?;
    let tree = build_tree(&conn).map_err(|e| e.to_string())?;
    let open_ms = t0.elapsed().as_secs_f64() * 1000.0;
    Ok(OpenResult { tree, open_ms })
}

/// Monta só a árvore (sem remedir a abertura). Reusa `open_validated`.
#[tauri::command]
fn project_tree(path: String) -> Result<ProjectTree, String> {
    let conn = open_validated(&path).map_err(|e| e.to_string())?;
    build_tree(&conn).map_err(|e| e.to_string())
}

/// Lê um bloco de um dataset sob demanda (I/O incremental de BLOB), sem
/// carregar os demais. Devolve os bytes crus do bloco.
#[tauri::command]
fn read_chunk(path: String, dataset_id: String, chunk_index: i64) -> Result<Vec<u8>, String> {
    let conn = open_validated(&path).map_err(|e| e.to_string())?;
    tree::read_dataset_chunk(&conn, &dataset_id, chunk_index).map_err(|e| e.to_string())
}

/// Resultado de uma alteração incremental: ids inseridos + tempo de commit (ms).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangeResult {
    pub step_id: String,
    pub figure_id: String,
    pub history_seq: i64,
    pub commit_ms: f64,
}

/// Aplica uma alteração pequena (novo step + figure + history com inverso) numa
/// transação única em WAL e devolve o tempo de commit (Tarefa 5). Em WAL, o
/// custo não escala com os 200 MB do arquivo.
#[tauri::command]
fn apply_change(path: String, dataset_id: String, n: u64) -> Result<ChangeResult, String> {
    let mut conn = open_validated(&path).map_err(|e| e.to_string())?;
    let t0 = Instant::now();
    let ids = save::apply_change(&mut conn, &dataset_id, n).map_err(|e| e.to_string())?;
    let commit_ms = t0.elapsed().as_secs_f64() * 1000.0;
    Ok(ChangeResult {
        step_id: ids.step_id,
        figure_id: ids.figure_id,
        history_seq: ids.history_seq,
        commit_ms,
    })
}

/// Executa um checkpoint TRUNCATE do WAL (política: em pontos lógicos, ex.: ao
/// fechar). Devolve (frames_no_log, frames_aplicadas).
#[tauri::command]
fn checkpoint(path: String) -> Result<(i32, i32), String> {
    let conn = open_validated(&path).map_err(|e| e.to_string())?;
    save::checkpoint_truncate(&conn).map_err(|e| e.to_string())
}

/// Reabre após fechamento à força e informa o que foi recuperado/descartado:
/// `integrity_check`, contagem de `history` e a última alteração confirmada
/// (Tarefa 6).
#[tauri::command]
fn reopen_and_report(path: String) -> Result<recovery::RecoveryReport, String> {
    recovery::reopen_and_report(&path).map_err(|e| e.to_string())
}

// --- Autobench no WebView2 (Tarefa 8) — espelha o padrão do Spike F0-3 ---

/// O frontend pergunta se deve rodar o benchmark automático ao abrir a janela.
/// Ligado por `PLOTFAST_AUTOBENCH`, sem depender de query/hash na URL.
#[tauri::command]
fn bench_requested() -> bool {
    std::env::var("PLOTFAST_AUTOBENCH").is_ok()
}

/// Gera (uma vez) o `.plotfast` de ~200 MB de medição num diretório temporário
/// e devolve o caminho. Usado pelo autobench para medir pela ponte na janela.
#[tauri::command]
fn bench_prepare() -> Result<String, String> {
    let path = std::env::temp_dir()
        .join("pf_webview_bench.plotfast")
        .to_string_lossy()
        .into_owned();
    gen::generate(&path, &gen::GenConfig::default()).map_err(|e| e.to_string())?;
    Ok(path)
}

/// Resultado do ciclo kill → reabrir + relatório medido pela ponte (Tarefa 8).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CrashCycleResult {
    pub report: recovery::RecoveryReport,
    pub raw_data_intact: bool,
    pub harness_exit_code: Option<i32>,
    pub reopen_ms: f64,
}

/// Executa o ciclo de fechamento à força **de verdade** pela ponte: o núcleo
/// Rust lança o `crash_harness` como processo filho, que confirma `committed`
/// alterações e se mata com `abort()` no `abort_point`; depois o Rust reabre e
/// devolve o relatório + o tempo de reabertura. A UI mede o round-trip.
#[tauri::command]
fn simulate_crash_and_report(
    path: String,
    committed: u64,
    abort_point: String,
) -> Result<CrashCycleResult, String> {
    // Localiza o binário do harness ao lado do executável atual.
    let mut exe = std::env::current_exe().map_err(|e| e.to_string())?;
    exe.pop();
    exe.push(if cfg!(windows) {
        "crash_harness.exe"
    } else {
        "crash_harness"
    });
    if !exe.exists() {
        return Err(format!("crash_harness não encontrado em {exe:?}"));
    }
    // base alto e único por relógio para não colidir ids entre execuções.
    let base = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_micros() as u64 % 1_000_000_000)
        .unwrap_or(0)
        + 100_000_000;
    let fingerprint_before = {
        let conn = tree::open_validated(&path).map_err(|e| e.to_string())?;
        recovery::raw_data_fingerprint(&conn).map_err(|e| e.to_string())?
    };
    let status = std::process::Command::new(&exe)
        .args([
            path.as_str(),
            &base.to_string(),
            &committed.to_string(),
            &abort_point,
        ])
        .status()
        .map_err(|e| e.to_string())?;

    let t0 = Instant::now();
    let report = recovery::reopen_and_report(&path).map_err(|e| e.to_string())?;
    let reopen_ms = t0.elapsed().as_secs_f64() * 1000.0;
    let fingerprint_after = {
        let conn = tree::open_validated(&path).map_err(|e| e.to_string())?;
        recovery::raw_data_fingerprint(&conn).map_err(|e| e.to_string())?
    };

    Ok(CrashCycleResult {
        report,
        raw_data_intact: fingerprint_before == fingerprint_after,
        harness_exit_code: status.code(),
        reopen_ms,
    })
}

/// Grava o JSON do benchmark medido no WebView2 em `bench/<name>.json`, na raiz
/// do spike. Nome sanitizado (sem path traversal).
#[tauri::command]
fn save_bench(name: String, json: String) -> Result<String, String> {
    let safe: String = name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if safe.is_empty() {
        return Err("nome de arquivo inválido".into());
    }
    let manifest = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
    let spike_root = manifest.parent().unwrap_or(manifest);
    let dir = spike_root.join("bench");
    std::fs::create_dir_all(&dir).map_err(|e| format!("criar bench/: {e}"))?;
    let path = dir.join(format!("{safe}.json"));
    std::fs::write(&path, json).map_err(|e| format!("gravar {path:?}: {e}"))?;
    Ok(path.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            ping,
            open_project,
            project_tree,
            read_chunk,
            apply_change,
            checkpoint,
            reopen_and_report,
            bench_requested,
            bench_prepare,
            simulate_crash_and_report,
            save_bench
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar a aplicação Tauri");
}
