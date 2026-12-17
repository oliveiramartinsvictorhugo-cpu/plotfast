import { area, line } from "d3-shape";
import { clipPolylineAtBreaks, type PolylinePoint } from "./piecewise-scale.js";
import type { DecimatedPoint } from "./decimation.js";
import { renderScientificSvgText } from "./scientific-svg.js";
import type { ArimoFontSet } from "./arimo-metrics.js";
import type { SceneAxis, SceneModel, ScenePanel, SceneSeries } from "./scene.js";
import { distributionSummary } from "./plot-families.js";

type RenderPoint = PolylinePoint;

export type CanvasRenderOptions = Readonly<{
  /** Results keyed by series ID; omitted series draw from all original samples. */
  decimated?: Readonly<Record<string, readonly DecimatedPoint[]>>;
  clear?: boolean;
}>;

export type SvgRenderOptions = Readonly<{
  /** False for the transparent overlay used above the on-screen Canvas. */
  includeSeries?: boolean;
  title?: string;
  /** Loaded packaged Arimo metrics; embeds font faces and emits measured tspans. */
  fonts?: ArimoFontSet;
}>;

function valueAt(values: SceneSeries["x"], index: number): number {
  return Number(values[index]);
}

function visibleIntervals(axis: SceneAxis): Array<{ from: number; to: number }> {
  return axis.mapping.breaks.map((item) => ({ from: item.domain[0], to: item.domain[1] }));
}

function projectSegment(
  points: readonly PolylinePoint[],
  panel: ScenePanel,
): RenderPoint[][] {
  const projected: RenderPoint[][] = [];
  let current: RenderPoint[] = [];
  const flush = (): void => {
    if (current.length > 1) projected.push(current);
    current = [];
  };
  for (const point of points) {
    const x = panel.xAxis.mapping.map(point.x);
    const y = panel.yAxis.mapping.map(point.y);
    if (x === undefined || y === undefined) {
      flush();
      continue;
    }
    const mapped = Object.freeze({
      x: panel.plot.x + x * panel.plot.width,
      y: panel.plot.y + (1 - y) * panel.plot.height,
    });
    current.push(mapped);
  }
  flush();
  return projected;
}

function sourcePoints(series: SceneSeries, selected?: readonly DecimatedPoint[]): PolylinePoint[] {
  return selected
    ? selected.map((point) => ({ x: point.x, y: point.y }))
    : Array.from({ length: series.x.length }, (_, index) => ({
      x: valueAt(series.x, index), y: valueAt(series.y, index),
    }));
}

function projectPoint(point: PolylinePoint, panel: ScenePanel): RenderPoint | undefined {
  const x = panel.xAxis.mapping.map(point.x);
  const y = panel.yAxis.mapping.map(point.y);
  if (x === undefined || y === undefined) return undefined;
  return Object.freeze({
    x: panel.plot.x + x * panel.plot.width,
    y: panel.plot.y + (1 - y) * panel.plot.height,
  });
}

function seriesSegments(series: SceneSeries, panel: ScenePanel, selected?: readonly DecimatedPoint[]): RenderPoint[][] {
  const source = sourcePoints(series, selected);
  const clipped = clipPolylineAtBreaks(source, visibleIntervals(panel.xAxis), visibleIntervals(panel.yAxis));
  return clipped.flatMap((segment) => projectSegment(segment, panel));
}

type BarRect = Readonly<{ x: number; y: number; width: number; height: number }>;

function barRects(series: SceneSeries, panel: ScenePanel, selected?: readonly DecimatedPoint[]): BarRect[] {
  const points = sourcePoints(series, selected);
  const projected = points.map((point) => projectPoint(point, panel));
  const baseline = panel.yAxis.domain[0];
  const rects: BarRect[] = [];
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index]!;
    const screen = projected[index];
    if (!screen || point.y < baseline || !Number.isFinite(point.y)) continue;
    const neighbor = projected[index + 1] ?? projected[index - 1];
    const width = Math.max(0.5, (neighbor ? Math.abs(neighbor.x - screen.x) : panel.plot.width / Math.max(1, points.length)) * 0.8);
    for (const xSegment of panel.xAxis.mapping.segments) {
      const clipLeft = panel.plot.x + xSegment.range[0] * panel.plot.width;
      const clipRight = panel.plot.x + xSegment.range[1] * panel.plot.width;
      const left = Math.max(screen.x - width / 2, clipLeft);
      const right = Math.min(screen.x + width / 2, clipRight);
      if (right <= left) continue;
      for (const segment of panel.yAxis.mapping.segments) {
      const low = Math.max(baseline, segment.domain[0]);
      const high = Math.min(point.y, segment.domain[1]);
      if (high <= low) continue;
      const lowPosition = panel.yAxis.mapping.map(low);
      const highPosition = panel.yAxis.mapping.map(high);
      if (lowPosition === undefined || highPosition === undefined) continue;
      const yLow = panel.plot.y + (1 - lowPosition) * panel.plot.height;
      const yHigh = panel.plot.y + (1 - highPosition) * panel.plot.height;
      rects.push(Object.freeze({ x: left, y: yHigh, width: right - left, height: yLow - yHigh }));
      }
    }
  }
  return rects;
}

