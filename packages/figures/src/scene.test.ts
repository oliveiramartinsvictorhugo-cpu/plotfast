import { describe, expect, it } from "vitest";
import { buildScene, SceneBuildError, type DatasetResolver, type FigureSpec, type NumericBuffer, type ResolvedDataset } from "./index.js";

const spec: FigureSpec = {
  schemaVersion: 1,
  figureId: "fig-scene",
  preset: "custom",
  page: { width: 160, height: 100, unit: "mm" },
  typography: { family: "Arimo", fontSize: 9 },
  panels: [{
    id: "panel-a",
    xAxis: { id: "x", scale: "linear", domain: [-1, 1], label: "x" },
    yAxis: { id: "y", scale: "linear", domain: [-1, 1], label: "y" },
    series: [{
      id: "s", datasetId: "d", xColumn: "xData", yColumn: "yData",
      kind: "line", color: "#123456", lineWidth: 1, visible: true,
    }],
  }],
  insets: [{
    id: "inset-a",
    bounds: { x: 0.6, y: 0.1, width: 0.3, height: 0.3 },
    panel: {
      id: "panel-inset",
      xAxis: { id: "ix", scale: "linear", domain: [0, 2], label: "" },
      yAxis: { id: "iy", scale: "linear", domain: [0, 2], label: "" },
      series: [],
    },
  }],
  objects: [{ id: "text-a", kind: "text", x: 0.2, y: 0.3, text: "χ (Å)", fontSize: 8 }],
};

function resolverFor(
  x: NumericBuffer = new Float64Array([-1, 0, 1]),
  y: NumericBuffer = new Float32Array([2, Number.NaN, 4]),
  revision: string | number = 1,
): DatasetResolver {
  const dataset: ResolvedDataset = { revision, columns: { xData: x, yData: y } };
  return { resolve: (id) => id === "d" ? dataset : undefined };
}

describe("buildScene", () => {
  it("creates stable geometry, clip and object IDs, and borrows resolved buffers", () => {
    const x = new Float64Array([-1, 0, 1]);
    const y = new Float32Array([2, Number.NaN, 4]);
    const resolver = resolverFor(x, y);
    const scene = buildScene(spec, resolver, { width: 800, height: 600 });

    expect(scene.figureId).toBe("fig-scene");
    expect(scene.panels).toHaveLength(2);
    expect(scene.panels[0]?.clipId).toBe("fig-scene--clip--panel-a");
    expect(scene.objects[0]?.svgId).toBe("fig-scene--object--text-a");
    expect(scene.panels[0]?.series[0]?.x).toBe(x);
    expect(scene.panels[0]?.series[0]?.y).toBe(y);
    expect(scene.panels[0]?.xAxis.ticks.every((tick) => Number.isFinite(tick.position))).toBe(true);
    expect(Object.isFrozen(scene)).toBe(true);
    expect(Object.isFrozen(scene.panels[0])).toBe(true);
    expect(Object.isFrozen(scene.panels[0]?.series[0])).toBe(true);
    expect(x).toEqual(new Float64Array([-1, 0, 1]));
  });

  it("uses axis domains and dataset revisions in the deterministic scene key", () => {
    const first = buildScene(spec, resolverFor(undefined, undefined, "r1"), { width: 800, height: 600 });
    const same = buildScene(spec, resolverFor(undefined, undefined, "r1"), { width: 800, height: 600 });
    const changedRevision = buildScene(spec, resolverFor(undefined, undefined, "r2"), { width: 800, height: 600 });
    const changedView = buildScene(spec, resolverFor(undefined, undefined, "r1"), {
      width: 800, height: 600, axisDomains: { x: [-0.5, 0.5] },
    });
    const changedSize = buildScene(spec, resolverFor(undefined, undefined, "r1"), { width: 801, height: 600 });
    expect(first.sceneKey).toBe(same.sceneKey);
    expect(first.sceneKey).not.toBe(changedRevision.sceneKey);
    expect(first.sceneKey).not.toBe(changedView.sceneKey);
    expect(first.sceneKey).not.toBe(changedSize.sceneKey);
    expect(changedView.panels[0]?.xAxis.domain).toEqual([-0.5, 0.5]);
    expect(spec.panels[0]?.xAxis.domain).toEqual([-1, 1]);
  });

  it("supports empty typed columns and finite ticks over extreme domains", () => {
    const emptySpec = structuredClone(spec);
    emptySpec.insets = [];
    emptySpec.panels[0]!.xAxis.domain = [-1e308, 1e308];
    const scene = buildScene(emptySpec, resolverFor(new Float64Array(), new Float32Array()), { width: 400, height: 300 });
    expect(scene.panels[0]?.series[0]?.x.length).toBe(0);
    expect(scene.panels[0]?.xAxis.ticks.length).toBeGreaterThan(0);
    expect(scene.panels[0]?.xAxis.ticks.every((tick) => Number.isFinite(tick.position))).toBe(true);
  });

  it("rejects missing data, missing columns, and mismatched column lengths", () => {
    expect(() => buildScene(spec, { resolve: () => undefined }, { width: 400, height: 300 }))
      .toThrowError(expect.objectContaining({ code: "missing_dataset" }));
    const noY: DatasetResolver = { resolve: () => ({ revision: 1, columns: { xData: new Float32Array(1) } }) };
    expect(() => buildScene(spec, noY, { width: 400, height: 300 }))
      .toThrowError(expect.objectContaining({ code: "missing_column" }));
    expect(() => buildScene(spec, resolverFor(new Float32Array(1), new Float32Array(2)), { width: 400, height: 300 }))
      .toThrowError(expect.objectContaining({ code: "length_mismatch" }));
  });

  it("validates viewport dimensions and transient domains with typed errors", () => {
    expect(() => buildScene(spec, resolverFor(), { width: 0, height: 100 }))
      .toThrowError(expect.objectContaining({ code: "invalid_viewport" }));
    expect(() => buildScene(spec, resolverFor(), { width: 100, height: 100, axisDomains: { x: [2, 1] } }))
      .toThrowError(SceneBuildError);
    expect(() => buildScene(spec, resolverFor(), { width: 100, height: 100, axisDomains: { x: [2, 1] } }))
      .toThrowError(expect.objectContaining({ code: "invalid_domain" }));
  });
});
