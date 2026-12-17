import { serializeFigureSpec, validateFigureSpec } from "./figure-spec.js";
import type { AxisSpec, FigureObjectSpec, FigureSpec, PanelSpec, SeriesSpec } from "./figure-spec.js";
import { createPiecewiseAxisScale, type AxisBreakMapping, type PiecewiseAxisScale } from "./piecewise-scale.js";
import { mapPlotFamily } from "./plot-families.js";

/** Numeric column view borrowed from the data owner; never copied by scene building. */
export type NumericBuffer =
  | Float32Array | Float64Array
  | Int8Array | Uint8Array | Uint8ClampedArray
  | Int16Array | Uint16Array | Int32Array | Uint32Array
  | BigInt64Array | BigUint64Array;

export type ResolvedDataset = {
  readonly revision: string | number;
  readonly columns: Readonly<Record<string, NumericBuffer>>;
};

/** Synchronous, host-independent read interface over already-open dataset buffers. */
export interface DatasetResolver {
  resolve(datasetId: string): ResolvedDataset | undefined;
}

export type FigureViewport = {
  readonly width: number;
  readonly height: number;
  readonly devicePixelRatio?: number;
  /** Optional transient zoom domains keyed by axis ID; never written to FigureSpec. */
  readonly axisDomains?: Readonly<Record<string, readonly [number, number]>>;
  /** Transient visibility switch; false never removes persisted breaks. */
  readonly showBreaks?: Readonly<Record<string, boolean>>;
};

export type SceneRect = Readonly<{ x: number; y: number; width: number; height: number }>;
export type SceneTick = Readonly<{ value: number; position: number; label: string }>;
export type SceneAxis = Readonly<{
  id: string;
  scale: AxisSpec["scale"];
  domain: readonly [number, number];
  label: string;
  ticks: readonly SceneTick[];
  mapping: PiecewiseAxisScale;
  breaks: readonly SceneAxisBreak[];
  showPrimary: boolean;
  showOpposite: boolean;
  minorTicks: number;
  numberFormat: NonNullable<AxisSpec["numberFormat"]>;
  decimals: number;
}>;

export type SceneAxisBreak = Readonly<{
  id: string;
  from: number;
  to: number;
  labelFrom: string;
  labelTo: string;
  gap: readonly [number, number];
  markerPosition: number;
  mark: AxisBreakMapping["spec"]["mark"];
  edges: readonly ["top", "bottom"] | readonly ["left", "right"];
  cutMaximum?: number;
  cutMaximumLabel?: string;
}>;

export type ScenePreflightIssue = Readonly<{
  code: "break_mark_required" | "empty_series" | "series_unavailable";
  severity: "error" | "warning";
  axisId?: string;
  seriesId?: string;
  from?: number;
  to?: number;
  message: string;
}>;

export type SceneSeries = Readonly<{
  id: string;
  datasetId: string;
  revision: string | number;
  kind: SeriesSpec["kind"];
  color: string;
  lineWidth: number;
  visible: boolean;
  x: NumericBuffer;
  y: NumericBuffer;
  z?: NumericBuffer;
  xError?: NumericBuffer;
  yError?: NumericBuffer;
  lineStyle: NonNullable<SeriesSpec["lineStyle"]>;
  marker: NonNullable<SeriesSpec["marker"]>;
  markerSize: number;
}>;

export type ScenePanel = Readonly<{
  id: string;
  bounds: SceneRect;
  plot: SceneRect;
  clipId: string;
  xAxis: SceneAxis;
  yAxis: SceneAxis;
  series: readonly SceneSeries[];
  inset: boolean;
}>;

export type SceneObject = Readonly<{
  id: string;
  svgId: string;
  spec: FigureObjectSpec;
}>;

export type SceneModel = Readonly<{
  figureId: string;
  sceneKey: string;
  viewport: Readonly<{ width: number; height: number; devicePixelRatio: number }>;
  panels: readonly ScenePanel[];
  objects: readonly SceneObject[];
  preflight: readonly ScenePreflightIssue[];
}>;

export class SceneBuildError extends Error {
  constructor(
    message: string,
    readonly code: "invalid_viewport" | "missing_dataset" | "missing_column" | "length_mismatch" | "invalid_domain",
    readonly path?: string,
  ) {
    super(message);
    this.name = "SceneBuildError";
  }
}

