import { useEffect, useMemo, useRef, useState, type JSX } from "react";
import { invoke } from "@tauri-apps/api/core";
import { scaleLinear } from "d3-scale";
import { DecimatorClient, type ColumnData } from "./decimatorClient";
import { makeDenseDataset } from "./denseSeries";

/**
 * Plotagem densa em Canvas 2D (tarefa 3 / spike 1b): 200 mil pontos em 3 curvas
 * com decimação min/max por coluna de pixels, zoom (roda) e arrasto, sem WebGL.
 *
 * O desenho é um zigue-zague de duas amostras por coluna (minY, maxY), que
 * preserva picos finos. A decimação roda em Web Workers (um por curva), com os
 * buffers transferidos; o HUD mostra fps, tempo de quadro (p95) e decimação.
 *
 * Tarefa 6: o botão "Benchmark" roda uma animação SCRIPTADA de zoom/arrasto
 * (sem gesto manual) dentro do WebView2, mede fps / quadro p95 / decimação e,
 * no Tauri, grava o resultado em `bench/webview2.json` via o comando Rust.
 */

const WIDTH = 760;
const HEIGHT = 300;
const MARGIN = { top: 12, right: 12, bottom: 28, left: 48 };

// Guard de módulo: o auto-benchmark dispara no máximo uma vez por carga de
// página, mesmo com remontagens (StrictMode/HMR).
let autoBenchHandled = false;

interface Hud {
  fps: number;
  frameP95Ms: number;
  decimateMaxMs: number;
}

/** Resultado agregado de uma rodada de benchmark. */
interface BenchResult {
  userAgent: string;
  totalPoints: number;
  curves: number;
  columns: number;
  frames: number;
  durationMs: number;
  fps: number;
  frameMeanMs: number;
  frameP95Ms: number;
  frameMaxMs: number;
  decimateMeanMs: number;
  decimateP95Ms: number;
  decimateMaxMs: number;
  timestamp: string;
}

