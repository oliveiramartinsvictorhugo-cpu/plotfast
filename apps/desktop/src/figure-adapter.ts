import { applyDatasetCellEditsToChunk, decodeDatasetChunk, type MeasurementNode, type PlotFastHost, type PngExportHost, type SetFigureSpecCommand, type ProjectHandle, type HistoryState } from "@plotfast/core";
import {
  FigureController,
  buildScene,
  loadArimoFontSet,
  renderSceneCanvas,
  renderSceneSvg,
  serializeFigureSpec,
  type ArimoFontSet,
  type AxisBreakSpec,
  type FigureSpec,
  type FigureViewport,
  type SceneModel,
} from "@plotfast/figures";

const DEMO_DATASET_ID = "synthetic-drx";
const x = Float64Array.from({ length: 701 }, (_, index) => 10 + index * 0.1);
const peak = (value: number, center: number, amplitude: number, sigma: number): number =>
  amplitude * Math.exp(-((value - center) ** 2) / (2 * sigma ** 2));
const y = Float64Array.from(x, (value) => {
  const smallPeaks = [
    [20.1, 740], [24.7, 920], [29.2, 1120], [33.8, 1480], [39.6, 1280],
    [44.3, 860], [50.8, 1540], [57.2, 1010], [63.1, 1320], [70.4, 680],
  ] as const;
  return 35 + smallPeaks.reduce((sum, [center, height]) => sum + peak(value, center, height, 0.24), 0)
    + peak(value, 36.5, 18_475, 0.17);
});

export const SYNTHETIC_DRX_FIGURE: FigureSpec = {
  schemaVersion: 1,
  figureId: "synthetic-drx-figure",
  preset: "custom",
  page: { width: 180, height: 120, unit: "mm" },
  typography: { family: "Arimo", fontSize: 9 },
  panels: [{
    id: "drx-panel",
    xAxis: { id: "two-theta", scale: "linear", domain: [10, 80], label: "2θ (°)" },
    yAxis: {
      id: "counts", scale: "linear", domain: [0, 19_500], label: "Intensidade (contagens)",
      breaks: [{ from: 2_400, to: 17_000, gap: 0.035, mark: "zigzag", position: 0.72 }],
    },
    series: [{
      id: "drx-pattern", datasetId: DEMO_DATASET_ID, xColumn: "twoTheta", yColumn: "counts",
      kind: "line", color: "#244d73", lineWidth: 1.35, visible: true,
    }],
  }],
  insets: [],
  objects: [{
    id: "synthetic-note", kind: "text", x: 0.67, y: 0.18,
    text: "Padrão DRX sintético", fontSize: 12,
  }],
};

type Resolver = { resolve(datasetId: string): { revision: string | number; columns: Record<string, Float64Array> } | undefined };

function emptyResolver(): Resolver { return { resolve: (datasetId) => datasetId === DEMO_DATASET_ID ? { revision: "demo-v1", columns: { twoTheta: x, counts: y } } : undefined }; }

function figureIdFor(datasetId: string): string { return `figure-${datasetId.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 80)}`; }

function extent(values: ArrayLike<number>): [number, number] {
  let min = Infinity, max = -Infinity;
  for (let index = 0; index < values.length; index++) { const value = values[index]!; if (Number.isFinite(value)) { min = Math.min(min, value); max = Math.max(max, value); } }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) { const delta = Math.max(Math.abs(min) * 0.05, 1); return [min - delta, max + delta]; }
  const padding = (max - min) * 0.025;
  return [min - padding, max + padding];
}