function sceneFail(
  code: SceneBuildError["code"],
  path: string,
  message: string,
): never {
  throw new SceneBuildError(path + ": " + message, code, path);
}

const numberText = (value: number): string => Object.is(value, -0) ? "0" : String(value);

function linearTicks(min: number, max: number, target = 5): number[] {
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) return [min, max];
  const rawStep = span / target;
  const exponent = Math.floor(Math.log10(rawStep));
  const magnitude = 10 ** exponent;
  const fraction = rawStep / magnitude;
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  const step = niceFraction * magnitude;
  const first = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let value = first, count = 0; value <= max && count < 100; value = Number((value + step).toPrecision(14)), count += 1) {
    ticks.push(Object.is(value, -0) ? 0 : value);
  }
  if (ticks.length === 0) return [min, max];
  return ticks;
}

function axisDomain(axis: AxisSpec, viewport: FigureViewport, path: string): [number, number] {
  const override = viewport.axisDomains?.[axis.id];
  const domain: [number, number] = override ? [override[0], override[1]] : [axis.domain[0], axis.domain[1]];
  if (!domain.every(Number.isFinite) || domain[1] <= domain[0]) {
    return sceneFail("invalid_domain", path, "domínio de vista deve ser finito e crescente");
  }
  if (axis.scale === "log" && domain[0] <= 0) {
    return sceneFail("invalid_domain", path, "domínio logarítmico deve ser positivo");
  }
  return domain;
}

function tickValues(scale: AxisSpec["scale"], domain: [number, number], target?: number): number[] {
  if (scale === "log") {
    const firstPower = Math.ceil(Math.log10(domain[0]));
    const lastPower = Math.floor(Math.log10(domain[1]));
    const powers: number[] = [];
    for (let power = firstPower; power <= lastPower && powers.length < 100; power += 1) powers.push(10 ** power);
    return powers.length > 0 ? powers : [domain[0], domain[1]];
  }
  return linearTicks(domain[0], domain[1], target);
}

function tickLabel(value: number, scale: AxisSpec["scale"]): string {
  if (scale === "date") {
    const date = new Date(value);
    if (Number.isFinite(date.getTime())) return date.toISOString();
  }
  return numberText(value);
}

function buildAxis(
  axis: AxisSpec,
  viewport: FigureViewport,
  path: string,
  invert: boolean,
  orientation: "x" | "y",
  values: readonly NumericBuffer[],
): SceneAxis {
  let domain = axisDomain(axis, viewport, path);
  if (axis.autoDomain && !axis.breaks?.length && !viewport.axisDomains?.[axis.id]) {
    let min = Infinity, max = -Infinity;
    for (const buffer of values) for (let i = 0; i < buffer.length; i++) { const value = Number(buffer[i]); if (Number.isFinite(value)) { min = Math.min(min, value); max = Math.max(max, value); } }
    if (Number.isFinite(min) && Number.isFinite(max)) {
      if (axis.scale === "log") min = Math.max(Number.MIN_VALUE, min);
      const padding = min === max ? Math.max(Math.abs(min) * 0.05, 0.5) : (max - min) * 0.04;
      domain = [axis.scale === "log" ? min : min - padding, max + padding];
    }
  }
  const enabled = viewport.showBreaks?.[axis.id] !== false;
  const mapping = createPiecewiseAxisScale(axis, domain, enabled);
  const tickValuesForAxis = new Set(tickValues(axis.scale, domain, axis.majorTicks));
  for (const entry of mapping.breaks) {
    tickValuesForAxis.add(entry.domain[0]);
    tickValuesForAxis.add(entry.domain[1]);
  }
  const ticks = [...tickValuesForAxis].filter((value) => mapping.map(value) !== undefined).sort((a, b) => a - b).map((value) => {
    const mapped = mapping.map(value)!;
    return Object.freeze({
      value,
      position: invert ? 1 - mapped : mapped,
      label: axis.numberFormat === "fixed" ? value.toFixed(axis.decimals ?? 2) : axis.numberFormat === "scientific" ? value.toExponential(axis.decimals ?? 2) : tickLabel(value, axis.scale),
    });
  });
  const breaks = mapping.breaks.map((entry, index) => {
    let cutMaximum: number | undefined;
    for (const buffer of values) {
      for (let point = 0; point < buffer.length; point += 1) {
        const current = Number(buffer[point]);
        if (Number.isFinite(current) && current >= entry.domain[0] && (cutMaximum === undefined || current > cutMaximum)) {
          cutMaximum = current;
        }
      }
    }
    const gap: readonly [number, number] = invert
      ? [1 - entry.range[1], 1 - entry.range[0]]
      : [entry.range[0], entry.range[1]];
    const automatic = (gap[0] + gap[1]) / 2;
    return Object.freeze({
      id: axis.id + "--break--" + index,
      from: entry.domain[0],
      to: entry.domain[1],
      labelFrom: tickLabel(entry.domain[0], axis.scale),
      labelTo: tickLabel(entry.domain[1], axis.scale),
      gap: Object.freeze(gap),
      markerPosition: entry.spec.position === "auto" ? automatic : entry.spec.position,
      mark: entry.spec.mark,
      edges: orientation === "x" ? Object.freeze(["top", "bottom"] as const) : Object.freeze(["left", "right"] as const),
      ...(cutMaximum === undefined ? {} : { cutMaximum, cutMaximumLabel: tickLabel(cutMaximum, axis.scale) }),
    });
  });
  return Object.freeze({
    id: axis.id,
    scale: axis.scale,
    domain: Object.freeze(domain),
    label: axis.label,
    ticks: Object.freeze(ticks),
    mapping,
    breaks: Object.freeze(breaks),
    showPrimary: axis.showPrimary !== false,
    showOpposite: axis.showOpposite === true,
    minorTicks: axis.minorTicks ?? 0,
    numberFormat: axis.numberFormat ?? "auto",
    decimals: axis.decimals ?? 2,
  });
}

