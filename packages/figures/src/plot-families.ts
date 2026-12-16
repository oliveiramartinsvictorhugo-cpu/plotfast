import type { NumericBuffer } from "./scene.js";
import type { SeriesSpec } from "./figure-spec.js";

export type PlotFamilyData = Readonly<{ x: NumericBuffer; y: NumericBuffer; z?: NumericBuffer }>;
const finitePairs = (x: NumericBuffer, y: NumericBuffer): Array<[number, number]> => {
  const output: Array<[number, number]> = [];
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const a = Number(x[i]), b = Number(y[i]);
    if (Number.isFinite(a) && Number.isFinite(b)) output.push([a, b]);
  }
  return output;
};
const extent = (values: readonly number[]): [number, number] => {
  let low = Infinity, high = -Infinity;
  for (const value of values) if (Number.isFinite(value)) { low = Math.min(low, value); high = Math.max(high, value); }
  if (!Number.isFinite(low) || !Number.isFinite(high)) return [0, 1];
  if (low === high) return [low - 0.5, high + 0.5];
  return [low, high];
};
const quantile = (sorted: readonly number[], p: number): number => {
  const at = (sorted.length - 1) * p, i = Math.floor(at);
  return sorted[i]! + (sorted[Math.min(i + 1, sorted.length - 1)]! - sorted[i]!) * (at - i);
};

/** Maps scientific source columns to a plot-family representation without mutating the source buffers. */
export function mapPlotFamily(kind: SeriesSpec["kind"], x: NumericBuffer, y: NumericBuffer, z?: NumericBuffer): PlotFamilyData {
  if (["line", "scatter", "step", "area", "bar", "errorBars"].includes(kind)) return { x, y, ...(z ? { z } : {}) };
  const pairs = finitePairs(x, y);
  if (kind === "histogram") {
    const sample = Array.from(y, Number).filter(Number.isFinite);
    if (!sample.length) return { x: new Float64Array(), y: new Float64Array() };
    const [low, high] = extent(sample), bins = Math.min(40, Math.max(5, Math.ceil(Math.sqrt(sample.length))));
    const width = (high - low) / bins, counts = new Float64Array(bins), centers = new Float64Array(bins);
    for (let i = 0; i < bins; i++) centers[i] = low + (i + 0.5) * width;
    for (const value of sample) counts[Math.min(bins - 1, Math.floor((value - low) / width))]!++;
    return { x: centers, y: counts };
  }
  if (kind === "histogram2d") {
    if (!pairs.length) return { x: new Float64Array(), y: new Float64Array(), z: new Float64Array() };
    const [x0, x1] = extent(pairs.map((p) => p[0])), [y0, y1] = extent(pairs.map((p) => p[1]));
    const bins = Math.min(32, Math.max(4, Math.ceil(Math.sqrt(pairs.length / 2))));
    const cells = new Map<number, number>();
    for (const [a, b] of pairs) { const i = Math.min(bins - 1, Math.floor((a - x0) / (x1 - x0) * bins)), j = Math.min(bins - 1, Math.floor((b - y0) / (y1 - y0) * bins)), key = j * bins + i; cells.set(key, (cells.get(key) ?? 0) + 1); }
    const entries = [...cells.entries()];
    return { x: Float64Array.from(entries, ([key]) => x0 + ((key % bins) + 0.5) * (x1 - x0) / bins), y: Float64Array.from(entries, ([key]) => y0 + (Math.floor(key / bins) + 0.5) * (y1 - y0) / bins), z: Float64Array.from(entries, ([, count]) => count) };
  }
  if (kind === "qq") {
    const sorted = Array.from(y, Number).filter(Number.isFinite).sort((a, b) => a - b);
    return { x: Float64Array.from(sorted, (_, i) => inverseNormal((i + 0.5) / sorted.length)), y: Float64Array.from(sorted) };
  }
  if (kind === "residual") {
    const n = pairs.length;
    if (!n) return { x: new Float64Array(), y: new Float64Array() };
    const mx = pairs.reduce((s, p) => s + p[0], 0) / n, my = pairs.reduce((s, p) => s + p[1], 0) / n;
    const slope = pairs.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / (pairs.reduce((s, p) => s + (p[0] - mx) ** 2, 0) || 1);
    const intercept = my - slope * mx;
    return { x: Float64Array.from(pairs, (p) => p[0]), y: Float64Array.from(pairs, (p) => p[1] - (intercept + slope * p[0])) };
  }
  if (kind === "box" || kind === "violin") { const sample = Array.from(y, Number).filter(Number.isFinite); return { x: Float64Array.from(sample, (_, i) => i), y: Float64Array.from(sample) }; }
  return { x: Float64Array.from(pairs, (p) => p[0]), y: Float64Array.from(pairs, (p) => p[1]), ...(z ? { z: Float64Array.from(pairs, (_, i) => Number(z[i])) } : {}) };
}

/** Acklam's rational approximation, used only to place Q–Q plot points. */
function inverseNormal(p: number): number {
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924];
  const b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857];
  const c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878];
  const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1); }
  if (p > 0.97575) return -inverseNormal(1 - p);
  const q = p - 0.5, r = q * q;
  return (((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q / (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1);
}

export function distributionSummary(values: NumericBuffer): { min: number; q1: number; median: number; q3: number; max: number } | null {
  const sorted = Array.from(values, Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  return { min: sorted[0]!, q1: quantile(sorted, .25), median: quantile(sorted, .5), q3: quantile(sorted, .75), max: sorted.at(-1)! };
}
