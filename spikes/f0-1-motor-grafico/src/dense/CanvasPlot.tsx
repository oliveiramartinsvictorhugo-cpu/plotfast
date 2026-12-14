import { useEffect, useMemo, useRef, useState, type JSX } from "react";
import { scaleLinear } from "d3-scale";
import { DecimatorClient, type ColumnData } from "./decimatorClient";
import { makeDenseDataset } from "./denseSeries";

/**
 * Plotagem densa em Canvas 2D (tarefa 3 / spike 1b): 200 mil pontos em 3 curvas
 * com decimação min/max por coluna de pixels, zoom (roda) e arrasto, sem WebGL.
 *
 * O desenho é um zigue-zague de duas amostras por coluna (minY, maxY), que
 * preserva picos finos. A decimação roda em Web Workers (um por curva), com os
 * buffers transferidos; o HUD mostra fps, tempo de quadro (p95) e tempo de
 * decimação.
 */

const WIDTH = 760;
const HEIGHT = 300;
const MARGIN = { top: 12, right: 12, bottom: 28, left: 48 };

interface Hud {
  fps: number;
  frameP95Ms: number;
  decimateMaxMs: number;
}

export function CanvasPlot(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dataset = useMemo(() => makeDenseDataset(), []);

  // Janela visível do eixo x (estado da vista). Começa no domínio inteiro.
  const viewRef = useRef<[number, number]>([...dataset.xDomain] as [number, number]);
  // Colunas decimadas correntes, por curva.
  const columnsRef = useRef<Map<string, ColumnData>>(new Map());
  const clientRef = useRef<DecimatorClient | null>(null);
  const needsDrawRef = useRef(true);
  const lastDecimateMsRef = useRef(0);

  const [hud, setHud] = useState<Hud>({ fps: 0, frameP95Ms: 0, decimateMaxMs: 0 });

  const plotW = WIDTH - MARGIN.left - MARGIN.right;
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;

  // Escala y fixa (envolve todas as curvas); x é recalculada por quadro.
  const yScale = useMemo(
    () => scaleLinear().domain(dataset.yDomain).range([MARGIN.top + plotH, MARGIN.top]),
    [dataset.yDomain, plotH],
  );

  useEffect(() => {
    const client = new DecimatorClient(dataset.curves, (data, elapsedMs) => {
      columnsRef.current.set(data.curveId, data);
      // Guarda o maior tempo de decimação do lote corrente (p/ o HUD).
      lastDecimateMsRef.current = Math.max(
        lastDecimateMsRef.current * 0.6, // decai, para refletir o estado atual
        elapsedMs,
      );
      needsDrawRef.current = true;
    });
    clientRef.current = client;

    // Primeiro pedido para a janela inicial.
    client.requestAll(viewRef.current, plotW);
    return () => client.dispose();
  }, [dataset.curves, plotW]);

  // Laço de animação: desenha quando há algo novo e coleta métricas.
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

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    // Moldura
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 1;
    ctx.strokeRect(MARGIN.left, MARGIN.top, plotW, plotH);

    // Clip na área de plotagem
    ctx.save();
    ctx.beginPath();
    ctx.rect(MARGIN.left, MARGIN.top, plotW, plotH);
    ctx.clip();

    for (const data of columnsRef.current.values()) {
      drawCurve(ctx, data);
    }
    ctx.restore();

    // Eixo y (marcas simples)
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
    // As colunas decimadas já cobrem a janela x atual (uma coluna por pixel),
    // então o x vira o índice da coluna; o y usa a escala fixa.
    ctx.strokeStyle = data.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    let started = false;
    for (let col = 0; col < data.columns; col++) {
      if (data.filled[col] === 0) continue;
      const px = MARGIN.left + (col / data.columns) * plotW;
      const pyMax = yScale(data.values[col * 2 + 1]); // topo (y menor em pixel)
      const pyMin = yScale(data.values[col * 2]);
      if (!started) {
        ctx.moveTo(px, pyMax);
        started = true;
      } else {
        ctx.lineTo(px, pyMax);
      }
      ctx.lineTo(px, pyMin); // traço vertical min->max preserva o pico
    }
    ctx.stroke();
  }

  // --- Interação: zoom na roda, arrasto para pan, duplo clique reinicia ---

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

    const factor = e.deltaY > 0 ? 1.15 : 1 / 1.15; // baixo = afasta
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
    const dxData = -(dxPx / plotW) * span; // arrastar p/ direita move a vista p/ esquerda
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

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
