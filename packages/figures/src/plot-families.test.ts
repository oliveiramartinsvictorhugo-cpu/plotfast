import { describe, expect, it } from "vitest";
import { buildScene, renderSceneCanvas, renderSceneSvg, SceneBuildError, type FigureSpec } from "./index.js";
import { distributionSummary, mapPlotFamily } from "./plot-families.js";

const x = Float64Array.from([0, 1, 2, 0, 1, 2, 0, 1, 2]);
const y = Float64Array.from([0, 0, 0, 1, 1, 1, 2, 2, 2]);
const z = Float64Array.from([0, 1, 2, 1, 2, 3, 2, 3, 4]);
const yError = new Float64Array(x.length).fill(.1);
const resolver = { resolve: () => ({ revision: 1, columns: { x, y, z, yError } }) };
const kinds = ["line", "scatter", "step", "area", "bar", "errorBars", "histogram", "histogram2d", "box", "violin", "heatmap", "contour", "image", "qq", "residual"] as const;

function spec(kind: typeof kinds[number], zColumn = "z"): FigureSpec {
  return { schemaVersion: 1, figureId: "family-test", preset: "custom", page: { width: 180, height: 120, unit: "mm" }, typography: { family: "Arimo", fontSize: 9 },
    panels: [{ id: "p", xAxis: { id: "x-axis", scale: "linear", domain: [-1, 3], autoDomain: true, label: "x" }, yAxis: { id: "y-axis", scale: "linear", domain: [-1, 4], autoDomain: true, label: "y" },
      series: [{ id: "s", datasetId: "d", xColumn: "x", yColumn: "y", ...(kind === "errorBars" ? { yErrorColumn: "yError" } : {}), ...(["heatmap", "contour", "image"].includes(kind) ? { zColumn } : {}), kind, color: "#244d73", lineWidth: 1, visible: true }] }], insets: [], objects: [] };
}

function canvasMock(): HTMLCanvasElement {
  const context = new Proxy({} as CanvasRenderingContext2D, { get(target, key) { if (key in target) return target[key as keyof CanvasRenderingContext2D]; return () => undefined; }, set(target, key, value) { Reflect.set(target, key, value); return true; } });
  return { width: 0, height: 0, getContext: () => context } as unknown as HTMLCanvasElement;
}

describe("generic plot family mappings", () => {
  it("maps histogram, 2D density, Q–Q, residual, box and violin data", () => {
    const histogram = mapPlotFamily("histogram", x, z);
    expect(histogram.x.length).toBeGreaterThan(1);
    expect(Array.from(histogram.y, Number).reduce((a, b) => a + b, 0)).toBe(z.length);
    const density = mapPlotFamily("histogram2d", x, y);
    expect(Array.from(density.z ?? [], Number).reduce((a, b) => a + b, 0)).toBe(x.length);
    const qq = mapPlotFamily("qq", x, z);
    expect(Number(qq.x[0])).toBeLessThan(Number(qq.x[qq.x.length - 1]));
    const residual = mapPlotFamily("residual", x, z);
    expect(Array.from(residual.y, Number).reduce((a, b) => a + b, 0)).toBeCloseTo(0);
    expect(distributionSummary(z)).toEqual({ min: 0, q1: 1, median: 2, q3: 3, max: 4 });
    expect(Array.from(mapPlotFamily("box", x, z).y, Number)).toEqual(Array.from(z));
    expect(Array.from(mapPlotFamily("violin", x, z).y, Number)).toEqual(Array.from(z));
  });

  it.each(kinds)("renders %s in both scene outputs and maps designated columns", (kind) => {
    const scene = buildScene(spec(kind), resolver, { width: 640, height: 420 });
    expect(scene.panels[0]!.series[0]!.kind).toBe(kind);
    if (kind === "errorBars") expect(scene.panels[0]!.series[0]!.yError).toBe(yError);
    if (["heatmap", "contour", "image"].includes(kind)) expect(scene.panels[0]!.series[0]!.z).toEqual(z);
    if (kind === "histogram2d") expect(Array.from(scene.panels[0]!.series[0]!.z!, Number).reduce((a, b) => a + b, 0)).toBe(x.length);
    expect(renderSceneSvg(scene)).toContain('data-series-id="s"');
    expect(() => renderSceneCanvas(canvasMock(), scene)).not.toThrow();
  });

  it("preflights missing Z and missing error columns instead of producing empty plots", () => {
    const heatmap = buildScene(spec("heatmap", "missing"), resolver, { width: 640, height: 420 });
    expect(heatmap.panels[0]!.series).toHaveLength(0);
    expect(heatmap.preflight).toEqual(expect.arrayContaining([expect.objectContaining({ code: "series_unavailable", seriesId: "s" })]));
    const errors = buildScene({ ...spec("errorBars"), panels: [{ ...spec("errorBars").panels[0]!, series: [{ ...spec("errorBars").panels[0]!.series[0]!, yErrorColumn: undefined }] }], insets: [] }, resolver, { width: 640, height: 420 });
    expect(errors.panels[0]!.series).toHaveLength(0);
    expect(errors.preflight).toEqual(expect.arrayContaining([expect.objectContaining({ code: "series_unavailable", seriesId: "s" })]));
  });

  it("reports empty families in preflight without substituting zero-valued data", () => {
    const empty = { resolve: () => ({ revision: 2, columns: { x: new Float64Array([NaN]), y: new Float64Array([NaN]) } }) };
    const scene = buildScene(spec("histogram"), empty, { width: 640, height: 420 });
    expect(scene.panels[0]!.series[0]!.x.length).toBe(0);
    expect(scene.preflight).toContainEqual(expect.objectContaining({ code: "empty_series", severity: "warning", seriesId: "s" }));
  });
});
