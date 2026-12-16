import { describe, expect, it } from "vitest";
import {
  AxisScaleError,
  buildScene,
  clipPolylineAtBreaks,
  createPiecewiseAxisScale,
  suggestPeakBreak,
  validateFigureSpec,
  type AxisSpec,
  type DatasetResolver,
  type FigureSpec,
} from "./index.js";

const baseAxis: AxisSpec = {
  id: "intensity",
  scale: "linear",
  domain: [0, 10],
  label: "I",
  breaks: [{ from: 4, to: 6, gap: 0.1, mark: "hatch", position: "auto" }],
};

describe("piecewise axis scales", () => {
  it("maps visible segments proportionally, leaves a normalized gap, and inverts both sides", () => {
    const scale = createPiecewiseAxisScale(baseAxis);
    expect(scale.map(0)).toBe(0);
    expect(scale.map(2)).toBeCloseTo(0.225);
    expect(scale.map(4)).toBeCloseTo(0.45);
    expect(scale.map(5)).toBeUndefined();
    expect(scale.map(6)).toBeCloseTo(0.55);
    expect(scale.map(8)).toBeCloseTo(0.775);
    expect(scale.map(10)).toBeCloseTo(1);
    expect(scale.invert(0.225)).toBeCloseTo(2);
    expect(scale.invert(0.5)).toBeUndefined();
    expect(scale.invert(0.775)).toBeCloseTo(8);
  });

  it("clips breaks to a zoom domain and can disable them without mutating the axis", () => {
    const zoom = createPiecewiseAxisScale(baseAxis, [0, 5]);
    expect(zoom.breaks).toHaveLength(1);
    expect(zoom.breaks[0]?.domain).toEqual([4, 5]);
    expect(createPiecewiseAxisScale(baseAxis, [0, 10], false).breaks).toHaveLength(0);
    expect(baseAxis.breaks).toHaveLength(1);
  });

  it("supports logarithmic mapping without breaks and rejects a fully removed domain", () => {
    const logScale = createPiecewiseAxisScale({ ...baseAxis, scale: "log", domain: [1, 100], breaks: [] });
    expect(logScale.map(10)).toBeCloseTo(0.5);
    expect(logScale.invert(0.5)).toBeCloseTo(10);
    expect(() => createPiecewiseAxisScale({
      ...baseAxis, breaks: [{ from: 0, to: 10, gap: 0.1, mark: "hatch", position: "auto" }],
    })).toThrowError(AxisScaleError);
  });

  it("splits polylines at x/y cut boundaries and keeps complete source points untouched", () => {
    const points = [{ x: 0, y: 0 }, { x: 10, y: 10 }];
    const ySegments = clipPolylineAtBreaks(points, [], [{ from: 4, to: 6 }]);
    expect(ySegments).toHaveLength(2);
    expect(ySegments[0]).toEqual([{ x: 0, y: 0 }, { x: 4, y: 4 }]);
    expect(ySegments[1]).toEqual([{ x: 6, y: 6 }, { x: 10, y: 10 }]);
    expect(clipPolylineAtBreaks(points, [{ from: 4, to: 6 }])).toHaveLength(2);
    expect(points).toEqual([{ x: 0, y: 0 }, { x: 10, y: 10 }]);
    expect(clipPolylineAtBreaks([{ x: 0, y: 0 }, { x: Number.NaN, y: 2 }, { x: 3, y: 3 }])).toHaveLength(0);
  });
});

const drxSpec: FigureSpec = {
  schemaVersion: 1,
  figureId: "drx-contract",
  preset: "journal",
  page: { width: 180, height: 120, unit: "mm" },
  typography: { family: "Arimo", fontSize: 9 },
  panels: [{
    id: "drx-panel",
    xAxis: { id: "two-theta", scale: "linear", domain: [0, 20], label: "2θ (°)" },
    yAxis: {
      id: "counts", scale: "linear", domain: [0, 20000], label: "Contagens",
      breaks: [{ from: 2400, to: 17000, gap: 0.04, mark: "hatch", position: "auto" }],
    },
    series: [{
      id: "drx-series", datasetId: "synthetic-drx", xColumn: "x", yColumn: "y",
      kind: "line", color: "#000000", lineWidth: 1, visible: true,
    }],
  }],
  insets: [],
  objects: [],
};