async function resolveProjectData(host: PlotFastHost, handle: ProjectHandle): Promise<{ resolver: Resolver; spec: FigureSpec }> {
  const tree = await host.projectTree(handle);
  const measurements: MeasurementNode[] = [...tree.samples.flatMap((sample) => sample.measurements), ...tree.looseMeasurements];
  const datasets = measurements.filter((item) => item.datasetId && item.columns?.some((column) => column.dataType === "numeric"));
  const resolved = new Map<string, { revision: string | number; columns: Record<string, Float64Array> }>();
  const panels: FigureSpec["panels"] = [];
  let seriesNumber = 0;
  for (const [datasetIndex, measurement] of datasets.entries()) {
    const datasetId = measurement.datasetId!;
    const columns = measurement.columns!;
    const numbers = columns.map((column, index) => ({ column, index })).filter(({ column }) => column.dataType === "numeric");
    if (numbers.length < 2) continue;
    const counts = await host.datasetChunkRowCounts(handle, datasetId);
    const edits = await host.datasetCellEdits(handle, datasetId);
    const values = new Map(columns.map((column) => [column.id, [] as number[]]));
    for (const [chunkIndex, _count] of counts.entries()) {
      const raw = await host.readChunk(handle, datasetId, chunkIndex);
      const buffer = applyDatasetCellEditsToChunk(raw, columns, edits, chunkIndex);
      const decoded = decodeDatasetChunk(buffer, columns);
      for (const { column, index } of numbers) {
        const target = values.get(column.id)!;
        for (let row = 0; row < decoded.rowCount; row++) {
          const cell = decoded.columns[index]?.[row] ?? null;
          target.push(cell === null || cell.trim() === "" || !Number.isFinite(Number(cell)) ? Number.NaN : Number(cell));
        }
      }
      for (let row = 0; row < decoded.rowCount; row++) {
        const excluded = edits.some((edit) => edit.chunkIndex === chunkIndex && edit.rowIndex === row && edit.columnId === "__included__" && edit.to === "false");
        if (excluded) for (const { column } of numbers) values.get(column.id)![values.get(column.id)!.length - decoded.rowCount + row] = Number.NaN;
      }
    }
    const resolvedColumns = Object.fromEntries(numbers.map(({ column }) => [column.id, Float64Array.from(values.get(column.id)!)]));
    resolved.set(datasetId, { revision: measurement.datasetRevision ?? 0, columns: resolvedColumns });
    const xColumn = numbers.find(({ column }) => column.role === "x")?.column ?? numbers[0]!.column;
    const yColumns = numbers.filter(({ column }) => column.role === "y").map(({ column }) => column);
    const xErrorColumn = numbers.find(({ column }) => column.role === "xError")?.column;
    const yErrorColumn = numbers.find(({ column }) => column.role === "yError")?.column;
    const zColumn = numbers.find(({ column }) => column.role === "z")?.column;
    const ys = yColumns.length ? yColumns : numbers.filter(({ column }) => column.id !== xColumn.id).slice(0, 1).map(({ column }) => column);
    const xValues = resolvedColumns[xColumn.id]!;
    const series = ys.map((yColumn) => {
      const item = { id: `series-${++seriesNumber}`, datasetId, xColumn: xColumn.id, yColumn: yColumn.id, kind: "line" as const,
        ...(xErrorColumn ? { xErrorColumn: xErrorColumn.id } : {}), ...(yErrorColumn ? { yErrorColumn: yErrorColumn.id } : {}), ...(zColumn ? { zColumn: zColumn.id } : {}),
        color: ["#244d73", "#d55e00", "#009e73", "#cc79a7", "#0072b2"][seriesNumber % 5]!, lineWidth: 1.5, visible: true };
      return item;
    });
    if (series.length === 0) continue;
    const yDomains = ys.map((column) => extent(resolvedColumns[column.id]!));
    const yDomain: [number, number] = [Math.min(...yDomains.map((domain) => domain[0])), Math.max(...yDomains.map((domain) => domain[1]))];
    panels.push({ id: `panel-${datasetIndex}`, xAxis: { id: `x-${datasetIndex}`, scale: "linear", domain: extent(xValues), autoDomain: true, label: `${xColumn.nameLong || xColumn.nameShort}${xColumn.unit ? ` (${xColumn.unit})` : ""}` },
      yAxis: { id: `y-${datasetIndex}`, scale: "linear", domain: yDomain, autoDomain: true, label: ys.map((column) => `${column.nameLong || column.nameShort}${column.unit ? ` (${column.unit})` : ""}`).join(", ") }, series });
  }
  if (panels.length === 0) return { resolver: emptyResolver(), spec: SYNTHETIC_DRX_FIGURE };
  const figureId = figureIdFor(panels[0]!.series[0]!.datasetId);
  return { resolver: { resolve: (id) => resolved.get(id) }, spec: { schemaVersion: 1, figureId, preset: "custom", page: { width: 180, height: 120, unit: "mm" }, typography: { family: "Arimo", fontSize: 9 }, panels, insets: [], objects: [] } };
}