function resolveSeries(series: SeriesSpec, resolver: DatasetResolver, path: string): SceneSeries {
  const dataset = resolver.resolve(series.datasetId);
  if (!dataset) sceneFail("missing_dataset", path + ".datasetId", "dataset " + series.datasetId + " não resolvido");
  const sourceX = dataset.columns[series.xColumn];
  const sourceY = dataset.columns[series.yColumn];
  if (!sourceX) sceneFail("missing_column", path + ".xColumn", "coluna " + series.xColumn + " ausente");
  if (!sourceY) sceneFail("missing_column", path + ".yColumn", "coluna " + series.yColumn + " ausente");
  const sourceZ = series.zColumn ? dataset.columns[series.zColumn] : undefined;
  const sourceXError = series.xErrorColumn ? dataset.columns[series.xErrorColumn] : undefined;
  const sourceYError = series.yErrorColumn ? dataset.columns[series.yErrorColumn] : undefined;
  if (sourceX.length !== sourceY.length) sceneFail("length_mismatch", path, "colunas x/y têm comprimentos diferentes");
  if (series.zColumn && !sourceZ) sceneFail("missing_column", path + ".zColumn", "coluna Z " + series.zColumn + " ausente");
  if (series.xErrorColumn && !sourceXError) sceneFail("missing_column", path + ".xErrorColumn", "coluna de erro de X " + series.xErrorColumn + " ausente");
  if (series.yErrorColumn && !sourceYError) sceneFail("missing_column", path + ".yErrorColumn", "coluna de erro de Y " + series.yErrorColumn + " ausente");
  for (const [name, optional] of [["Z", sourceZ], ["erro de X", sourceXError], ["erro de Y", sourceYError]] as const) if (optional && optional.length !== sourceX.length) sceneFail("length_mismatch", path, "coluna " + name + " tem comprimento diferente de X");
  if (["heatmap", "contour", "image"].includes(series.kind) && !sourceZ) sceneFail("missing_column", path + ".zColumn", "esta família requer uma coluna Z designada");
  if (series.kind === "errorBars" && !sourceXError && !sourceYError) sceneFail("missing_column", path + ".yErrorColumn", "barras de erro requerem uma coluna de erro X ou Y");
  const mapped = mapPlotFamily(series.kind, sourceX, sourceY, sourceZ);
  const x = series.offsetX ? Float64Array.from({ length: mapped.x.length }, (_, index) => Number(mapped.x[index]) + series.offsetX!) : mapped.x;
  const y = series.offsetY ? Float64Array.from({ length: mapped.y.length }, (_, index) => Number(mapped.y[index]) + series.offsetY!) : mapped.y;
  if (x.length !== y.length) sceneFail("length_mismatch", path, "colunas x/y têm comprimentos diferentes");
  return Object.freeze({
    id: series.id,
    datasetId: series.datasetId,
    revision: dataset.revision,
    kind: series.kind,
    color: series.color,
    lineWidth: series.lineWidth,
    visible: series.visible,
    lineStyle: series.lineStyle ?? "solid",
    marker: series.marker ?? (["scatter", "qq"].includes(series.kind) ? "circle" : "none"),
    markerSize: series.markerSize ?? (["scatter", "qq"].includes(series.kind) ? Math.max(1.5, series.lineWidth + 1) : 3),
    x,
    y,
    ...(mapped.z ? { z: mapped.z } : sourceZ ? { z: sourceZ } : {}),
    ...(sourceXError ? { xError: sourceXError } : {}),
    ...(sourceYError ? { yError: sourceYError } : {}),
  });
}

