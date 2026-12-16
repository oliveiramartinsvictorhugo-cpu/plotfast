import type { PlotFastHost, PngExportHost, SetFigureSpecCommand, ProjectHandle, HistoryState } from "@plotfast/core";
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

const resolver = {
  resolve(datasetId: string) {
    if (datasetId !== DEMO_DATASET_ID) return undefined;
    return { revision: "demo-v1", columns: { twoTheta: x, counts: y } };
  },
};

export class DesktopFigureAdapter {
  readonly controller: FigureController;
  private readonly fonts: ArimoFontSet;
  private objectCounter = 0;

  private constructor(
    private readonly host: PlotFastHost & PngExportHost,
    private readonly handle: ProjectHandle,
    fonts: ArimoFontSet,
    persistedJson: string | null,
  ) {
    this.fonts = fonts;
    this.controller = new FigureController(SYNTHETIC_DRX_FIGURE, {
      commit: async (command: SetFigureSpecCommand) => {
        await host.applyCommand(handle, command);
      },
      undo: async () => (await host.undo(handle)).applied,
      redo: async () => (await host.redo(handle)).applied,
      load: (figureId) => host.figureSpec(handle, figureId),
    }, persistedJson);
  }

  static async open(host: PlotFastHost & PngExportHost, handle: ProjectHandle): Promise<DesktopFigureAdapter> {
    const [fonts, stored] = await Promise.all([
      loadArimoFontSet(),
      host.figureSpec(handle, SYNTHETIC_DRX_FIGURE.figureId),
    ]);
    return new DesktopFigureAdapter(host, handle, fonts, stored);
  }

  buildScene(viewport: FigureViewport): SceneModel {
    return buildScene(this.controller.snapshot().spec, resolver, viewport);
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
