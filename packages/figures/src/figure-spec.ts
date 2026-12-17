/** Current on-disk FigureSpec schema. Bump only with an explicit migration. */
export const FIGURE_SPEC_VERSION = 1 as const;

export type FigurePreset = "journal" | "presentation" | "custom";
export type AxisBreakSpec = {
  from: number;
  to: number;
  gap: number;
  mark: "zigzag" | "hatch" | "none";
  position: "auto" | number;
};

export type AxisSpec = {
  id: string;
  scale: "linear" | "log" | "date";
  domain: [number, number];
  autoDomain?: boolean;
  label: string;
  breaks?: AxisBreakSpec[];
  showPrimary?: boolean;
  showOpposite?: boolean;
  majorTicks?: number;
  minorTicks?: number;
  numberFormat?: "auto" | "fixed" | "scientific";
  decimals?: number;
};

export type SeriesSpec = {
  id: string;
  datasetId: string;
  xColumn: string;
  yColumn: string;
  xErrorColumn?: string;
  yErrorColumn?: string;
  zColumn?: string;
  kind: "line" | "scatter" | "step" | "area" | "bar" | "errorBars" | "histogram" | "histogram2d" | "box" | "violin" | "heatmap" | "contour" | "image" | "qq" | "residual";
  color: string;
  lineWidth: number;
  visible: boolean;
  lineStyle?: "solid" | "dashed" | "dotted";
  marker?: "none" | "circle" | "square" | "triangle";
  markerSize?: number;
  offsetX?: number;
  offsetY?: number;
};

export type PanelSpec = {
  id: string;
  xAxis: AxisSpec;
  yAxis: AxisSpec;
  series: SeriesSpec[];
};

export type InsetsSpec = {
  id: string;
  bounds: { x: number; y: number; width: number; height: number };
  panel: PanelSpec;
};

export type FigureObjectSpec =
  | { id: string; kind: "text"; x: number; y: number; text: string; fontSize: number; visible?: boolean }
  | { id: string; kind: "line" | "arrow"; x1: number; y1: number; x2: number; y2: number; color: string; lineWidth: number; visible?: boolean }
  | { id: string; kind: "rectangle"; x: number; y: number; width: number; height: number; stroke: string; fill: string; visible?: boolean };

export type FigureSpecV1 = {
  schemaVersion: typeof FIGURE_SPEC_VERSION;
  figureId: string;
  preset: FigurePreset;
  page: { width: number; height: number; unit: "mm" | "in" };
  typography: { family: "Arimo"; fontSize: number };
  panels: PanelSpec[];
  insets: InsetsSpec[];
  objects: FigureObjectSpec[];
};

export type FigureSpec = FigureSpecV1;

export class FigureSpecError extends Error {
  constructor(
    message: string,
    readonly code: "invalid_json" | "unsupported_version" | "invalid_spec",
    readonly path?: string,
  ) {
    super(message);
    this.name = "FigureSpecError";
  }
}

type UnknownRecord = Record<string, unknown>;

function fail(path: string, message: string): never {
  throw new FigureSpecError(path + ": " + message, "invalid_spec", path);
}

function record(value: unknown, path: string, keys: readonly string[]): UnknownRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return fail(path, "esperado objeto");
  }
  const result = value as UnknownRecord;
  for (const key of Object.keys(result)) {
    if (!keys.includes(key)) fail(path + "." + key, "propriedade desconhecida");
  }
  return result;
}

function string(value: unknown, path: string, nonEmpty = true): string {
  if (typeof value !== "string" || (nonEmpty && value.trim().length === 0)) {
    return fail(path, nonEmpty ? "esperada string não vazia" : "esperada string");
  }
  return value;
}

function number(value: unknown, path: string, min = -Infinity): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min) {
    return fail(path, "esperado número finito maior ou igual a " + min);
  }
  return value;
}

function boundedInteger(value: unknown, path: string, min: number, max: number): number {
  const parsed = number(value, path, min);
  if (!Number.isInteger(parsed) || parsed > max) fail(path, `esperado inteiro entre ${min} e ${max}`);
  return parsed;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], path: string): T {
  if (typeof value !== "string" || !options.includes(value as T)) return fail(path, "opção inválida");
  return value as T;
}

function bool(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") return fail(path, "esperado boolean");
  return value;
}

function array<T>(value: unknown, path: string, parse: (item: unknown, path: string) => T): T[] {
  if (!Array.isArray(value)) return fail(path, "esperado array");
  return value.map((item, index) => parse(item, path + "[" + index + "]"));
}

