import { area, line } from "d3-shape";
import { clipPolylineAtBreaks, type PolylinePoint } from "./piecewise-scale.js";
import type { DecimatedPoint } from "./decimation.js";
import { renderScientificSvgText } from "./scientific-svg.js";
import type { ArimoFontSet } from "./arimo-metrics.js";
import type { SceneAxis, SceneModel, ScenePanel, SceneSeries } from "./scene.js";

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

/** Draws trace layers only; renderSceneSvg(scene, { includeSeries: false }) supplies the overlay. */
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
      const selected = options.decimated?.[series.id];
      if (series.kind === "scatter") {
        context.fillStyle = series.color;
        for (const point of sourcePoints(series, selected)) {
          const screen = projectPoint(point, panel);
          if (!screen) continue;
          context.beginPath();
          context.arc(screen.x, screen.y, Math.max(1.5, series.lineWidth + 1), 0, Math.PI * 2);
          context.fill();
        }
      } else if (series.kind === "bar") {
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
          generator(segment);
          context.stroke();
        }
      }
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

function svgSeries(panel: ScenePanel, series: SceneSeries): string {
  if (!series.visible) return "";
  if (series.kind === "scatter") {
    const circles = sourcePoints(series).flatMap((point) => {
      const screen = projectPoint(point, panel);
      return screen ? ["<circle cx=\"" + n(screen.x) + "\" cy=\"" + n(screen.y) + "\" r=\"" +
        n(Math.max(1.5, series.lineWidth + 1)) + "\" fill=\"" + escapeXml(series.color) + "\"/>"] : [];
    }).join("");
    return "<g data-series-id=\"" + escapeXml(series.id) + "\">" + circles + "</g>";
  }
  if (series.kind === "bar") {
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
    const d = generator(segment);
    return d ? "<path d=\"" + escapeXml(d) + "\" fill=\"none\" stroke=\"" + escapeXml(series.color) +
      "\" stroke-width=\"" + n(series.lineWidth) + "\"/>" : "";
  }).join("");
  return "<g data-series-id=\"" + escapeXml(series.id) + "\">" + paths + "</g>";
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
  const base = isX
    ? "<path d=\"M " + n(panel.plot.x) + " " + n(panel.plot.y + panel.plot.height) + " H " + n(panel.plot.x + panel.plot.width) + "\"/>"
    : "<path d=\"M " + n(panel.plot.x) + " " + n(panel.plot.y) + " V " + n(panel.plot.y + panel.plot.height) + "\"/>";
  const ticks = axis.ticks.map((tick) => {
    const x = isX ? panel.plot.x + tick.position * panel.plot.width : panel.plot.x;
    const y = isX ? panel.plot.y + panel.plot.height : panel.plot.y + tick.position * panel.plot.height;
    const tx = isX ? x : x - 7;
    const ty = isX ? y + 14 : y + 3;
    return "<path d=\"M " + n(x) + " " + n(y) + " " + (isX ? "v 4" : "h -4") + "\"/>" +
      svgText(tick.label, tx, ty, 9, isX ? "middle" : "end", fonts);
  }).join("");
  const label = isX
    ? svgText(axis.label, panel.plot.x + panel.plot.width / 2, panel.bounds.y + panel.bounds.height - 2, 10, "middle", fonts)
    : "<g transform=\"rotate(-90 " + n(panel.bounds.x + 12) + " " + n(panel.plot.y + panel.plot.height / 2) + ")\">" +
      svgText(axis.label, panel.bounds.x + 12, panel.plot.y + panel.plot.height / 2, 10, "middle", fonts) + "</g>";
  return "<g fill=\"none\" stroke=\"#222\" stroke-width=\"1\"><g>" + base + ticks +
    "</g></g><g fill=\"#222\" stroke=\"none\">" + label + "</g>" + svgBreakMarkers(axis, panel, fonts);
}

function svgObject(scene: SceneModel, object: SceneModel["objects"][number], fonts?: ArimoFontSet): string {
  const item = object.spec;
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
