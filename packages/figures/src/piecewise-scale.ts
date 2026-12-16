import type { AxisBreakSpec, AxisSpec } from "./figure-spec.js";

export type AxisSegment = Readonly<{
  domain: readonly [number, number];
  range: readonly [number, number];
}>;

export type AxisBreakMapping = Readonly<{
  domain: readonly [number, number];
  range: readonly [number, number];
  spec: AxisBreakSpec;
}>;

export type PiecewiseAxisScale = Readonly<{
  scale: AxisSpec["scale"];
  domain: readonly [number, number];
  segments: readonly AxisSegment[];
  breaks: readonly AxisBreakMapping[];
  map(value: number): number | undefined;
  invert(position: number): number | undefined;
}>;

export class AxisScaleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AxisScaleError";
  }
}

function fraction(value: number, min: number, max: number): number {
  const span = max - min;
  if (Number.isFinite(span)) return (value - min) / span;
  return (value / 2 - min / 2) / (max / 2 - min / 2);
}

function axisFraction(value: number, min: number, max: number, scale: AxisSpec["scale"]): number {
  if (scale === "log") return (Math.log(value) - Math.log(min)) / (Math.log(max) - Math.log(min));
  return fraction(value, min, max);
}

/** Builds a linear piecewise scale; disabled breaks preserve their stored configuration. */
export function createPiecewiseAxisScale(
  axis: AxisSpec,
  domain: readonly [number, number] = axis.domain,
  enabled = true,
): PiecewiseAxisScale {
  const [min, max] = domain;
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    throw new AxisScaleError("O domínio da escala deve ser finito e crescente.");
  }
  if (axis.scale === "log" && min <= 0) throw new AxisScaleError("O domínio logarítmico deve ser positivo.");
  const requested = enabled ? (axis.breaks ?? []) : [];
  if (requested.length > 0 && axis.scale !== "linear") {
    throw new AxisScaleError("Quebras só são suportadas em eixos lineares.");
  }

  const clipped: Array<{ from: number; to: number; spec: AxisBreakSpec }> = [];
  for (const spec of requested) {
    const from = Math.max(min, spec.from);
    const to = Math.min(max, spec.to);
    if (to <= from) continue;
    const previous = clipped.at(-1);
    if (previous && from < previous.to) throw new AxisScaleError("Quebras sobrepostas não podem ser escaladas.");
    clipped.push({ from, to, spec });
  }

  const totalGap = clipped.reduce((sum, item) => sum + item.spec.gap, 0);
  if (totalGap >= 1) throw new AxisScaleError("A soma das larguras das quebras deve ser menor que 1.");

  const domainSegments: Array<[number, number]> = [];
  let domainCursor = min;
  for (const item of clipped) {
    if (item.from > domainCursor) domainSegments.push([domainCursor, item.from]);
    domainCursor = item.to;
  }
  if (domainCursor < max) domainSegments.push([domainCursor, max]);
  const visibleSpan = domainSegments.reduce((sum, item) => sum + axisFraction(item[1], min, max, axis.scale) - axisFraction(item[0], min, max, axis.scale), 0);
  if (domainSegments.length === 0 || visibleSpan <= 0) {
    throw new AxisScaleError("As quebras removem todo o domínio visível.");
  }

  const segments: AxisSegment[] = [];
  const breaks: AxisBreakMapping[] = [];
  let position = 0;
  let cursor = min;
  const addSegment = (from: number, to: number): void => {
    if (to <= from) return;
    const width = (1 - totalGap) * (axisFraction(to, min, max, axis.scale) - axisFraction(from, min, max, axis.scale)) / visibleSpan;
    const rangeEnd = position + width;
    segments.push(Object.freeze({
      domain: Object.freeze([from, to]) as readonly [number, number],
      range: Object.freeze([position, rangeEnd]) as readonly [number, number],
    }));
    position = rangeEnd;
  };
  for (const removed of clipped) {
    addSegment(cursor, removed.from);
    const gapEnd = position + removed.spec.gap;
    breaks.push(Object.freeze({
      domain: Object.freeze([removed.from, removed.to]) as readonly [number, number],
      range: Object.freeze([position, gapEnd]) as readonly [number, number],
      spec: removed.spec,
    }));
    position = gapEnd;
    cursor = removed.to;
  }
  addSegment(cursor, max);

  const map = (value: number): number | undefined => {
    if (!Number.isFinite(value) || value < min || value > max) return undefined;
    for (const segment of segments) {
      const [a, b] = segment.domain;
      if (value >= a && value <= b) {
        const unit = axisFraction(value, a, b, axis.scale);
        return segment.range[0] + unit * (segment.range[1] - segment.range[0]);
      }
    }
    return undefined;
  };
  const invert = (value: number): number | undefined => {
    if (!Number.isFinite(value) || value < 0 || value > 1) return undefined;
    for (const segment of segments) {
      const [a, b] = segment.range;
      if (value >= a && value <= b) {
        const unit = (value - a) / (b - a);
        if (axis.scale === "log") return Math.exp(Math.log(segment.domain[0]) + unit * (Math.log(segment.domain[1]) - Math.log(segment.domain[0])));
        return segment.domain[0] + unit * (segment.domain[1] - segment.domain[0]);
      }
    }
    return undefined;
  };

  return Object.freeze({
    scale: axis.scale,
    domain: Object.freeze([min, max]) as readonly [number, number],
    segments: Object.freeze(segments),
    breaks: Object.freeze(breaks),
    map,
    invert,
  });
}