const margins = Object.freeze({ left: 62, right: 18, top: 18, bottom: 44, gapX: 24, gapY: 26 });

function freezeRect(rect: SceneRect): SceneRect {
  return Object.freeze({ x: rect.x, y: rect.y, width: rect.width, height: rect.height });
}

function panelScene(
  panel: PanelSpec,
  resolver: DatasetResolver,
  viewport: FigureViewport,
  bounds: SceneRect,
  figureId: string,
  path: string,
  inset: boolean,
  issues: ScenePreflightIssue[],
): ScenePanel {
  const plot = freezeRect({
    x: bounds.x + margins.left,
    y: bounds.y + margins.top,
    width: Math.max(1, bounds.width - margins.left - margins.right),
    height: Math.max(1, bounds.height - margins.top - margins.bottom),
  });
  const series = panel.series.flatMap((entry, index) => {
    try { return [resolveSeries(entry, resolver, path + ".series[" + index + "]")]; }
    catch (error) {
      if (!(error instanceof SceneBuildError) || !["missing_dataset", "missing_column", "length_mismatch"].includes(error.code)) throw error;
      issues.push(Object.freeze({ code: "series_unavailable", severity: "warning", seriesId: entry.id, message: `Série ${entry.id}: ${error.message}. Escolha as colunas necessárias para esta família.` }));
      return [];
    }
  });
  const firstKind = series[0]?.kind;
  const xSpec = ["box", "violin"].includes(firstKind ?? "") ? { ...panel.xAxis, label: "Distribuição" }
    : firstKind === "histogram" ? { ...panel.xAxis, label: "Valores" }
      : firstKind === "qq" ? { ...panel.xAxis, label: "Quantil normal teórico" } : panel.xAxis;
  const ySpec = firstKind === "histogram" ? { ...panel.yAxis, label: "Contagem" }
    : firstKind === "qq" ? { ...panel.yAxis, label: "Quantil amostral" }
      : firstKind === "residual" ? { ...panel.yAxis, label: "Resíduo" } : panel.yAxis;
  const xAxis = buildAxis(xSpec, viewport, path + ".xAxis", false, "x", series.filter((item) => item.visible).map((item) => item.x));
  const yAxis = buildAxis(ySpec, viewport, path + ".yAxis", true, "y", series.filter((item) => item.visible).map((item) => item.y));
  return Object.freeze({
    id: panel.id,
    bounds: freezeRect(bounds),
    plot,
    clipId: figureId + "--clip--" + panel.id,
    xAxis,
    yAxis,
    series: Object.freeze(series),
    inset,
  });
}

function fnv1a64(text: string): string {
  let hash = 0xcbf29ce484222325n;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= BigInt(text.charCodeAt(index));
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, "0");
}

/**
 * Builds an immutable layout/tick model and borrows dataset buffers by reference.
 * It does not mutate the FigureSpec, resolver, or data arrays.
 */