function parseBreak(value: unknown, path: string): AxisBreakSpec {
  const item = record(value, path, ["from", "to", "gap", "mark", "position"]);
  const from = number(item.from, path + ".from");
  const to = number(item.to, path + ".to");
  if (to <= from) fail(path, "to deve ser maior que from");
  const mark = item.mark;
  if (mark !== "zigzag" && mark !== "hatch" && mark !== "none") fail(path + ".mark", "marca inválida");
  let position: AxisBreakSpec["position"];
  if (item.position === "auto") position = "auto";
  else {
    position = number(item.position, path + ".position", 0);
    if (position > 1) fail(path + ".position", "posição deve estar entre 0 e 1");
  }
  return { from, to, gap: number(item.gap, path + ".gap", 0), mark, position };
}

function parseAxis(value: unknown, path: string): AxisSpec {
  const item = record(value, path, ["id", "scale", "domain", "autoDomain", "label", "breaks", "showPrimary", "showOpposite", "majorTicks", "minorTicks", "numberFormat", "decimals"]);
  const scale = item.scale;
  if (scale !== "linear" && scale !== "log" && scale !== "date") fail(path + ".scale", "escala inválida");
  if (!Array.isArray(item.domain) || item.domain.length !== 2) fail(path + ".domain", "esperado par [mínimo, máximo]");
  const domain: [number, number] = [
    number(item.domain[0], path + ".domain[0]"),
    number(item.domain[1], path + ".domain[1]"),
  ];
  if (domain[1] <= domain[0]) fail(path + ".domain", "máximo deve ser maior que mínimo");
  if (scale === "log" && domain[0] <= 0) fail(path + ".domain[0]", "domínio logarítmico deve ser positivo");
  const breaks = item.breaks === undefined ? undefined : array(item.breaks, path + ".breaks", parseBreak);
  if (breaks && breaks.length > 3) fail(path + ".breaks", "limite de três quebras por eixo");
  if (breaks && breaks.length > 0 && scale !== "linear") fail(path + ".breaks", "quebras são suportadas apenas em eixos lineares");
  if (breaks) {
    let previousTo = domain[0];
    for (const [index, entry] of breaks.entries()) {
      if (entry.from < domain[0] || entry.to > domain[1]) fail(path + ".breaks[" + index + "]", "quebra fora do domínio");
      if (entry.from < previousTo) fail(path + ".breaks[" + index + "]", "quebras devem ser ordenadas e não sobrepostas");
      previousTo = entry.to;
    }
  }
  return {
    id: string(item.id, path + ".id"), scale, domain,
    ...(item.autoDomain === undefined ? {} : { autoDomain: bool(item.autoDomain, path + ".autoDomain") }),
    label: string(item.label, path + ".label", false),
    ...(breaks ? { breaks } : {}),
    ...(item.showPrimary === undefined ? {} : { showPrimary: bool(item.showPrimary, path + ".showPrimary") }),
    ...(item.showOpposite === undefined ? {} : { showOpposite: bool(item.showOpposite, path + ".showOpposite") }),
    ...(item.majorTicks === undefined ? {} : { majorTicks: boundedInteger(item.majorTicks, path + ".majorTicks", 2, 20) }),
    ...(item.minorTicks === undefined ? {} : { minorTicks: boundedInteger(item.minorTicks, path + ".minorTicks", 0, 10) }),
    ...(item.numberFormat === undefined ? {} : { numberFormat: oneOf(item.numberFormat, ["auto", "fixed", "scientific"] as const, path + ".numberFormat") }),
    ...(item.decimals === undefined ? {} : { decimals: boundedInteger(item.decimals, path + ".decimals", 0, 10) }),
  };
}