export type PolylinePoint = Readonly<{ x: number; y: number }>;
export type DataInterval = Readonly<{ from: number; to: number }>;

function inside(value: number, intervals: readonly DataInterval[]): boolean {
  return intervals.some((interval) => value > interval.from && value < interval.to);
}

function interpolate(a: PolylinePoint, b: PolylinePoint, t: number): PolylinePoint {
  return Object.freeze({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
}

function samePoint(a: PolylinePoint, b: PolylinePoint): boolean {
  return a.x === b.x && a.y === b.y;
}

/**
 * Splits a polyline at every removed x/y interval. Returned points are display
 * geometry only; the caller retains the original arrays for analysis.
 */
export function clipPolylineAtBreaks(
  points: readonly PolylinePoint[],
  xBreaks: readonly DataInterval[] = [],
  yBreaks: readonly DataInterval[] = [],
): readonly (readonly PolylinePoint[])[] {
  const result: PolylinePoint[][] = [];
  let current: PolylinePoint[] = [];
  const flush = (): void => {
    if (current.length > 1) result.push(current);
    current = [];
  };
  for (let index = 0; index + 1 < points.length; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    if (![a.x, a.y, b.x, b.y].every(Number.isFinite)) {
      flush();
      continue;
    }
    const cuts = [0, 1];
    const addCrossings = (start: number, end: number, intervals: readonly DataInterval[]): void => {
      const delta = end - start;
      if (delta === 0) return;
      for (const interval of intervals) {
        for (const boundary of [interval.from, interval.to]) {
          const t = (boundary - start) / delta;
          if (t > 0 && t < 1) cuts.push(t);
        }
      }
    };
    addCrossings(a.x, b.x, xBreaks);
    addCrossings(a.y, b.y, yBreaks);
    cuts.sort((left, right) => left - right);
    const uniqueCuts = cuts.filter((value, cutIndex) => cutIndex === 0 || value - cuts[cutIndex - 1]! > 1e-12);
    for (let cut = 0; cut + 1 < uniqueCuts.length; cut += 1) {
      const t0 = uniqueCuts[cut]!;
      const t1 = uniqueCuts[cut + 1]!;
      const middle = interpolate(a, b, (t0 + t1) / 2);
      if (inside(middle.x, xBreaks) || inside(middle.y, yBreaks)) {
        flush();
        continue;
      }
      const start = interpolate(a, b, t0);
      const end = interpolate(a, b, t1);
      if (current.length === 0) current.push(start);
      else if (!samePoint(current[current.length - 1]!, start)) {
        flush();
        current.push(start);
      }
      current.push(end);
    }
  }
  flush();
  return Object.freeze(result.map((segment) => Object.freeze(segment)));
}
