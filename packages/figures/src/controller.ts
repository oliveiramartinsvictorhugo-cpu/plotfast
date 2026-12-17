import { serializeFigureSpec, validateFigureSpec } from "./figure-spec.js";
import type { AxisBreakSpec, FigureObjectSpec, FigureSpec } from "./figure-spec.js";

export type FigureToolId =
  | "pointer" | "hand" | "data-cursor" | "measure" | "text" | "arrow"
  | "line" | "rectangle" | "bars" | "axis-break" | "inset" | "peak-label" | "select-points";

export type FigureIntent =
  | { type: "ObjectSelected"; objectId: string | null }
  | { type: "FigureCommandCommitted"; command: SetFigureSpecCommand }
  | { type: "FigureHistoryRestored"; direction: "undo" | "redo" };

export type SetFigureSpecCommand = Readonly<{
  kind: "SetFigureSpec";
  id: string;
  from: string | null;
  to: string;
}>;

export interface FigureCommandPort {
  commit(command: SetFigureSpecCommand): Promise<void>;
  undo(): Promise<boolean>;
  redo(): Promise<boolean>;
  load(figureId: string): Promise<string | null>;
}

export type FigureControllerSnapshot = Readonly<{
  spec: FigureSpec;
  selectedObjectId: string | null;
  lastIntent: FigureIntent | null;
}>;

/** Emits selection intents and persists FigureSpec edits only through reversible host commands. */
export class FigureController {
  readonly loadWarning: string | null;
  private spec: FigureSpec;
  private persistedJson: string | null;
  private selectedObjectId: string | null = null;
  private lastIntent: FigureIntent | null = null;
  private readonly listeners = new Set<(snapshot: FigureControllerSnapshot) => void>();
  private nextObjectId = 1;
  private readonly initialFigure: FigureSpec;

  constructor(initialSpec: FigureSpec, private readonly port: FigureCommandPort, persistedJson: string | null = null) {
    this.spec = validateFigureSpec(initialSpec);
    this.initialFigure = validateFigureSpec(initialSpec);
    this.persistedJson = persistedJson;
    let warning: string | null = null;
    if (persistedJson !== null) {
      try { this.spec = validateFigureSpec(JSON.parse(persistedJson) as unknown); }
      catch (cause) { warning = `A figura salva está inválida. Uma figura temporária foi aberta: ${cause instanceof Error ? cause.message : String(cause)}`; }
    }
    this.loadWarning = warning;
  }

  snapshot(): FigureControllerSnapshot {
    return Object.freeze({
      spec: validateFigureSpec(this.spec),
      selectedObjectId: this.selectedObjectId,
      lastIntent: this.lastIntent,
    });
  }

  subscribe(listener: (snapshot: FigureControllerSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot());
    return () => this.listeners.delete(listener);
  }

  selectObject(objectId: string | null): void {
    if (objectId !== null && !this.spec.objects.some((object) => object.id === objectId)) return;
    this.selectedObjectId = objectId;
    this.publish({ type: "ObjectSelected", objectId });
  }

  async setAxisBreak(axisId: string, axisBreak: AxisBreakSpec | null): Promise<void> {
    const draft = this.copySpec();
    const axis = [...draft.panels, ...draft.insets.map((inset) => inset.panel)]
      .flatMap((panel) => [panel.xAxis, panel.yAxis])
      .find((item) => item.id === axisId);
    if (!axis) throw new Error("Eixo inexistente na FigureSpec: " + axisId);
    if (axisBreak === null) delete axis.breaks;
    else axis.breaks = [axisBreak];
    await this.commit(draft);
  }

  async addObject(object: FigureObjectSpec): Promise<void> {
    const draft = this.copySpec();
    if (draft.objects.some((item) => item.id === object.id)) throw new Error("ID de objeto já existe: " + object.id);
    draft.objects.push(object);
    await this.commit(draft);
    this.selectObject(object.id);
  }

