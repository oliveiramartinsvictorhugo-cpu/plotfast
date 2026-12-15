// bench.ts — medição automática do Spike F0-3 no WebView2 (Tarefa 7).
//
// Roda sem gesto manual quando o backend sinaliza `PLOTFAST_AUTOBENCH`
// (comando `bench_requested`). Mede, na janela Tauri real:
//   1. transferência de 1.000.000 de pontos em ArrayBuffer (tempo ponta a ponta);
//   2. frames longos (> 50 ms) da UI durante a geração/transferência, via rAF;
//   3. latência de cancelamento clique → idle (dispara um job e cancela cedo).
// Grava o resultado por `save_bench` e espelha o padrão do Spike F0-1.

import { invoke } from "@tauri-apps/api/core";
import { startJob, cancelJob, JobCancelled } from "./jobBridge";

const N_POINTS = 1_000_000;
const LONG_FRAME_MS = 50;

export interface BenchResult {
  userAgent: string;
  nPoints: number;
  // transferência
  transferMs: number;
  mbPerSec: number;
  checksum: string;
  bytes: number;
  // não-bloqueio da UI durante a transferência
  frames: number;
  longFrames: number;
  maxGapMs: number;
  // cancelamento
  cancelClickToIdleMs: number;
  cancelUnder1s: boolean;
  timestamp: string;
}

// Conta quadros e frames longos via requestAnimationFrame enquanto `active()`
// for verdadeiro. Resolve com as estatísticas ao parar.
function runFrameMeter(active: () => boolean): Promise<{
  frames: number;
  longFrames: number;
  maxGapMs: number;
}> {
  return new Promise((resolve) => {
    let frames = 0;
    let longFrames = 0;
    let maxGap = 0;
    let last = performance.now();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve({ frames, longFrames, maxGapMs: maxGap });
    };
    const tick = (now: number) => {
      const gap = now - last;
      last = now;
      frames++;
      if (gap > LONG_FRAME_MS) {
        longFrames++;
        if (gap > maxGap) maxGap = gap;
      }
      if (active()) {
        requestAnimationFrame(tick);
      } else {
        finish();
      }
    };
    requestAnimationFrame(tick);
    // Guarda contra rAF estrangulado (janela sem foco/minimizada): um timer
    // garante que a medição termine mesmo se o rAF parar de disparar.
    const guard = setInterval(() => {
      if (!active()) {
        clearInterval(guard);
        finish();
      }
    }, 100);
  });
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, rej) =>
      setTimeout(() => rej(new Error(`timeout ${ms}ms em ${label}`)), ms),
    ),
  ]);
}

export async function runBench(
  mark: (stage: string) => Promise<unknown> = async () => {},
): Promise<BenchResult> {
  // --- 1 + 2: transferência de 1M medindo frames longos em paralelo ---
  let transferDone = false;
  const meter = runFrameMeter(() => !transferDone);

  await mark("transfer-start");
  const t0 = performance.now();
  const r = await withTimeout(startJob(crypto.randomUUID(), N_POINTS, 42, {}), 60000, "transferência");
  const transferMs = performance.now() - t0;
  transferDone = true;
  await mark("transfer-ok");
  const frameStats = await withTimeout(meter, 5000, "frame meter");
  await mark("frames-ok");

  const bytes = r.points.byteLength;
  const mbPerSec = bytes / 1e6 / (transferMs / 1000);

  // --- 3: latência de cancelamento clique → idle ---
  // Dispara outro job e cancela logo após o início; mede do "clique" até a
  // promise rejeitar com JobCancelled (o app voltou ao idle).
  const cancelId = crypto.randomUUID();
  let cancelClickToIdleMs = -1;
  const jobP = startJob(cancelId, N_POINTS, 7, {}).then(
    () => "finished-before-cancel",
    (e) => {
      if (e instanceof JobCancelled) return "cancelled";
      throw e;
    },
  );
  // Deixa a geração começar de fato antes de cancelar.
  await new Promise((res) => setTimeout(res, 60));
  await mark("cancel-start");
  const cancelClickAt = performance.now();
  await cancelJob(cancelId);
  const outcome = await withTimeout(jobP, 10000, "cancelamento");
  await mark("cancel-ok:" + outcome);
  cancelClickToIdleMs = outcome === "cancelled" ? performance.now() - cancelClickAt : -1;

  return {
    userAgent: navigator.userAgent,
    nPoints: r.nPoints,
    transferMs: Math.round(transferMs * 10) / 10,
    mbPerSec: Math.round(mbPerSec * 10) / 10,
    checksum: r.checksum,
    bytes,
    frames: frameStats.frames,
    longFrames: frameStats.longFrames,
    maxGapMs: Math.round(frameStats.maxGapMs * 10) / 10,
    cancelClickToIdleMs: Math.round(cancelClickToIdleMs * 10) / 10,
    cancelUnder1s: cancelClickToIdleMs < 1000,
    timestamp: new Date().toISOString(),
  };
}

/// Dispara o benchmark se o backend pediu (`PLOTFAST_AUTOBENCH`). Grava
/// `bench/webview2.json` e devolve o resultado (ou null se não foi pedido).
let handled = false;
export async function maybeAutoBench(
  onLog: (msg: string) => void,
): Promise<BenchResult | null> {
  if (handled) return null;
  const requested = await invoke<boolean>("bench_requested").catch(() => false);
  if (!requested) return null;
  handled = true;

  onLog("benchmark automático em curso…");
  const mark = (stage: string) =>
    invoke("save_bench", {
      name: "webview2-stage",
      json: JSON.stringify({ stage, at: new Date().toISOString() }),
    }).catch(() => {});
  try {
    await mark("requested-ok");
    const result = await runBench(mark);
    const path = await invoke<string>("save_bench", {
      name: "webview2",
      json: JSON.stringify(result, null, 2),
    });
    onLog(`benchmark gravado em ${path}`);
    return result;
  } catch (e) {
    // Persiste o erro para diagnóstico (o autobench roda sem console visível).
    await invoke("save_bench", {
      name: "webview2-error",
      json: JSON.stringify({ error: String(e), stack: (e as Error)?.stack ?? null }, null, 2),
    }).catch(() => {});
    onLog(`autobench falhou: ${String(e)}`);
    throw e;
  }
}