function areaBaselineY(segment: readonly RenderPoint[], panel: ScenePanel): number {
  const first = segment[0];
  if (!first) return panel.plot.y + panel.plot.height;
  const normalized = 1 - (first.y - panel.plot.y) / panel.plot.height;
  const value = panel.yAxis.mapping.invert(normalized);
  const visible = value === undefined
    ? panel.yAxis.mapping.segments[0]
    : panel.yAxis.mapping.segments.find((entry) => value >= entry.domain[0] && value <= entry.domain[1]);
  const lower = visible?.domain[0] ?? panel.yAxis.domain[0];
  const mapped = panel.yAxis.mapping.map(lower) ?? 0;
  return panel.plot.y + (1 - mapped) * panel.plot.height;
}

type ScreenRect = Readonly<{ x: number; y: number; width: number; height: number; color: string }>;
type ScreenSegment = readonly [RenderPoint, RenderPoint];

function drawStepPath(context: CanvasRenderingContext2D, points: readonly RenderPoint[]): void {
  const first = points[0]; if (!first) return;
  context.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i++) { const previous = points[i - 1]!, current = points[i]!; context.lineTo(current.x, previous.y); context.lineTo(current.x, current.y); }
}

function stepPath(points: readonly RenderPoint[]): string {
  const first = points[0]; if (!first) return "";
  let d = `M ${n(first.x)} ${n(first.y)}`;
  for (let i = 1; i < points.length; i++) { const previous = points[i - 1]!, current = points[i]!; d += ` L ${n(current.x)} ${n(previous.y)} L ${n(current.x)} ${n(current.y)}`; }
  return d;
}

function ramp(value: number, low: number, high: number): string {
  const t = high === low ? 0.5 : Math.max(0, Math.min(1, (value - low) / (high - low)));
  const r = Math.round(35 + t * 220), g = Math.round(85 + t * 145), b = Math.round(180 - t * 150);
  return `rgb(${r},${g},${b})`;
}

function heatCells(series: SceneSeries, panel: ScenePanel): ScreenRect[] {
  if (!series.z || series.z.length !== series.x.length) return [];
  const zs = Array.from(series.z, Number).filter(Number.isFinite);
  if (!zs.length) return [];
  const min = zs.reduce((a, b) => Math.min(a, b), Infinity), max = zs.reduce((a, b) => Math.max(a, b), -Infinity);
  const uniqueX = [...new Set(Array.from(series.x, Number).filter(Number.isFinite))].sort((a, b) => a - b);
  const uniqueY = [...new Set(Array.from(series.y, Number).filter(Number.isFinite))].sort((a, b) => a - b);
  const neighborDelta = (values: readonly number[], current: number): number => {
    let low = 0, high = values.length;
    while (low < high) { const mid = (low + high) >>> 1; if (values[mid]! < current) low = mid + 1; else high = mid; }
    const before = low > 0 ? current - values[low - 1]! : Infinity, after = low + 1 < values.length ? values[low + 1]! - current : Infinity;
    const delta = Math.min(before, after); return Number.isFinite(delta) && delta > 0 ? delta : 1;
  };
  const stride = Math.max(1, Math.ceil(series.x.length / 25_000));
  const cells: ScreenRect[] = [];
  for (let i = 0; i < series.x.length; i += stride) {
    const x = Number(series.x[i]), y = Number(series.y[i]), z = Number(series.z![i]);
    if (![x, y, z].every(Number.isFinite)) continue;
    const a = panel.xAxis.mapping.map(x), b = panel.yAxis.mapping.map(y);
    const xHalf = neighborDelta(uniqueX, x) / 2, yHalf = neighborDelta(uniqueY, y) / 2;
    const x0 = panel.xAxis.mapping.map(x - xHalf), x1 = panel.xAxis.mapping.map(x + xHalf);
    const y0 = panel.yAxis.mapping.map(y - yHalf), y1 = panel.yAxis.mapping.map(y + yHalf);
    if (a === undefined || b === undefined || x0 === undefined || x1 === undefined || y0 === undefined || y1 === undefined) continue;
    cells.push({ x: panel.plot.x + Math.min(x0, x1) * panel.plot.width, y: panel.plot.y + (1 - Math.max(y0, y1)) * panel.plot.height,
      width: Math.max(0.5, Math.abs(x1 - x0) * panel.plot.width), height: Math.max(0.5, Math.abs(y1 - y0) * panel.plot.height), color: ramp(z, min, max) });
  }
  return cells;
}