  async updateObject(objectId: string, changes: Readonly<Record<string, string | number | boolean>>): Promise<void> {
    const draft = this.copySpec();
    const object = draft.objects.find((entry) => entry.id === objectId);
    if (!object) throw new Error("Objeto inexistente na FigureSpec: " + objectId);
    Object.assign(object, changes);
    await this.commit(draft);
  }

  async setObjectVisible(objectId: string, visible: boolean): Promise<void> {
    await this.updateObject(objectId, { visible });
  }

  async setSeriesKind(seriesId: string, kind: FigureSpec["panels"][number]["series"][number]["kind"]): Promise<void> {
    const draft = this.copySpec();
    const panel = draft.panels.find((entry) => entry.series.some((series) => series.id === seriesId));
    if (!panel) throw new Error("Série inexistente na FigureSpec: " + seriesId);
    for (const series of panel.series) series.kind = kind;
    await this.commit(draft);
  }

  async updateAxis(axisId: string, changes: Partial<import("./figure-spec.js").AxisSpec>): Promise<void> {
    const draft = this.copySpec();
    const axis = [...draft.panels, ...draft.insets.map((inset) => inset.panel)].flatMap((panel) => [panel.xAxis, panel.yAxis]).find((entry) => entry.id === axisId);
    if (!axis) throw new Error("Eixo inexistente na FigureSpec: " + axisId);
    Object.assign(axis, changes);
    await this.commit(draft);
  }

  async updateSeries(seriesId: string, changes: Partial<import("./figure-spec.js").SeriesSpec>): Promise<void> {
    const draft = this.copySpec();
    const series = [...draft.panels, ...draft.insets.map((inset) => inset.panel)].flatMap((panel) => panel.series).find((entry) => entry.id === seriesId);
    if (!series) throw new Error("Série inexistente na FigureSpec: " + seriesId);
    Object.assign(series, changes);
    await this.commit(draft);
  }

  async addFitSeries(datasetId: string, curveDatasetId: string, residualDatasetId: string, analysisText: string, analysisRecord: string, domain: [number, number], fittedDomain: [number, number], residualDomain: [number, number]): Promise<void> {
    const draft = this.copySpec();
    const sourcePanel = draft.panels.find((panel) => panel.series.some((series) => series.datasetId === datasetId));
    const source = sourcePanel?.series.find((series) => series.datasetId === datasetId);
    if (!source || !sourcePanel) throw new Error("Série do dataset não encontrada na figura.");
    const suffix = `fit-${this.nextObjectId++}`;
    sourcePanel.series.push({ ...source, id: `${suffix}-curve`, datasetId: curveDatasetId, kind: "line", color: "#cc79a7", lineWidth: 1.8, visible: true });
    draft.panels.push({
      id: `${suffix}-residual-panel`,
      xAxis: { ...sourcePanel.xAxis, id: `${suffix}-x`, domain, autoDomain: true },
      yAxis: { id: `${suffix}-y`, scale: "linear", domain: residualDomain, autoDomain: true, label: "Resíduo (Y)" },
      series: [{ ...source, id: `${suffix}-residual`, datasetId: residualDatasetId, kind: "scatter", color: "#009e73", lineWidth: 1.25, visible: true }],
    });
    draft.objects.push({ id: `${suffix}-record`, kind: "text", x: 0.04, y: 0.96, text: analysisText, fontSize: 8 });
    draft.objects.push({ id: `${suffix}-metadata`, kind: "text", x: 0, y: 0, text: analysisRecord, fontSize: 1, visible: false });
    sourcePanel.yAxis.domain = [Math.min(sourcePanel.yAxis.domain[0], fittedDomain[0]), Math.max(sourcePanel.yAxis.domain[1], fittedDomain[1])];
    sourcePanel.yAxis.autoDomain = true;
    await this.commit(draft);
  }

