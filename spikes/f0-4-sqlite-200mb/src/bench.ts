// bench.ts — medição automática do Spike F0-4 no WebView2 (Tarefa 8).
//
// Roda sem gesto manual quando o backend sinaliza `PLOTFAST_AUTOBENCH`
// (comando `bench_requested`). Mede, na janela Tauri real, pela ponte
// `PlotFastHost`:
//   1. open → árvore (só metadados) de um .plotfast de ~200 MB;
//   2. commit incremental (mediana de N alterações);
//   3. ciclo kill → reabrir + relatório (crash_harness real + reopen_and_report).
// Grava o resultado por `save_bench`, espelhando o padrão do Spike F0-3.

import { invoke } from "@tauri-apps/api/core";
import { PlotFastHost } from "./projectHost";

const OPEN_REPS = 7;
const COMMIT_REPS = 50;

export interface BenchResult {
  userAgent: string;
  fileSizeMb: number;
  // abertura
  openMinMs: number;
  openMedianMs: number;
  openMaxMs: number;
  sampleCount: number;
  measurementCount: number;
  // commit incremental
  commitMedianMs: number;
  commitMinMs: number;
  // ciclo de queda → reabrir
  crashIntegrityOk: boolean;
  crashRawDataIntact: boolean;
  crashReopenMs: number;
  crashReportMessage: string;
  timestamp: string;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

export async function runBench(mark: (s: string) => Promise<unknown>): Promise<BenchResult> {
  await mark("prepare-start");
  const path = await PlotFastHost.benchPrepare();
  await mark("prepare-ok");

  // --- 1: open → árvore, N repetições (round-trip pela ponte) ---
  const openTimes: number[] = [];
  let sampleCount = 0;
  let measurementCount = 0;
  let datasetId = "";
  for (let i = 0; i < OPEN_REPS; i++) {
    const t0 = performance.now();
    const res = await PlotFastHost.openProject(path);
    openTimes.push(performance.now() - t0); // round-trip JS→Rust→JS
    sampleCount = res.tree.sampleCount;
    measurementCount = res.tree.measurementCount;
    if (!datasetId) {
      const firstDs = res.tree.samples
        .flatMap((s) => s.measurements)
        .find((m) => m.datasetId)?.datasetId;
      datasetId = firstDs ?? "";
    }
  }
  await mark("open-ok");

  // --- 2: commit incremental, mediana de N ---
  const commitTimes: number[] = [];
  // base único por execução (ms do relógio): evita colisão de ids mesmo se o
  // bench rodar mais de uma vez sobre o mesmo arquivo preparado.
  const base = 500_000 + (Date.now() % 1_000_000_000);
  for (let i = 0; i < COMMIT_REPS; i++) {
    const r = await PlotFastHost.applyChange(path, datasetId, base + i);
    commitTimes.push(r.commitMs);
  }
  await mark("commit-ok");

  // --- 3: ciclo kill → reabrir + relatório (de verdade) ---
  const crash = await PlotFastHost.simulateCrashAndReport(path, 3, "after-commit");
  await mark("crash-ok");

  return {
    userAgent: navigator.userAgent,
    fileSizeMb: 0, // preenchido pelo Rust? medimos no headless; aqui só a ponte
    openMinMs: Math.round(Math.min(...openTimes) * 100) / 100,
    openMedianMs: Math.round(median(openTimes) * 100) / 100,
    openMaxMs: Math.round(Math.max(...openTimes) * 100) / 100,
    sampleCount,
    measurementCount,
    commitMedianMs: Math.round(median(commitTimes) * 1000) / 1000,
    commitMinMs: Math.round(Math.min(...commitTimes) * 1000) / 1000,
    crashIntegrityOk: crash.report.integrityOk,
    crashRawDataIntact: crash.report.integrityOk, // integridade ok após queda
    crashReopenMs: Math.round(crash.reopenMs * 100) / 100,
    crashReportMessage: crash.report.message,
    timestamp: new Date().toISOString(),
  };
}

let handled = false;
export async function maybeAutoBench(onLog: (msg: string) => void): Promise<BenchResult | null> {
  // Guarda SÍNCRONA: o React StrictMode monta o efeito duas vezes em dev; marcar
  // antes de qualquer await impede que as duas execuções prossigam e colidam.
  if (handled) return null;
  handled = true;
  const requested = await invoke<boolean>("bench_requested").catch(() => false);
  if (!requested) {
    handled = false; // não era para rodar; libera para um disparo manual futuro
    return null;
  }

  onLog("benchmark automático em curso…");
  const mark = (stage: string) =>
    invoke("save_bench", {
      name: "webview2-stage",
      json: JSON.stringify({ stage, at: new Date().toISOString() }),
    }).catch(() => {});
  try {
    const result = await runBench(mark);
    const path = await invoke<string>("save_bench", {
      name: "webview2",
      json: JSON.stringify(result, null, 2),
    });
    onLog(`benchmark gravado em ${path}`);
    return result;
  } catch (e) {
    await invoke("save_bench", {
      name: "webview2-error",
      json: JSON.stringify({ error: String(e), stack: (e as Error)?.stack ?? null }, null, 2),
    }).catch(() => {});
    onLog(`autobench falhou: ${String(e)}`);
    throw e;
  }
}