function errorSegments(series: SceneSeries, panel: ScenePanel): ScreenSegment[] {
  const out: ScreenSegment[] = [];
  const add = (x1: number, y1: number, x2: number, y2: number): void => {
    const a = projectPoint({ x: x1, y: y1 }, panel), b = projectPoint({ x: x2, y: y2 }, panel);
    if (a && b) out.push([a, b]);
  };
  for (let i = 0; i < series.x.length; i++) {
    const x = Number(series.x[i]), y = Number(series.y[i]); if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (series.yError) { const err = Math.abs(Number(series.yError[i])); if (Number.isFinite(err)) { add(x, y - err, x, y + err); add(x - (Number(series.x[i + 1] ?? x) - x) * .06, y - err, x + (Number(series.x[i + 1] ?? x) - x) * .06, y - err); add(x - (Number(series.x[i + 1] ?? x) - x) * .06, y + err, x + (Number(series.x[i + 1] ?? x) - x) * .06, y + err); } }
    if (series.xError) { const err = Math.abs(Number(series.xError[i])); if (Number.isFinite(err)) { add(x - err, y, x + err, y); add(x - err, y - series.lineWidth * .03, x - err, y + series.lineWidth * .03); add(x + err, y - series.lineWidth * .03, x + err, y + series.lineWidth * .03); } }
  }
  return out;
}

function distributionLines(series: SceneSeries, panel: ScenePanel): ScreenSegment[] {
  const summary = distributionSummary(series.y); if (!summary) return [];
  const center = (panel.xAxis.domain[0] + panel.xAxis.domain[1]) / 2;
  const cap = (panel.xAxis.domain[1] - panel.xAxis.domain[0]) * .08;
  const screen = (x: number, y: number): RenderPoint | undefined => projectPoint({ x, y }, panel);
  const out: ScreenSegment[] = [];
  const add = (a: RenderPoint | undefined, b: RenderPoint | undefined): void => { if (a && b) out.push([a, b]); };
  add(screen(center, summary.min), screen(center, summary.max));
  add(screen(center - cap, summary.min), screen(center + cap, summary.min));
  add(screen(center - cap, summary.max), screen(center + cap, summary.max));
  add(screen(center - cap, summary.q1), screen(center + cap, summary.q1));
  add(screen(center - cap, summary.q3), screen(center + cap, summary.q3));
  add(screen(center - cap, summary.q1), screen(center - cap, summary.q3));
  add(screen(center + cap, summary.q1), screen(center + cap, summary.q3));
  add(screen(center - cap, summary.median), screen(center + cap, summary.median));
  return out;
}