export function buildScene(specInput: FigureSpec, resolver: DatasetResolver, viewport: FigureViewport): SceneModel {
  const spec = validateFigureSpec(specInput);
  if (!Number.isFinite(viewport.width) || !Number.isFinite(viewport.height) || viewport.width <= 0 || viewport.height <= 0) {
    sceneFail("invalid_viewport", "$.viewport", "largura e altura devem ser finitas e positivas");
  }
  const devicePixelRatio = viewport.devicePixelRatio ?? 1;
  if (!Number.isFinite(devicePixelRatio) || devicePixelRatio <= 0) {
    sceneFail("invalid_viewport", "$.viewport.devicePixelRatio", "deve ser finito e positivo");
  }
  const normalizedViewport = Object.freeze({ width: viewport.width, height: viewport.height, devicePixelRatio });
  const preflight: ScenePreflightIssue[] = [];
  const panelCount = spec.panels.length;
  const columns = Math.ceil(Math.sqrt(panelCount));
  const rows = Math.ceil(panelCount / columns);
  const cellWidth = viewport.width / columns;
  const cellHeight = viewport.height / rows;
  const panels = spec.panels.map((panel, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const bounds = freezeRect({
      x: col * cellWidth + margins.gapX / 2,
      y: row * cellHeight + margins.gapY / 2,
      width: Math.max(1, cellWidth - margins.gapX),
      height: Math.max(1, cellHeight - margins.gapY),
    });
    return panelScene(panel, resolver, viewport, bounds, spec.figureId, "$.panels[" + index + "]", false, preflight);
  });
  const insets = spec.insets.map((inset, index) => {
    const parent = panels[0]!;
    const bounds = freezeRect({
      x: parent.plot.x + inset.bounds.x * parent.plot.width,
      y: parent.plot.y + inset.bounds.y * parent.plot.height,
      width: inset.bounds.width * parent.plot.width,
      height: inset.bounds.height * parent.plot.height,
    });
    return panelScene(inset.panel, resolver, viewport, bounds, spec.figureId, "$.insets[" + index + "].panel", true, preflight);
  });
  const objects = spec.objects.map((object) => Object.freeze({
    id: object.id,
    svgId: spec.figureId + "--object--" + object.id,
    spec: Object.freeze({ ...object }) as FigureObjectSpec,
  }));
  const revisionPairs = new Map<string, string | number>();
  for (const panel of [...panels, ...insets]) {
    for (const series of panel.series) revisionPairs.set(series.datasetId, series.revision);
  }
  const axisDomains = viewport.axisDomains ?? {};
  const inspectAxis = (axis: AxisSpec): void => {
    for (const entry of axis.breaks ?? []) {
      if (spec.preset === "journal" && entry.mark === "none") {
        preflight.push(Object.freeze({
          code: "break_mark_required",
          severity: "error",
          axisId: axis.id,
          from: entry.from,
          to: entry.to,
          message: "A quebra de eixo de artigo precisa exibir sua marca.",
        }));
      }
    }
  };
  for (const panel of spec.panels) {
    inspectAxis(panel.xAxis);
    inspectAxis(panel.yAxis);
  }
  for (const inset of spec.insets) {
    inspectAxis(inset.panel.xAxis);
    inspectAxis(inset.panel.yAxis);
  }
  for (const panel of [...panels, ...insets]) for (const series of panel.series) {
    let hasPoint = false;
    for (let i = 0; i < Math.min(series.x.length, series.y.length); i++) {
      if (Number.isFinite(Number(series.x[i])) && Number.isFinite(Number(series.y[i])) && (!series.z || Number.isFinite(Number(series.z[i])))) { hasPoint = true; break; }
    }
    if (!hasPoint) preflight.push(Object.freeze({ code: "empty_series", severity: "warning", seriesId: series.id, message: "A série não contém pontos finitos para desenhar nesta família." }));
  }
  const keyInput = [
    serializeFigureSpec(spec),
    JSON.stringify(normalizedViewport),
    JSON.stringify(Object.keys(axisDomains).sort().map((id) => [id, axisDomains[id]])),
    JSON.stringify(Object.keys(viewport.showBreaks ?? {}).sort().map((id) => [id, viewport.showBreaks?.[id]])),
    JSON.stringify([...revisionPairs.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)),
  ].join("\n");
  return Object.freeze({
    figureId: spec.figureId,
    sceneKey: fnv1a64(keyInput),
    viewport: normalizedViewport,
    panels: Object.freeze([...panels, ...insets]),
    objects: Object.freeze(objects),
    preflight: Object.freeze(preflight),
  });
}