export class DesktopFigureAdapter {
  readonly controller: FigureController;
  private readonly fonts: ArimoFontSet;
  private objectCounter = 0;

  private constructor(
    private readonly host: PlotFastHost & PngExportHost,
    private readonly handle: ProjectHandle,
    fonts: ArimoFontSet,
    persistedJson: string | null,
    private readonly resolver: Resolver,
    initialSpec: FigureSpec,
  ) {
    this.fonts = fonts;
    this.controller = new FigureController(initialSpec, {
      commit: async (command: SetFigureSpecCommand) => {
        await host.applyCommand(handle, command);
      },
      undo: async () => (await host.undo(handle)).applied,
      redo: async () => (await host.redo(handle)).applied,
      load: (figureId) => host.figureSpec(handle, figureId),
    }, persistedJson);
  }

  static async open(host: PlotFastHost & PngExportHost, handle: ProjectHandle): Promise<DesktopFigureAdapter> {
    const [fonts, data] = await Promise.all([
      loadArimoFontSet(),
      resolveProjectData(host, handle),
    ]);
    const stored = await host.figureSpec(handle, data.spec.figureId);
    return new DesktopFigureAdapter(host, handle, fonts, stored, data.resolver, data.spec);
  }

  buildScene(viewport: FigureViewport, showBreaks = true): SceneModel {
    const spec = this.controller.snapshot().spec;
    return buildScene(spec, this.resolver, showBreaks ? viewport : { ...viewport, showBreaks: Object.fromEntries(spec.panels.flatMap((panel) => [panel.xAxis, panel.yAxis]).map((axis) => [axis.id, false])) });
  }

  renderOverlay(scene: SceneModel): string {
    return renderSceneSvg(scene, { includeSeries: false, fonts: this.fonts });
  }

  renderExportSvg(scene: SceneModel): string {
    return renderSceneSvg(scene, { fonts: this.fonts });
  }

  draw(canvas: HTMLCanvasElement, scene: SceneModel): void {
    renderSceneCanvas(canvas, scene);
  }

  async exportPng(scene: SceneModel): Promise<Uint8Array> {
    return this.host.exportPng({
      svg: this.renderExportSvg(scene),
      width: Math.round(scene.viewport.width),
      height: Math.round(scene.viewport.height),
    });
  }

  historyState(): Promise<HistoryState> {
    return this.host.historyState(this.handle);
  }

  toggleDemoBreak(): Promise<void> {
    const axis = this.controller.snapshot().spec.panels[0]!.yAxis;
    const active = axis.breaks?.length;
    const axisBreak: AxisBreakSpec | null = active
      ? null
      : { from: 2_400, to: 17_000, gap: 0.035, mark: "zigzag", position: 0.72 };
    return this.controller.setAxisBreak(axis.id, axisBreak);
  }

  addArrow(): Promise<void> {
    return this.controller.addObject({
      id: this.nextObjectId("arrow"), kind: "arrow",
      x1: 0.56, y1: 0.3, x2: 0.53, y2: 0.42, color: "#222222", lineWidth: 1.5,
    });
  }

  addLine(): Promise<void> {
    return this.controller.addObject({
      id: this.nextObjectId("line"), kind: "line",
      x1: 0.2, y1: 0.3, x2: 0.38, y2: 0.3, color: "#222222", lineWidth: 1.25,
    });
  }

  addRectangle(): Promise<void> {
    return this.controller.addObject({
      id: this.nextObjectId("rectangle"), kind: "rectangle",
      x: 0.2, y: 0.35, width: 0.16, height: 0.1, stroke: "#222222", fill: "none",
    });
  }

  saveCurrentSpec(): string {
    return serializeFigureSpec(this.controller.snapshot().spec);
  }

  private nextObjectId(kind: string): string {
    const objects = this.controller.snapshot().spec.objects;
    let id: string;
    do { id = "annotation-" + kind + "-" + ++this.objectCounter; }
    while (objects.some((object) => object.id === id));
    return id;
  }
}