export function CanvasPlot(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dataset = useMemo(() => makeDenseDataset(), []);

  const viewRef = useRef<[number, number]>([...dataset.xDomain] as [number, number]);
  const columnsRef = useRef<Map<string, ColumnData>>(new Map());
  const clientRef = useRef<DecimatorClient | null>(null);
  const needsDrawRef = useRef(true);
  const lastDecimateMsRef = useRef(0);
  // Amostras de tempo de decimação do lote corrente (alimenta o benchmark).
  const decimateSamplesRef = useRef<number[]>([]);

  const [hud, setHud] = useState<Hud>({ fps: 0, frameP95Ms: 0, decimateMaxMs: 0 });
  const [benchStatus, setBenchStatus] = useState<string>("");
  const [benchResult, setBenchResult] = useState<BenchResult | null>(null);
  const benchingRef = useRef(false);

  const plotW = WIDTH - MARGIN.left - MARGIN.right;
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;

  const yScale = useMemo(
    () => scaleLinear().domain(dataset.yDomain).range([MARGIN.top + plotH, MARGIN.top]),
    [dataset.yDomain, plotH],
  );

  useEffect(() => {
    const client = new DecimatorClient(dataset.curves, (data, elapsedMs) => {
      columnsRef.current.set(data.curveId, data);
      lastDecimateMsRef.current = Math.max(lastDecimateMsRef.current * 0.6, elapsedMs);
      if (elapsedMs > 0) decimateSamplesRef.current.push(elapsedMs);
      needsDrawRef.current = true;
    });
    clientRef.current = client;
    client.requestAll(viewRef.current, plotW);
    return () => client.dispose();
  }, [dataset.curves, plotW]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = WIDTH * dpr;
    canvas.height = HEIGHT * dpr;
    canvas.style.width = `${WIDTH}px`;
    canvas.style.height = `${HEIGHT}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    let raf = 0;
    const frameTimes: number[] = [];
    let lastHudUpdate = performance.now();
    let frames = 0;

    const loop = () => {
      const t0 = performance.now();
      if (needsDrawRef.current) {
        draw(ctx);
        needsDrawRef.current = false;
      }
      const dt = performance.now() - t0;
      frameTimes.push(dt);
      if (frameTimes.length > 240) frameTimes.shift();
      frames++;

      const now = performance.now();
      if (now - lastHudUpdate >= 500) {
        const sorted = [...frameTimes].sort((a, b) => a - b);
        const p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 0;
        setHud({
          fps: Math.round((frames * 1000) / (now - lastHudUpdate)),
          frameP95Ms: round2(p95),
          decimateMaxMs: round2(lastDecimateMsRef.current),
        });
        frames = 0;
        lastHudUpdate = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-benchmark para a medição automatizada da tarefa 6: dispara UMA vez,
  // quando a URL pede (`?autobench`/`#autobench`) ou quando o backend sinaliza
  // via `PLOTFAST_AUTOBENCH` (comando `bench_requested`). O gatilho usa um guard
  // de módulo (fora do ciclo do efeito) para não ser cancelado pelo
  // monta/desmonta do StrictMode em dev.
  useEffect(() => {
    if (autoBenchHandled) return;
    const urlWants =
      new URLSearchParams(window.location.search).has("autobench") ||
      window.location.hash.includes("autobench");

    const fire = () => {
      if (autoBenchHandled) return;
      autoBenchHandled = true;
      // Espera a decimação inicial assentar antes de medir.
      window.setTimeout(() => void runBenchmarkSafe(), 2000);
    };

    if (urlWants) {
      fire();
    } else {
      invoke<boolean>("bench_requested")
        .then((yes) => {
          if (yes) fire();
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 1;
    ctx.strokeRect(MARGIN.left, MARGIN.top, plotW, plotH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(MARGIN.left, MARGIN.top, plotW, plotH);
    ctx.clip();
    for (const data of columnsRef.current.values()) {
      drawCurve(ctx, data);
    }
    ctx.restore();

    ctx.fillStyle = "#1a1a1a";
    ctx.font = "9px sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const tick of yScale.ticks(5)) {
      const py = yScale(tick);
      ctx.fillText(yScale.tickFormat(5)(tick), MARGIN.left - 5, py);
    }
  }

  function drawCurve(ctx: CanvasRenderingContext2D, data: ColumnData): void {
    ctx.strokeStyle = data.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    let started = false;
    for (let col = 0; col < data.columns; col++) {
      if (data.filled[col] === 0) continue;
      const px = MARGIN.left + (col / data.columns) * plotW;
      const pyMax = yScale(data.values[col * 2 + 1]);
      const pyMin = yScale(data.values[col * 2]);
      if (!started) {
        ctx.moveTo(px, pyMax);
        started = true;
      } else {
        ctx.lineTo(px, pyMax);
      }
      ctx.lineTo(px, pyMin);
    }
    ctx.stroke();
  }

  function requestDecimate(): void {
    const client = clientRef.current;
    if (!client) return;
    client.requestAll(viewRef.current, plotW);
    needsDrawRef.current = true;
  }

  function onWheel(e: React.WheelEvent<HTMLCanvasElement>): void {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const frac = clamp01((px - MARGIN.left) / plotW);
    const [xMin, xMax] = viewRef.current;
    const span = xMax - xMin;
    const cursorX = xMin + frac * span;
    const factor = e.deltaY > 0 ? 1.15 : 1 / 1.15;
    let newSpan = span * factor;
    const fullSpan = dataset.xDomain[1] - dataset.xDomain[0];
    newSpan = Math.min(Math.max(newSpan, fullSpan * 1e-4), fullSpan);
    let newMin = cursorX - frac * newSpan;
    let newMax = newMin + newSpan;
    [newMin, newMax] = clampWindow(newMin, newMax, dataset.xDomain);
    viewRef.current = [newMin, newMax];
    requestDecimate();
  }

  const dragRef = useRef<{ startPx: number; startDomain: [number, number] } | null>(null);

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>): void {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startPx: e.clientX,
      startDomain: [...viewRef.current] as [number, number],
    };
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>): void {
    const drag = dragRef.current;
    if (!drag) return;
    const dxPx = e.clientX - drag.startPx;
    const [xMin, xMax] = drag.startDomain;
    const span = xMax - xMin;
    const dxData = -(dxPx / plotW) * span;
    let [nMin, nMax] = [xMin + dxData, xMax + dxData];
    [nMin, nMax] = clampWindow(nMin, nMax, dataset.xDomain);
    viewRef.current = [nMin, nMax];
    requestDecimate();
  }

  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>): void {
    dragRef.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
  }

  function onDoubleClick(): void {
    viewRef.current = [...dataset.xDomain] as [number, number];
    requestDecimate();
  }

  /**
   * Benchmark scriptado: por `frames` quadros consecutivos, muda a janela x
   * (zoom senoidal + pan) e pede nova decimação, medindo o tempo real entre
   * quadros no WebView2. Não usa gestos manuais.
   */
  async function runBenchmark(frames = 600): Promise<void> {
    if (benchingRef.current) return;
    benchingRef.current = true;
    setBenchResult(null);
    setBenchStatus("Rodando benchmark no webview…");
    decimateSamplesRef.current = [];

    const fullSpan = dataset.xDomain[1] - dataset.xDomain[0];
    const center = (dataset.xDomain[0] + dataset.xDomain[1]) / 2;
    const frameGaps: number[] = [];

    let prev = performance.now();
    const start = prev;

    await new Promise<void>((resolve) => {
      let i = 0;
      const step = () => {
        // Zoom entre 5% e 100% do domínio + pan, variando a cada quadro.
        const t = i / frames;
        const zoom = 0.05 + 0.95 * (0.5 - 0.5 * Math.cos(t * Math.PI * 6)); // 3 ciclos
        const span = fullSpan * zoom;
        const pan = Math.sin(t * Math.PI * 10) * (fullSpan - span) * 0.5;
        let lo = center + pan - span / 2;
        let hi = lo + span;
        [lo, hi] = clampWindow(lo, hi, dataset.xDomain);
        viewRef.current = [lo, hi];
        requestDecimate();

        const now = performance.now();
        frameGaps.push(now - prev);
        prev = now;
        i++;
        if (i < frames) {
          requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(step);
    });

    const durationMs = performance.now() - start;
    // Descarta o 1º intervalo (aquecimento do primeiro quadro).
    const gaps = frameGaps.slice(1);
    const dec = decimateSamplesRef.current.slice();

    const result: BenchResult = {
      userAgent: navigator.userAgent,
      totalPoints: dataset.totalPoints,
      curves: dataset.curves.length,
      columns: plotW,
      frames: gaps.length,
      durationMs: round2(durationMs),
      fps: round2((gaps.length * 1000) / durationMs),
      frameMeanMs: round2(mean(gaps)),
      frameP95Ms: round2(percentile(gaps, 0.95)),
      frameMaxMs: round2(Math.max(...gaps)),
      decimateMeanMs: round2(mean(dec)),
      decimateP95Ms: round2(percentile(dec, 0.95)),
      decimateMaxMs: round2(dec.length ? Math.max(...dec) : 0),
      timestamp: new Date().toISOString(),
    };

    setBenchResult(result);
    viewRef.current = [...dataset.xDomain] as [number, number];
    requestDecimate();

    // Persiste no disco quando dentro do Tauri.
    try {
      const path = await invoke<string>("save_bench", {
        name: "webview2",
        json: JSON.stringify(result, null, 2),
      });
      setBenchStatus(`Gravado em ${path}`);
    } catch (e) {
      setBenchStatus(`Benchmark concluído (fora do Tauri, não gravado): ${String(e)}`);
    }
    benchingRef.current = false;
  }

  /** Envolve runBenchmark capturando qualquer erro num marcador (diagnóstico). */
  async function runBenchmarkSafe(frames = 600): Promise<void> {
    try {
      await runBenchmark(frames);
    } catch (e) {
      benchingRef.current = false;
      await invoke("save_bench", {
        name: "bench-error",
        json: JSON.stringify({ error: String(e), at: new Date().toISOString() }),
      }).catch(() => {});
    }
  }

  return (
    <div>
      <div style={{ fontSize: 12, color: "#555", marginBottom: 6 }}>
        {dataset.totalPoints.toLocaleString("pt-BR")} pontos em {dataset.curves.length}{" "}
        curvas · roda = zoom · arrastar = mover · duplo clique = reiniciar ·{" "}
        <strong>{hud.fps} fps</strong> · quadro p95 {hud.frameP95Ms} ms · decimação{" "}
        {hud.decimateMaxMs} ms
      </div>
      <canvas
        ref={canvasRef}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onDoubleClick={onDoubleClick}
        style={{ border: "1px solid #ddd", background: "#fff", touchAction: "none", cursor: "grab" }}
      />
      <div style={{ marginTop: 8 }}>
        <button onClick={() => void runBenchmarkSafe()}>Benchmark (600 quadros)</button>
        {benchStatus && (
          <span style={{ fontSize: 12, color: "#555", marginLeft: 8 }}>{benchStatus}</span>
        )}
      </div>
      {benchResult && (
        <pre
          style={{
            fontSize: 11,
            background: "#f6f6f6",
            border: "1px solid #ddd",
            padding: 8,
            marginTop: 8,
            overflowX: "auto",
          }}
        >
          {JSON.stringify(benchResult, null, 2)}
        </pre>
      )}
    </div>
  );
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function clampWindow(
  min: number,
  max: number,
  [domLo, domHi]: [number, number],
): [number, number] {
  const span = max - min;
  if (min < domLo) {
    min = domLo;
    max = domLo + span;
  }
  if (max > domHi) {
    max = domHi;
    min = domHi - span;
  }
  return [Math.max(min, domLo), Math.min(max, domHi)];
}

function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((s, v) => s + v, 0) / xs.length;
}

function percentile(xs: number[], p: number): number {
  if (xs.length === 0) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