  async addText(text = "Texto"): Promise<string> {
    let id: string;
    do { id = "annotation-" + this.nextObjectId++; }
    while (this.spec.objects.some((item) => item.id === id));
    await this.addObject({ id, kind: "text", x: 0.5, y: 0.18, text, fontSize: 12 });
    return id;
  }

  async removeSelected(): Promise<void> {
    if (this.selectedObjectId === null) return;
    const draft = this.copySpec();
    draft.objects = draft.objects.filter((item) => item.id !== this.selectedObjectId);
    await this.commit(draft);
    this.selectObject(null);
  }

  async undo(): Promise<boolean> {
    const applied = await this.port.undo();
    if (applied) await this.restoreHistory("undo");
    return applied;
  }

  async redo(): Promise<boolean> {
    const applied = await this.port.redo();
    if (applied) await this.restoreHistory("redo");
    return applied;
  }

  private copySpec(): FigureSpec {
    return validateFigureSpec(JSON.parse(serializeFigureSpec(this.spec)) as unknown);
  }

  private async commit(nextSpec: FigureSpec): Promise<void> {
    const to = serializeFigureSpec(nextSpec);
    if (to === serializeFigureSpec(this.spec)) return;
    const command: SetFigureSpecCommand = Object.freeze({
      kind: "SetFigureSpec", id: this.spec.figureId, from: this.persistedJson, to,
    });
    await this.port.commit(command);
    this.persistedJson = to;
    this.spec = validateFigureSpec(nextSpec);
    this.publish({ type: "FigureCommandCommitted", command });
  }

  private async restoreHistory(direction: "undo" | "redo"): Promise<void> {
    const stored = await this.port.load(this.spec.figureId);
    this.persistedJson = stored;
    if (stored === null) {
      this.spec = validateFigureSpec(this.initialSpec());
      this.selectedObjectId = null;
    } else {
      this.spec = validateFigureSpec(JSON.parse(stored) as unknown);
      if (!this.spec.objects.some((object) => object.id === this.selectedObjectId)) this.selectedObjectId = null;
    }
    this.publish({ type: "FigureHistoryRestored", direction });
  }

  private initialSpec(): FigureSpec {
    return validateFigureSpec(this.initialFigure);
  }

  private publish(intent: FigureIntent): void {
    this.lastIntent = intent;
    const snapshot = this.snapshot();
    for (const listener of this.listeners) listener(snapshot);
  }
}

export type FigureTool = Readonly<{ id: FigureToolId; label: string; shortcut: string; group: "view" | "annotate" | "figure" | "data" }>;

/** Initial IDs mirror the accepted section 26 tool list; later-phase tools can stay disabled in the desktop. */
export const INITIAL_FIGURE_TOOLS: readonly FigureTool[] = Object.freeze([
  { id: "pointer", label: "Ponteiro", shortcut: "V", group: "view" },
  { id: "hand", label: "Mão", shortcut: "H", group: "view" },
  { id: "data-cursor", label: "Cursor de dados", shortcut: "D", group: "view" },
  { id: "measure", label: "Medir", shortcut: "M", group: "view" },
  { id: "text", label: "Texto", shortcut: "T", group: "annotate" },
  { id: "arrow", label: "Seta", shortcut: "A", group: "annotate" },
  { id: "line", label: "Linha", shortcut: "L", group: "annotate" },
  { id: "rectangle", label: "Retângulo", shortcut: "R", group: "annotate" },
  { id: "bars", label: "Barras", shortcut: "B", group: "annotate" },
  { id: "axis-break", label: "Quebra de eixo", shortcut: "K", group: "figure" },
  { id: "inset", label: "Inset", shortcut: "I", group: "figure" },
  { id: "peak-label", label: "Rótulo de pico", shortcut: "P", group: "data" },
  { id: "select-points", label: "Selecionar pontos", shortcut: "S", group: "data" },
]);
