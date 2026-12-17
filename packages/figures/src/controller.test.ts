import { describe, expect, it } from "vitest";
import { FigureController, INITIAL_FIGURE_TOOLS, type FigureCommandPort, type SetFigureSpecCommand } from "./index.js";
import type { FigureSpec } from "./figure-spec.js";

const fixture: FigureSpec = {
  schemaVersion: 1,
  figureId: "figure-controller-test",
  preset: "custom",
  page: { width: 140, height: 90, unit: "mm" },
  typography: { family: "Arimo", fontSize: 9 },
  panels: [{
    id: "panel",
    xAxis: { id: "x", scale: "linear", domain: [0, 10], label: "x" },
    yAxis: { id: "y", scale: "linear", domain: [0, 20], label: "y" },
    series: [],
  }],
  insets: [],
  objects: [],
};

function memoryPort(): FigureCommandPort {
  let stored: string | null = null;
  const undoStack: SetFigureSpecCommand[] = [];
  const redoStack: SetFigureSpecCommand[] = [];
  return {
    async commit(command) {
      if (stored !== command.from) throw new Error("stale figure command");
      stored = command.to;
      undoStack.push(command);
      redoStack.length = 0;
    },
    async undo() {
      const command = undoStack.pop();
      if (!command) return false;
      stored = command.from;
      redoStack.push(command);
      return true;
    },
    async redo() {
      const command = redoStack.pop();
      if (!command) return false;
      stored = command.to;
      undoStack.push(command);
      return true;
    },
    async load() { return stored; },
  };
}

describe("FigureController", () => {
  it("persists axis and curve appearance with undo and redo", async () => {
    const spec = structuredClone(fixture);
    spec.panels[0]!.series.push({ id: "curve", datasetId: "data", xColumn: "x", yColumn: "y", kind: "line", color: "#2255aa", lineWidth: 1, visible: true });
    const controller = new FigureController(spec, memoryPort());
    await controller.updateAxis("x", { showOpposite: true, majorTicks: 8, numberFormat: "fixed", decimals: 1 });
    await controller.updateSeries("curve", { color: "#1f7a6c", lineStyle: "dashed", marker: "square", markerSize: 4, offsetX: 2, offsetY: -3 });
    expect(controller.snapshot().spec.panels[0]!.series[0]).toMatchObject({ marker: "square", offsetX: 2, offsetY: -3 });
    expect(await controller.undo()).toBe(true);
    expect(controller.snapshot().spec.panels[0]!.series[0]!.marker).toBeUndefined();
    expect(await controller.undo()).toBe(true);
    expect(controller.snapshot().spec.panels[0]!.xAxis.showOpposite).toBeUndefined();
    expect(await controller.redo()).toBe(true);
    expect(controller.snapshot().spec.panels[0]!.xAxis.majorTicks).toBe(8);
  });
  it("commits break edits as reversible commands and keeps selection transient", async () => {
    const port = memoryPort();
    const controller = new FigureController(fixture, port);
    const intents: string[] = [];
    controller.subscribe(({ lastIntent }) => { if (lastIntent) intents.push(lastIntent.type); });
    await controller.setAxisBreak("y", { from: 2, to: 18, gap: 0.02, mark: "zigzag", position: 0.72 });
    expect(controller.snapshot().spec.panels[0]!.yAxis.breaks).toHaveLength(1);
    controller.selectObject(null);
    expect(intents).toEqual(["FigureCommandCommitted", "ObjectSelected"]);
    expect(await controller.undo()).toBe(true);
    expect(controller.snapshot().spec.panels[0]!.yAxis.breaks).toBeUndefined();
    expect(await controller.redo()).toBe(true);
    expect(controller.snapshot().spec.panels[0]!.yAxis.breaks).toHaveLength(1);
  });

  it("persists annotation objects through commands and exposes the initial section 26 tool IDs", async () => {
    const controller = new FigureController(fixture, memoryPort());
    const id = await controller.addText("DRX annotation");
    expect(controller.snapshot().spec.objects).toEqual([
      { id, kind: "text", x: 0.5, y: 0.18, text: "DRX annotation", fontSize: 12 },
    ]);
    await controller.removeSelected();
    expect(controller.snapshot().spec.objects).toHaveLength(0);
    expect(INITIAL_FIGURE_TOOLS.map((tool) => tool.id)).toContain("axis-break");
    expect(INITIAL_FIGURE_TOOLS.map((tool) => tool.id)).toContain("text");
    const activeShortcuts = INITIAL_FIGURE_TOOLS.filter(({ id }) =>
      ["pointer", "text", "arrow", "line", "rectangle", "axis-break"].includes(id));
    expect(new Set(activeShortcuts.map((tool) => tool.shortcut.toLowerCase())).size).toBe(activeShortcuts.length);
  });

  it("updates annotation properties and visibility through reversible figure commands", async () => {
    const controller = new FigureController(fixture, memoryPort());
    const id = await controller.addText("Nota");
    await controller.updateObject(id, { text: "Pico", fontSize: 14 });
    await controller.setObjectVisible(id, false);
    expect(controller.snapshot().spec.objects[0]).toMatchObject({ text: "Pico", fontSize: 14, visible: false });
    expect(await controller.undo()).toBe(true);
    expect(controller.snapshot().spec.objects[0]?.visible).toBeUndefined();
    expect(await controller.redo()).toBe(true);
    expect(controller.snapshot().spec.objects[0]).toMatchObject({ visible: false });
  });

  it("persists series kind changes through the figure history", async () => {
    const spec = { ...fixture, panels: [{ ...fixture.panels[0]!, series: [{ id: "s1", datasetId: "d1", xColumn: "x", yColumn: "y", kind: "line" as const, color: "#000000", lineWidth: 1, visible: true }] }] };
    const controller = new FigureController(spec, memoryPort());
    await controller.setSeriesKind("s1", "scatter");
    expect(controller.snapshot().spec.panels[0]!.series[0]!.kind).toBe("scatter");
    expect(await controller.undo()).toBe(true);
    expect(controller.snapshot().spec.panels[0]!.series[0]!.kind).toBe("line");
  });
});