function parseSeries(value: unknown, path: string): SeriesSpec {
  const item = record(value, path, ["id", "datasetId", "xColumn", "yColumn", "xErrorColumn", "yErrorColumn", "zColumn", "kind", "color", "lineWidth", "visible", "lineStyle", "marker", "markerSize", "offsetX", "offsetY"]);
  const kind = item.kind;
  const supported = ["line", "scatter", "step", "area", "bar", "errorBars", "histogram", "histogram2d", "box", "violin", "heatmap", "contour", "image", "qq", "residual"];
  if (typeof kind !== "string" || !supported.includes(kind)) fail(path + ".kind", "tipo de série inválido");
  return {
    id: string(item.id, path + ".id"),
    datasetId: string(item.datasetId, path + ".datasetId"),
    xColumn: string(item.xColumn, path + ".xColumn"),
    yColumn: string(item.yColumn, path + ".yColumn"),
    ...(item.xErrorColumn === undefined ? {} : { xErrorColumn: string(item.xErrorColumn, path + ".xErrorColumn") }),
    ...(item.yErrorColumn === undefined ? {} : { yErrorColumn: string(item.yErrorColumn, path + ".yErrorColumn") }),
    ...(item.zColumn === undefined ? {} : { zColumn: string(item.zColumn, path + ".zColumn") }),
    kind: kind as SeriesSpec["kind"],
    color: string(item.color, path + ".color"),
    lineWidth: number(item.lineWidth, path + ".lineWidth", 0),
    visible: bool(item.visible, path + ".visible"),
    ...(item.lineStyle === undefined ? {} : { lineStyle: oneOf(item.lineStyle, ["solid", "dashed", "dotted"] as const, path + ".lineStyle") }),
    ...(item.marker === undefined ? {} : { marker: oneOf(item.marker, ["none", "circle", "square", "triangle"] as const, path + ".marker") }),
    ...(item.markerSize === undefined ? {} : { markerSize: number(item.markerSize, path + ".markerSize", 0) }),
    ...(item.offsetX === undefined ? {} : { offsetX: number(item.offsetX, path + ".offsetX") }),
    ...(item.offsetY === undefined ? {} : { offsetY: number(item.offsetY, path + ".offsetY") }),
  };
}

function parsePanel(value: unknown, path: string): PanelSpec {
  const item = record(value, path, ["id", "xAxis", "yAxis", "series"]);
  return {
    id: string(item.id, path + ".id"),
    xAxis: parseAxis(item.xAxis, path + ".xAxis"),
    yAxis: parseAxis(item.yAxis, path + ".yAxis"),
    series: array(item.series, path + ".series", parseSeries),
  };
}

function parseObject(value: unknown, path: string): FigureObjectSpec {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return fail(path, "esperado objeto gráfico");
  const item = value as UnknownRecord;
  const kind = item.kind;
  if (kind === "text") {
    const o = record(item, path, ["id", "kind", "x", "y", "text", "fontSize", "visible"]);
    return {
      id: string(o.id, path + ".id"), kind,
      x: number(o.x, path + ".x"), y: number(o.y, path + ".y"),
      text: string(o.text, path + ".text", false), fontSize: number(o.fontSize, path + ".fontSize", 0), ...(o.visible === undefined ? {} : { visible: bool(o.visible, path + ".visible") }),
    };
  }
  if (kind === "line" || kind === "arrow") {
    const o = record(item, path, ["id", "kind", "x1", "y1", "x2", "y2", "color", "lineWidth", "visible"]);
    return {
      id: string(o.id, path + ".id"), kind,
      x1: number(o.x1, path + ".x1"), y1: number(o.y1, path + ".y1"),
      x2: number(o.x2, path + ".x2"), y2: number(o.y2, path + ".y2"), ...(o.visible === undefined ? {} : { visible: bool(o.visible, path + ".visible") }),
      color: string(o.color, path + ".color"), lineWidth: number(o.lineWidth, path + ".lineWidth", 0),
    };
  }
  if (kind === "rectangle") {
    const o = record(item, path, ["id", "kind", "x", "y", "width", "height", "stroke", "fill", "visible"]);
    return {
      id: string(o.id, path + ".id"), kind,
      x: number(o.x, path + ".x"), y: number(o.y, path + ".y"),
      width: number(o.width, path + ".width", 0), height: number(o.height, path + ".height", 0), ...(o.visible === undefined ? {} : { visible: bool(o.visible, path + ".visible") }),
      stroke: string(o.stroke, path + ".stroke"), fill: string(o.fill, path + ".fill", false),
    };
  }
  return fail(path + ".kind", "tipo de objeto desconhecido");
}

function parseInset(value: unknown, path: string): InsetsSpec {
  const item = record(value, path, ["id", "bounds", "panel"]);
  const bounds = record(item.bounds, path + ".bounds", ["x", "y", "width", "height"]);
  const parsedBounds = {
    x: number(bounds.x, path + ".bounds.x", 0), y: number(bounds.y, path + ".bounds.y", 0),
    width: number(bounds.width, path + ".bounds.width", 0), height: number(bounds.height, path + ".bounds.height", 0),
  };
  if (parsedBounds.x + parsedBounds.width > 1 || parsedBounds.y + parsedBounds.height > 1) {
    fail(path + ".bounds", "inset deve caber no painel (coordenadas normalizadas)");
  }
  return { id: string(item.id, path + ".id"), bounds: parsedBounds, panel: parsePanel(item.panel, path + ".panel") };
}