function violinPoints(series: SceneSeries, panel: ScenePanel): RenderPoint[] {
  const values = Array.from(series.y, Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (values.length < 2) return [];
  const min = values[0]!, max = values.at(-1)!, span = max - min || 1, bandwidth = Math.max(span * .08, 1e-12);
  const center = (panel.xAxis.domain[0] + panel.xAxis.domain[1]) / 2, half = (panel.xAxis.domain[1] - panel.xAxis.domain[0]) * .1;
  const density = Array.from({ length: 32 }, (_, i) => { const y = min + span * i / 31; const d = values.reduce((sum, v) => sum + Math.exp(-.5 * ((y - v) / bandwidth) ** 2), 0); return { y, d }; });
  const peak = Math.max(...density.map((entry) => entry.d));
  const points = [...density.map(({ y, d }) => projectPoint({ x: center - half * d / peak, y }, panel)).filter((p): p is RenderPoint => p !== undefined),
    ...density.slice().reverse().map(({ y, d }) => projectPoint({ x: center + half * d / peak, y }, panel)).filter((p): p is RenderPoint => p !== undefined)];
  return points;
}

function contourSegments(series: SceneSeries, panel: ScenePanel): ScreenSegment[] {
  if (!series.z || series.z.length !== series.x.length) return [];
  const sampleAxis = (values: SceneSeries["x"]): number[] => {
    const sorted = [...new Set(Array.from(values, Number).filter(Number.isFinite))].sort((a, b) => a - b);
    if (sorted.length <= 128) return sorted;
    const stride = (sorted.length - 1) / 127;
    return Array.from({ length: 128 }, (_, index) => sorted[Math.round(index * stride)]!);
  };
  const xs = sampleAxis(series.x), ys = sampleAxis(series.y);
  if (xs.length < 2 || ys.length < 2) return [];
  const grid = new Map<string, { x: number; y: number; z: number }>();
  for (let i = 0; i < series.x.length; i++) grid.set(`${Number(series.x[i])}:${Number(series.y[i])}`, { x: Number(series.x[i]), y: Number(series.y[i]), z: Number(series.z[i]) });
  const zValues = Array.from(series.z, Number).filter(Number.isFinite), min = zValues.reduce((a, b) => Math.min(a, b), Infinity), max = zValues.reduce((a, b) => Math.max(a, b), -Infinity), output: ScreenSegment[] = [];
  for (const fraction of [.25, .5, .75]) {
    const level = min + (max - min) * fraction;
    for (let yi = 0; yi < ys.length - 1; yi++) for (let xi = 0; xi < xs.length - 1; xi++) {
      const corners = [grid.get(`${xs[xi]}:${ys[yi]}`), grid.get(`${xs[xi + 1]}:${ys[yi]}`), grid.get(`${xs[xi + 1]}:${ys[yi + 1]}`), grid.get(`${xs[xi]}:${ys[yi + 1]}`)];
      if (corners.some((corner) => !corner || !Number.isFinite(corner.z))) continue;
      const hits: RenderPoint[] = [];
      for (let edge = 0; edge < 4; edge++) {
        const a = corners[edge]!, b = corners[(edge + 1) % 4]!;
        if ((a.z < level) !== (b.z < level)) { const t = (level - a.z) / (b.z - a.z); const p = projectPoint({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, panel); if (p) hits.push(p); }
      }
      if (hits.length >= 2) output.push([hits[0]!, hits[1]!]);
      if (hits.length === 4) output.push([hits[2]!, hits[3]!]);
    }
  }
  return output;
}

/** Draws trace layers only; renderSceneSvg(scene, { includeSeries: false }) supplies the overlay. */
function canvasMarker(context: CanvasRenderingContext2D, series: SceneSeries, x: number, y: number): void {
  if (series.marker === "none") return;
  const size = series.markerSize;
  context.beginPath();
  if (series.marker === "square") context.rect(x - size, y - size, size * 2, size * 2);
  else if (series.marker === "triangle") { context.moveTo(x, y - size); context.lineTo(x + size, y + size); context.lineTo(x - size, y + size); context.closePath(); }
  else context.arc(x, y, size, 0, Math.PI * 2);
  context.fillStyle = series.color; context.fill();
}

export function renderSceneCanvas(
  canvas: HTMLCanvasElement,
  scene: SceneModel,
  options: CanvasRenderOptions = {},
): void {
  const ratio = scene.viewport.devicePixelRatio;
  const pixelWidth = Math.max(1, Math.round(scene.viewport.width * ratio));
  const pixelHeight = Math.max(1, Math.round(scene.viewport.height * ratio));
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponível.");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  if (options.clear !== false) context.clearRect(0, 0, scene.viewport.width, scene.viewport.height);
  const generator = line<RenderPoint>().x((point) => point.x).y((point) => point.y).context(context);
  for (const panel of scene.panels) {
    context.save();
    context.beginPath();
    context.rect(panel.plot.x, panel.plot.y, panel.plot.width, panel.plot.height);
    context.clip();
    for (const series of panel.series) {
      if (!series.visible) continue;
      context.strokeStyle = series.color;
      context.lineWidth = series.lineWidth;
      context.setLineDash?.(series.lineStyle === "dashed" ? [7, 4] : series.lineStyle === "dotted" ? [2, 3] : []);
      const selected = ["line", "scatter", "step", "area"].includes(series.kind) ? options.decimated?.[series.id] : undefined;
      if (series.kind === "heatmap" || series.kind === "histogram2d" || series.kind === "image") {
        for (const cell of heatCells(series, panel)) { context.fillStyle = cell.color; context.fillRect(cell.x, cell.y, cell.width, cell.height); }
      } else if (series.kind === "contour") {
        context.strokeStyle = series.color; context.lineWidth = series.lineWidth;
        for (const [a, b] of contourSegments(series, panel)) { context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke(); }
      } else if (series.kind === "box") {
        context.strokeStyle = series.color; context.lineWidth = series.lineWidth;
        for (const [a, b] of distributionLines(series, panel)) { context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke(); }
      } else if (series.kind === "violin") {
        const points = violinPoints(series, panel); if (points.length > 2) { context.fillStyle = series.color; context.globalAlpha = 0.42; context.beginPath(); context.moveTo(points[0]!.x, points[0]!.y); for (const point of points.slice(1)) context.lineTo(point.x, point.y); context.closePath(); context.fill(); context.globalAlpha = 1; }
      } else if (series.kind === "errorBars") {
        context.strokeStyle = series.color; context.lineWidth = series.lineWidth;
        for (const [a, b] of errorSegments(series, panel)) { context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke(); }
        for (const segment of seriesSegments(series, panel, selected)) { context.beginPath(); generator(segment); context.stroke(); }
      } else if (series.kind === "scatter" || series.kind === "qq") {
        context.fillStyle = series.color;
        for (const point of sourcePoints(series, selected)) {
          const screen = projectPoint(point, panel);
          if (!screen) continue;
          canvasMarker(context, series, screen.x, screen.y);
        }
        if (series.kind === "qq") {
          const low = Math.max(panel.xAxis.domain[0], panel.yAxis.domain[0]), high = Math.min(panel.xAxis.domain[1], panel.yAxis.domain[1]);
          if (high > low) { const a = projectPoint({ x: low, y: low }, panel), b = projectPoint({ x: high, y: high }, panel); if (a && b) { context.strokeStyle = "#777"; context.lineWidth = 1; context.setLineDash([4, 3]); context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke(); context.setLineDash([]); } }
        }
      } else if (series.kind === "bar" || series.kind === "histogram") {
        context.fillStyle = series.color;
        for (const rect of barRects(series, panel, selected)) context.fillRect(rect.x, rect.y, rect.width, rect.height);
      } else if (series.kind === "area") {
        context.fillStyle = series.color;
        for (const segment of seriesSegments(series, panel, selected)) {
          context.beginPath();
          const generator = area<RenderPoint>().x((point) => point.x).y0(areaBaselineY(segment, panel)).y1((point) => point.y).context(context);
          generator(segment);
          context.fill();
        }
      } else {
        for (const segment of seriesSegments(series, panel, selected)) {
          context.beginPath();
          if (series.kind === "step") drawStepPath(context, segment); else generator(segment);
          context.stroke();
        }
        if (series.marker !== "none") for (const point of sourcePoints(series, selected)) {
          const screen = projectPoint(point, panel);
          if (!screen) continue;
          canvasMarker(context, series, screen.x, screen.y);
        }
      }
      context.setLineDash?.([]);
    }
    context.restore();
  }
}

const escapeXml = (value: string): string => value
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll("\"", "&quot;")
  .replaceAll("'", "&apos;");

const n = (value: number): string => Object.is(value, -0) ? "0" : String(value);

function svgMarker(series: SceneSeries, x: number, y: number): string {
  if (series.marker === "none") return "";
  const size = series.markerSize;
  if (series.marker === "square") return `<rect x="${n(x - size)}" y="${n(y - size)}" width="${n(size * 2)}" height="${n(size * 2)}" fill="${escapeXml(series.color)}"/>`;
  if (series.marker === "triangle") return `<path d="M ${n(x)} ${n(y - size)} L ${n(x + size)} ${n(y + size)} L ${n(x - size)} ${n(y + size)} Z" fill="${escapeXml(series.color)}"/>`;
  return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(size)}" fill="${escapeXml(series.color)}"/>`;
}

function svgSeries(panel: ScenePanel, series: SceneSeries): string {
  if (!series.visible) return "";
  if (series.kind === "heatmap" || series.kind === "histogram2d" || series.kind === "image") {
    const cells = heatCells(series, panel).map((cell) => `<rect x="${n(cell.x)}" y="${n(cell.y)}" width="${n(cell.width)}" height="${n(cell.height)}" fill="${cell.color}"/>`).join("");
    return `<g data-series-id="${escapeXml(series.id)}">${cells}</g>`;
  }
  if (series.kind === "contour") {
    const paths = contourSegments(series, panel).map(([a, b]) => `<path d="M ${n(a.x)} ${n(a.y)} L ${n(b.x)} ${n(b.y)}" fill="none" stroke="${escapeXml(series.color)}" stroke-width="${n(series.lineWidth)}"/>`).join("");
    return `<g data-series-id="${escapeXml(series.id)}">${paths}</g>`;
  }
  if (series.kind === "box") {
    const paths = distributionLines(series, panel).map(([a, b]) => `<path d="M ${n(a.x)} ${n(a.y)} L ${n(b.x)} ${n(b.y)}" fill="none" stroke="${escapeXml(series.color)}" stroke-width="${n(series.lineWidth)}"/>`).join("");
    return `<g data-series-id="${escapeXml(series.id)}">${paths}</g>`;
  }
  if (series.kind === "violin") {
    const points = violinPoints(series, panel), d = points.length > 2 ? `M ${points.map((p) => `${n(p.x)} ${n(p.y)}`).join(" L ")} Z` : "";
    return `<g data-series-id="${escapeXml(series.id)}"><path d="${d}" fill="${escapeXml(series.color)}" fill-opacity="0.42" stroke="${escapeXml(series.color)}"/></g>`;
  }
  if (series.kind === "errorBars") {
    const bars = errorSegments(series, panel).map(([a, b]) => `<path d="M ${n(a.x)} ${n(a.y)} L ${n(b.x)} ${n(b.y)}"/>`).join("");
    const linePaths = seriesSegments(series, panel).map((segment) => { const d = line<RenderPoint>().x((p) => p.x).y((p) => p.y)(segment); return d ? `<path d="${escapeXml(d)}"/>` : ""; }).join("");
    return `<g data-series-id="${escapeXml(series.id)}" fill="none" stroke="${escapeXml(series.color)}" stroke-width="${n(series.lineWidth)}">${bars}${linePaths}</g>`;
  }
  if (series.kind === "scatter" || series.kind === "qq") {
    const circles = sourcePoints(series).flatMap((point) => {
      const screen = projectPoint(point, panel);
      return screen ? [svgMarker(series, screen.x, screen.y)] : [];
    }).join("");
    let reference = "";
    if (series.kind === "qq") { const low = Math.max(panel.xAxis.domain[0], panel.yAxis.domain[0]), high = Math.min(panel.xAxis.domain[1], panel.yAxis.domain[1]); const a = projectPoint({ x: low, y: low }, panel), b = projectPoint({ x: high, y: high }, panel); if (a && b && high > low) reference = `<path d="M ${n(a.x)} ${n(a.y)} L ${n(b.x)} ${n(b.y)}" stroke="#777" stroke-dasharray="4 3"/>`; }
    return "<g data-series-id=\"" + escapeXml(series.id) + "\">" + reference + circles + "</g>";
  }
  if (series.kind === "bar" || series.kind === "histogram") {
    const rects = barRects(series, panel).map((rect) => "<rect x=\"" + n(rect.x) + "\" y=\"" + n(rect.y) +
      "\" width=\"" + n(rect.width) + "\" height=\"" + n(rect.height) + "\" fill=\"" + escapeXml(series.color) + "\"/>").join("");
    return "<g data-series-id=\"" + escapeXml(series.id) + "\">" + rects + "</g>";
  }
  const generator = line<RenderPoint>().x((point) => point.x).y((point) => point.y);
  const paths = seriesSegments(series, panel).map((segment) => {
    if (series.kind === "area") {
      const d = area<RenderPoint>().x((point) => point.x).y0(areaBaselineY(segment, panel)).y1((point) => point.y)(segment);
      return d ? "<path d=\"" + escapeXml(d) + "\" fill=\"" + escapeXml(series.color) + "\" fill-opacity=\"0.35\"/>" : "";
    }
    const d = series.kind === "step" ? stepPath(segment) : generator(segment);
    return d ? "<path d=\"" + escapeXml(d) + "\" fill=\"none\" stroke=\"" + escapeXml(series.color) +
      "\" stroke-width=\"" + n(series.lineWidth) + "\"" + (series.lineStyle === "dashed" ? ' stroke-dasharray="7 4"' : series.lineStyle === "dotted" ? ' stroke-dasharray="2 3"' : "") + "/>" : "";
  }).join("");
  const markers = series.marker === "none" ? "" : sourcePoints(series).flatMap((point) => {
    const screen = projectPoint(point, panel);
    if (!screen) return [];
    return [svgMarker(series, screen.x, screen.y)];
  }).join("");
  return "<g data-series-id=\"" + escapeXml(series.id) + "\">" + paths + markers + "</g>";
}

function svgText(
  markup: string,
  x: number,
  y: number,
  fontSize: number,
  anchor: "start" | "middle" | "end",
  fonts?: ArimoFontSet,
  id?: string,
): string {
  if (fonts) return renderScientificSvgText(fonts, markup, { x, y, fontSize, anchor, id });
  const idAttribute = id ? " id=\"" + escapeXml(id) + "\"" : "";
  return "<text" + idAttribute + " x=\"" + n(x) + "\" y=\"" + n(y) + "\" text-anchor=\"" + anchor +
    "\" font-family=\"Arimo\" font-size=\"" + n(fontSize) + "\">" + escapeXml(markup) + "</text>";
}

function svgBreakMarkers(axis: SceneAxis, panel: ScenePanel, fonts?: ArimoFontSet): string {
  return axis.breaks.map((entry) => {
    const isY = entry.edges[0] === "left";
    const x = isY ? [panel.plot.x, panel.plot.x + panel.plot.width] : [
      panel.plot.x + entry.markerPosition * panel.plot.width,
    ];
    const y = isY
      ? [panel.plot.y + entry.markerPosition * panel.plot.height]
      : [panel.plot.y, panel.plot.y + panel.plot.height];
    const marks = x.flatMap((edgeX) => y.map((edgeY) => {
      if (entry.mark === "none") return "";
      const hitArea = "<rect class=\"axis-break-hit-area\" x=\"" + n(edgeX - 9) + "\" y=\"" +
        n(edgeY - 9) + "\" width=\"18\" height=\"18\" fill=\"transparent\" stroke=\"none\" pointer-events=\"all\"/>";
      if (entry.mark === "hatch") {
        return hitArea + "<path d=\"M " + n(edgeX - 5) + " " + n(edgeY - 4) + " l 10 8 M " +
          n(edgeX - 5) + " " + n(edgeY + 1) + " l 4 3\"/>";
      }
      return hitArea + "<path d=\"M " + n(edgeX - 5) + " " + n(edgeY - 3) + " l 3 -3 l 4 6 l 3 -3\"/>";
    })).join("");
    const breakLabel = entry.labelFrom + "–" + entry.labelTo + (entry.cutMaximumLabel ? " · máx. " + entry.cutMaximumLabel : "");
    return "<g class=\"axis-break\" data-axis-id=\"" + escapeXml(axis.id) + "\" data-from=\"" +
      n(entry.from) + "\" data-to=\"" + n(entry.to) + "\" role=\"button\" tabindex=\"0\" aria-label=\"Quebra de eixo " +
      escapeXml(axis.label + ", de " + entry.labelFrom + " até " + entry.labelTo) + "\" fill=\"none\" stroke=\"#222\" stroke-width=\"1.2\">" +
      marks + "<g fill=\"#222\" stroke=\"none\">" + svgText(breakLabel, panel.plot.x, panel.plot.y - 3, 8, "start", fonts) + "</g></g>";
  }).join("");
}

function svgAxis(axis: SceneAxis, panel: ScenePanel, orientation: "x" | "y", fonts?: ArimoFontSet): string {
  const isX = orientation === "x";
  const base = !axis.showPrimary ? "" : isX
    ? "<path d=\"M " + n(panel.plot.x) + " " + n(panel.plot.y + panel.plot.height) + " H " + n(panel.plot.x + panel.plot.width) + "\"/>"
    : "<path d=\"M " + n(panel.plot.x) + " " + n(panel.plot.y) + " V " + n(panel.plot.y + panel.plot.height) + "\"/>";
  const opposite = !axis.showOpposite ? "" : isX
    ? "<path d=\"M " + n(panel.plot.x) + " " + n(panel.plot.y) + " H " + n(panel.plot.x + panel.plot.width) + "\"/>"
    : "<path d=\"M " + n(panel.plot.x + panel.plot.width) + " " + n(panel.plot.y) + " V " + n(panel.plot.y + panel.plot.height) + "\"/>";
  const ticks = !axis.showPrimary ? "" : axis.ticks.map((tick) => {
    const x = isX ? panel.plot.x + tick.position * panel.plot.width : panel.plot.x;
    const y = isX ? panel.plot.y + panel.plot.height : panel.plot.y + tick.position * panel.plot.height;
    const tx = isX ? x : x - 7;
    const ty = isX ? y + 14 : y + 3;
    return "<path d=\"M " + n(x) + " " + n(y) + " " + (isX ? "v 4" : "h -4") + "\"/>" +
      svgText(tick.label, tx, ty, 9, isX ? "middle" : "end", fonts);
  }).join("");
  const oppositeTicks = !axis.showOpposite ? "" : axis.ticks.map((tick) => {
    const x = isX ? panel.plot.x + tick.position * panel.plot.width : panel.plot.x + panel.plot.width;
    const y = isX ? panel.plot.y : panel.plot.y + tick.position * panel.plot.height;
    return "<path d=\"M " + n(x) + " " + n(y) + " " + (isX ? "v -4" : "h 4") + "\"/>";
  }).join("");
  const minor = !axis.showPrimary || axis.minorTicks < 1 ? "" : axis.ticks.slice(0, -1).map((tick, index) => {
    const next = axis.ticks[index + 1]!;
    return Array.from({ length: axis.minorTicks }, (_, step) => {
      const position = tick.position + (next.position - tick.position) * (step + 1) / (axis.minorTicks + 1);
      const x = isX ? panel.plot.x + position * panel.plot.width : panel.plot.x;
      const y = isX ? panel.plot.y + panel.plot.height : panel.plot.y + position * panel.plot.height;
      return "<path d=\"M " + n(x) + " " + n(y) + " " + (isX ? "v 2" : "h -2") + "\"/>";
    }).join("");
  }).join("");
  const label = isX
    ? svgText(axis.label, panel.plot.x + panel.plot.width / 2, panel.bounds.y + panel.bounds.height - 2, 10, "middle", fonts)
    : "<g transform=\"rotate(-90 " + n(panel.bounds.x + 12) + " " + n(panel.plot.y + panel.plot.height / 2) + ")\">" +
      svgText(axis.label, panel.bounds.x + 12, panel.plot.y + panel.plot.height / 2, 10, "middle", fonts) + "</g>";
  return "<g fill=\"none\" stroke=\"#222\" stroke-width=\"1\"><g>" + base + opposite + ticks + oppositeTicks + minor +
    "</g></g><g fill=\"#222\" stroke=\"none\">" + label + "</g>" + svgBreakMarkers(axis, panel, fonts);
}

function svgObject(scene: SceneModel, object: SceneModel["objects"][number], fonts?: ArimoFontSet): string {
  const item = object.spec;
  if (item.visible === false) return "";
  if (item.kind === "text") {
    return svgText(item.text, item.x * scene.viewport.width, item.y * scene.viewport.height, item.fontSize, "start", fonts, object.svgId);
  }
  if (item.kind === "line" || item.kind === "arrow") {
    return "<path id=\"" + escapeXml(object.svgId) + "\" d=\"M " + n(item.x1 * scene.viewport.width) + " " +
      n(item.y1 * scene.viewport.height) + " L " + n(item.x2 * scene.viewport.width) + " " +
      n(item.y2 * scene.viewport.height) + "\" fill=\"none\" stroke=\"" + escapeXml(item.color) +
      "\" stroke-width=\"" + n(item.lineWidth) + "\"" + (item.kind === "arrow" ? " marker-end=\"url(#arrow-" + escapeXml(scene.figureId) + ")\"" : "") + "/>";
  }
  if (item.kind !== "rectangle") return "";
  return "<rect id=\"" + escapeXml(object.svgId) + "\" x=\"" + n(item.x * scene.viewport.width) +
    "\" y=\"" + n(item.y * scene.viewport.height) + "\" width=\"" + n(item.width * scene.viewport.width) +
    "\" height=\"" + n(item.height * scene.viewport.height) + "\" stroke=\"" + escapeXml(item.stroke) +
    "\" fill=\"" + escapeXml(item.fill) + "\"/>";
}

/** Deterministic SVG from the same scene. Pass includeSeries=false for the on-screen vector overlay. */
export function renderSceneSvg(scene: SceneModel, options: SvgRenderOptions = {}): string {
  const title = options.title ? "<title>" + escapeXml(options.title) + "</title>" : "";
  const fontStyles = options.fonts ? "<style>" + options.fonts.fontFaceCss + "</style>" : "";
  const defs = scene.panels.map((panel) =>
    "<clipPath id=\"" + escapeXml(panel.clipId) + "\"><rect x=\"" + n(panel.plot.x) + "\" y=\"" +
    n(panel.plot.y) + "\" width=\"" + n(panel.plot.width) + "\" height=\"" + n(panel.plot.height) + "\"/></clipPath>",
  ).join("") + (scene.objects.some((object) => object.spec.kind === "arrow")
    ? "<marker id=\"arrow-" + escapeXml(scene.figureId) + "\" markerWidth=\"8\" markerHeight=\"8\" refX=\"7\" refY=\"4\" orient=\"auto\"><path d=\"M0,0 L8,4 L0,8 z\" fill=\"#222\"/></marker>"
    : "");
  const panels = scene.panels.map((panel) => {
    const traces = options.includeSeries === false ? "" : "<g clip-path=\"url(#" + escapeXml(panel.clipId) + ")\">" +
      panel.series.map((series) => svgSeries(panel, series)).join("") + "</g>";
    return "<g data-panel-id=\"" + escapeXml(panel.id) + "\">" + traces +
      svgAxis(panel.xAxis, panel, "x", options.fonts) + svgAxis(panel.yAxis, panel, "y", options.fonts) + "</g>";
  }).join("");
  const objects = scene.objects.map((object) => svgObject(scene, object, options.fonts)).join("");
  return "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"" + n(scene.viewport.width) +
    "\" height=\"" + n(scene.viewport.height) + "\" viewBox=\"0 0 " + n(scene.viewport.width) +
    " " + n(scene.viewport.height) + "\">" + title + "<defs>" + defs + fontStyles + "</defs>" + panels + objects + "</svg>";
}