const drxX = new Float64Array(Array.from({ length: 23 }, (_, index) => index));
const drxY = new Float64Array([
  0, 18475, 0, 0, 1600, 0, 1450, 0, 1300, 0, 1150, 0,
  1000, 0, 850, 0, 700, 0, 550, 0, 400, 0, 0,
]);
const drxResolver: DatasetResolver = {
  resolve: (id) => id === "synthetic-drx" ? { revision: "synthetic-v1", columns: { x: drxX, y: drxY } } : undefined,
};

function analysisInputHash(): string {
  // The analysis input is the original full-resolution numeric data.
  const text = JSON.stringify([Array.from(drxX), Array.from(drxY)]);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

describe("DRX axis break contract", () => {
  it("shows both frame marks, cut endpoints and the real maximum while preserving the analysis input", () => {
    const before = analysisInputHash();
    const broken = buildScene(drxSpec, drxResolver, { width: 900, height: 620 });
    const withoutBreak = buildScene(drxSpec, drxResolver, {
      width: 900, height: 620, showBreaks: { counts: false },
    });
    const yAxis = broken.panels[0]!.yAxis;
    expect(yAxis.breaks).toHaveLength(1);
    expect(yAxis.breaks[0]).toMatchObject({
      from: 2400, to: 17000, labelFrom: "2400", labelTo: "17000",
      mark: "hatch", edges: ["left", "right"], cutMaximum: 18475, cutMaximumLabel: "18475",
    });
    expect(yAxis.mapping.map(12000)).toBeUndefined();
    expect(yAxis.mapping.map(1600)).toBeDefined();
    expect(yAxis.mapping.map(18475)).toBeDefined();
    expect(withoutBreak.panels[0]!.yAxis.breaks).toHaveLength(0);
    expect(drxSpec.panels[0]!.yAxis.breaks).toHaveLength(1);
    expect(analysisInputHash()).toBe(before);
    expect(broken.preflight).toEqual([]);
  });

  it("rejects unmarked article breaks in preflight even when the view hides breaks", () => {
    const unmarked = structuredClone(drxSpec);
    unmarked.panels[0]!.yAxis.breaks![0]!.mark = "none";
    const scene = buildScene(unmarked, drxResolver, { width: 900, height: 620, showBreaks: { counts: false } });
    expect(scene.preflight).toEqual([expect.objectContaining({
      code: "break_mark_required", severity: "error", axisId: "counts", from: 2400, to: 17000,
    })]);
  });

  it("suggests a band between the two strongest distinct local peaks without changing data", () => {
    const before = Array.from(drxY);
    const suggestion = suggestPeakBreak(drxY);
    expect(suggestion).toEqual({ ok: true, from: 1600, to: 18475, highestIndex: 1, secondIndex: 4 });
    expect(Array.from(drxY)).toEqual(before);
    expect(suggestPeakBreak(new Float64Array([0, 5, 0]))).toEqual({ ok: false, reason: "insufficient_peaks" });
    expect(suggestPeakBreak(new Float64Array([0, 8, 0, 8, 0]))).toEqual({ ok: false, reason: "ambiguous_peaks" });
    expect(suggestPeakBreak(new Float64Array([0, Number.NaN, 4, 0, 2, 0])).ok).toBe(true);
  });

  it("validates the three-break maximum and reports invalid intervals", () => {
    const invalid = structuredClone(drxSpec);
    invalid.panels[0]!.yAxis.breaks = Array.from({ length: 4 }, (_, index) => ({
      from: 100 + index * 200, to: 150 + index * 200, gap: 0.01, mark: "hatch" as const, position: "auto" as const,
    }));
    expect(() => validateFigureSpec(invalid)).toThrowError(/limite de três quebras/);
  });
});