/** Validates a parsed value and returns a normalized, detached FigureSpec. */
export function validateFigureSpec(value: unknown): FigureSpecV1 {
  const root = record(value, "$", ["schemaVersion", "figureId", "preset", "page", "typography", "panels", "insets", "objects"]);
  if (root.schemaVersion !== FIGURE_SPEC_VERSION) {
    throw new FigureSpecError("schemaVersion " + String(root.schemaVersion) + " não suportado", "unsupported_version", "$.schemaVersion");
  }
  const preset = root.preset;
  if (preset !== "journal" && preset !== "presentation" && preset !== "custom") fail("$.preset", "preset inválido");
  const page = record(root.page, "$.page", ["width", "height", "unit"]);
  const unit = page.unit;
  if (unit !== "mm" && unit !== "in") fail("$.page.unit", "unidade inválida");
  const typography = record(root.typography, "$.typography", ["family", "fontSize"]);
  if (typography.family !== "Arimo") fail("$.typography.family", "a fonte da FiguraSpec v1 deve ser Arimo");
  const panels = array(root.panels, "$.panels", parsePanel);
  if (panels.length === 0) fail("$.panels", "a figura precisa de pelo menos um painel");
  const insets = array(root.insets, "$.insets", parseInset);
  const objects = array(root.objects, "$.objects", parseObject);
  const spec: FigureSpecV1 = {
    schemaVersion: FIGURE_SPEC_VERSION,
    figureId: string(root.figureId, "$.figureId"),
    preset,
    page: { width: number(page.width, "$.page.width", 0.01), height: number(page.height, "$.page.height", 0.01), unit },
    typography: { family: "Arimo", fontSize: number(typography.fontSize, "$.typography.fontSize", 0.01) },
    panels, insets, objects,
  };
  const ids = new Set<string>([spec.figureId]);
  const addId = (id: string, path: string): void => {
    if (ids.has(id)) fail(path, "ID duplicado: " + id);
    ids.add(id);
  };
  const addPanelIds = (panel: PanelSpec, path: string): void => {
    addId(panel.id, path + ".id");
    addId(panel.xAxis.id, path + ".xAxis.id");
    addId(panel.yAxis.id, path + ".yAxis.id");
    for (const [index, series] of panel.series.entries()) addId(series.id, path + ".series[" + index + "].id");
  };
  for (const [index, panel] of panels.entries()) addPanelIds(panel, "$.panels[" + index + "]");
  for (const [index, inset] of insets.entries()) {
    addId(inset.id, "$.insets[" + index + "].id");
    addPanelIds(inset.panel, "$.insets[" + index + "].panel");
  }
  for (const [index, object] of objects.entries()) addId(object.id, "$.objects[" + index + "].id");
  return spec;
}

export function parseFigureSpec(json: string): FigureSpecV1 {
  let value: unknown;
  try {
    value = JSON.parse(json) as unknown;
  } catch (error) {
    throw new FigureSpecError("JSON inválido: " + (error instanceof Error ? error.message : String(error)), "invalid_json");
  }
  return validateFigureSpec(value);
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value !== null && typeof value === "object") {
    const obj = value as UnknownRecord;
    return "{" + Object.keys(obj).sort().map((key) => JSON.stringify(key) + ":" + canonical(obj[key])).join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
}

/** Validates and emits canonical JSON with stable object-key order. */
export function serializeFigureSpec(value: unknown): string {
  return canonical(validateFigureSpec(value));
}

/** Migrates the version-0 draft shape (same fields, optional insets) to v1. */
export function migrateFigureSpec(value: unknown): FigureSpecV1 {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return fail("$", "esperado objeto de figura");
  const source = value as UnknownRecord;
  if (source.schemaVersion === FIGURE_SPEC_VERSION) return validateFigureSpec(value);
  if (source.schemaVersion === 0) {
    const legacy = { ...source, schemaVersion: FIGURE_SPEC_VERSION, insets: source.insets ?? [] };
    return validateFigureSpec(legacy);
  }
  throw new FigureSpecError("schemaVersion " + String(source.schemaVersion) + " não suportado para migração", "unsupported_version", "$.schemaVersion");
}
