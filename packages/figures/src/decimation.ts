import type { NumericBuffer, SceneSeries } from "./scene.js";
import type { PiecewiseAxisScale } from "./piecewise-scale.js";

export type DecimationStrategy = "minmax" | "lttb";
export type DecimatedPoint = Readonly<{ index: number; x: number; y: number }>;

export type DecimationInput = Readonly<{
  series: Pick<SceneSeries, "id" | "x" | "y">;
  xScale: PiecewiseAxisScale;
  pixelWidth: number;
  strategy: DecimationStrategy;
  threshold?: number;
}>;

export type DecimationOutcome =
  | Readonly<{ requestId: number; cancelled: true }>
  | Readonly<{ requestId: number; cancelled: false; points: readonly DecimatedPoint[] }>;

export type WorkerDecimationRequest = Readonly<{
  type: "decimate";
  requestId: number;
  x: Float64Array;
  y: Float64Array;
  segments: readonly Readonly<{ domain: readonly [number, number]; range: readonly [number, number] }>[];
  scale: "linear" | "log" | "date";
  pixelWidth: number;
  strategy: DecimationStrategy;
  threshold?: number;
}>;

export type WorkerDecimationMessage =
  | WorkerDecimationRequest
  | Readonly<{ type: "cancel"; requestId: number }>;

export type WorkerDecimationResult = Readonly<{
  type: "result";
  requestId: number;
  indices: Uint32Array;
}>;

function numberAt(values: NumericBuffer, index: number): number {
  return Number(values[index]);
}

function mapX(value: number, request: Pick<WorkerDecimationRequest, "segments">): number | undefined {
  if (!Number.isFinite(value)) return undefined;
  for (const segment of request.segments) {
    const [from, to] = segment.domain;
    if (value < from || value > to) continue;
    const denominator = to - from;
    const ratio = denominator === 0 ? 0 : (value - from) / denominator;
    return segment.range[0] + ratio * (segment.range[1] - segment.range[0]);
  }
  return undefined;
}

function minMaxIndices(request: WorkerDecimationRequest): number[] {
  const { x, y } = request;
  const pixelCount = Math.max(1, Math.floor(request.pixelWidth));
  const segment = request.segments.length === 1 ? request.segments[0] : undefined;
  const [from = 0, to = 0] = segment?.domain ?? [];
  const [rangeStart = 0, rangeEnd = 1] = segment?.range ?? [];
  const denominator = to - from;
  const first = new Int32Array(pixelCount).fill(-1);
  const last = new Int32Array(pixelCount).fill(-1);
  const min = new Int32Array(pixelCount).fill(-1);
  const max = new Int32Array(pixelCount).fill(-1);
  const minY = new Float64Array(pixelCount).fill(Infinity);
  const maxY = new Float64Array(pixelCount).fill(-Infinity);
  for (let index = 0; index < x.length; index += 1) {
    const xv = x[index]!;
    const yv = y[index]!;
    const position = segment
      ? Number.isFinite(xv) && xv >= from && xv <= to
        ? rangeStart + (denominator === 0 ? 0 : ((xv - from) / denominator) * (rangeEnd - rangeStart))
        : undefined
      : mapX(xv, request);
    if (position === undefined || !Number.isFinite(yv)) continue;
    const pixel = Math.max(0, Math.min(pixelCount - 1, Math.floor(position * pixelCount)));
    if (first[pixel] === -1) first[pixel] = index;
    last[pixel] = index;
    if (yv < minY[pixel]!) { minY[pixel] = yv; min[pixel] = index; }
    if (yv > maxY[pixel]!) { maxY[pixel] = yv; max[pixel] = index; }
  }
  const selected = new Set<number>();
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    if (first[pixel] === -1) continue;
    selected.add(first[pixel]!);
    selected.add(min[pixel]!);
    selected.add(max[pixel]!);
    selected.add(last[pixel]!);
  }
  return [...selected].sort((a, b) => a - b);
}

type Candidate = { index: number; x: number; y: number };

function lttbCandidates(points: Candidate[], request: WorkerDecimationRequest): number[] {
  const threshold = Math.max(3, Math.floor(request.threshold ?? request.pixelWidth * 2));
  if (threshold >= points.length || points.length <= 2) return points.map((point) => point.index);

  const sampled = [points[0]!];
  const every = (points.length - 2) / (threshold - 2);
  let anchorIndex = 0;
  for (let bucket = 0; bucket < threshold - 2; bucket += 1) {
    const averageStart = Math.floor((bucket + 1) * every) + 1;
    const averageEnd = Math.min(Math.floor((bucket + 2) * every) + 1, points.length);
    let averageX = 0;
    let averageY = 0;
    const averageLength = Math.max(1, averageEnd - averageStart);
    for (let index = averageStart; index < averageEnd; index += 1) {
      averageX += points[index]!.x;
      averageY += points[index]!.y;
    }
    averageX /= averageLength;
    averageY /= averageLength;

    const rangeStart = Math.floor(bucket * every) + 1;
    const rangeEnd = Math.min(Math.floor((bucket + 1) * every) + 1, points.length - 1);
    const anchor = points[anchorIndex]!;
    let maxArea = -1;
    let nextAnchor = rangeStart;
    for (let index = rangeStart; index < rangeEnd; index += 1) {
      const candidate = points[index]!;
      const area = Math.abs(
        (anchor.x - averageX) * (candidate.y - anchor.y) -
        (anchor.x - candidate.x) * (averageY - anchor.y),
      );
      if (area > maxArea) { maxArea = area; nextAnchor = index; }
    }
    sampled.push(points[nextAnchor]!);
    anchorIndex = nextAnchor;
  }
  sampled.push(points[points.length - 1]!);
  return sampled.map((point) => point.index);
}

function lttbIndices(request: WorkerDecimationRequest): number[] {
  const points: Candidate[] = [];
  for (let index = 0; index < request.x.length; index += 1) {
    const x = request.x[index]!;
    const y = request.y[index]!;
    if (mapX(x, request) !== undefined && Number.isFinite(x) && Number.isFinite(y)) points.push({ index, x, y });
  }
  return lttbCandidates(points, request);
}

/** Pure reference implementation used by the worker and the no-Worker fallback. */
export function decimateIndices(request: WorkerDecimationRequest): number[] {
  if (request.x.length !== request.y.length) throw new RangeError("As colunas x/y precisam ter o mesmo comprimento.");
  if (!Number.isFinite(request.pixelWidth) || request.pixelWidth <= 0) throw new RangeError("pixelWidth deve ser positivo.");
  return request.strategy === "minmax" ? minMaxIndices(request) : lttbIndices(request);
}

const yieldToWorkerTasks = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** Worker variant that periodically yields so cancel messages can interrupt large scans. */
export async function decimateIndicesCancellable(
  request: WorkerDecimationRequest,
  isCancelled: () => boolean,
  yieldEvery = 262_144,
): Promise<number[] | undefined> {
  if (request.x.length !== request.y.length) throw new RangeError("As colunas x/y precisam ter o mesmo comprimento.");
  if (!Number.isFinite(request.pixelWidth) || request.pixelWidth <= 0) throw new RangeError("pixelWidth deve ser positivo.");
  if (!Number.isSafeInteger(yieldEvery) || yieldEvery < 1) throw new RangeError("yieldEvery deve ser inteiro positivo.");

  if (request.strategy === "minmax") {
    const pixelCount = Math.max(1, Math.floor(request.pixelWidth));
    const segment = request.segments.length === 1 ? request.segments[0] : undefined;
    const [from = 0, to = 0] = segment?.domain ?? [];
    const [rangeStart = 0, rangeEnd = 1] = segment?.range ?? [];
    const denominator = to - from;
    const first = new Int32Array(pixelCount).fill(-1);
    const last = new Int32Array(pixelCount).fill(-1);
    const min = new Int32Array(pixelCount).fill(-1);
    const max = new Int32Array(pixelCount).fill(-1);
    const minY = new Float64Array(pixelCount).fill(Infinity);
    const maxY = new Float64Array(pixelCount).fill(-Infinity);
    for (let index = 0; index < request.x.length; index += 1) {
      if (index % yieldEvery === 0) {
        await yieldToWorkerTasks();
        if (isCancelled()) return undefined;
      }
      const xv = request.x[index]!;
      const yv = request.y[index]!;
      const position = segment
        ? Number.isFinite(xv) && xv >= from && xv <= to
          ? rangeStart + (denominator === 0 ? 0 : ((xv - from) / denominator) * (rangeEnd - rangeStart))
          : undefined
        : mapX(xv, request);
      if (position === undefined || !Number.isFinite(yv)) continue;
      const pixel = Math.max(0, Math.min(pixelCount - 1, Math.floor(position * pixelCount)));
      if (first[pixel] === -1) first[pixel] = index;
      last[pixel] = index;
      if (yv < minY[pixel]!) { minY[pixel] = yv; min[pixel] = index; }
      if (yv > maxY[pixel]!) { maxY[pixel] = yv; max[pixel] = index; }
    }
    if (isCancelled()) return undefined;
    const selected = new Set<number>();
    for (let pixel = 0; pixel < pixelCount; pixel += 1) {
      if (first[pixel] === -1) continue;
      selected.add(first[pixel]!);
      selected.add(min[pixel]!);
      selected.add(max[pixel]!);
      selected.add(last[pixel]!);
    }
    return [...selected].sort((a, b) => a - b);
  }

  const points: Candidate[] = [];
  for (let index = 0; index < request.x.length; index += 1) {
    if (index % yieldEvery === 0) {
      await yieldToWorkerTasks();
      if (isCancelled()) return undefined;
    }
    const x = request.x[index]!;
    const y = request.y[index]!;
    if (mapX(x, request) !== undefined && Number.isFinite(x) && Number.isFinite(y)) points.push({ index, x, y });
  }
  if (isCancelled()) return undefined;
  return lttbCandidates(points, request);
}

function copyAsFloat64(values: NumericBuffer): Float64Array {
  const copy = new Float64Array(values.length);
  for (let index = 0; index < values.length; index += 1) copy[index] = numberAt(values, index);
  return copy;
}

function createRequest(input: DecimationInput, requestId: number): WorkerDecimationRequest {
  if (input.series.x.length !== input.series.y.length) throw new RangeError("As colunas x/y precisam ter o mesmo comprimento.");
  if (!Number.isFinite(input.pixelWidth) || input.pixelWidth <= 0) throw new RangeError("pixelWidth deve ser positivo.");
  return {
    type: "decimate",
    requestId,
    x: copyAsFloat64(input.series.x),
    y: copyAsFloat64(input.series.y),
    segments: input.xScale.segments.map((segment) => ({ domain: segment.domain, range: segment.range })),
    scale: input.xScale.scale,
    pixelWidth: input.pixelWidth,
    strategy: input.strategy,
    ...(input.threshold === undefined ? {} : { threshold: input.threshold }),
  };
}

export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent<WorkerDecimationResult | { type: "error"; requestId: number; message: string }>) => void): void;
  addEventListener(type: "error", listener: (event: ErrorEvent) => void): void;
  removeEventListener(type: "message", listener: (event: MessageEvent<WorkerDecimationResult | { type: "error"; requestId: number; message: string }>) => void): void;
  removeEventListener(type: "error", listener: (event: ErrorEvent) => void): void;
  terminate(): void;
}

type Pending = { seriesId: string; resolve: (result: DecimationOutcome) => void; reject: (error: Error) => void };

export type DecimationClient = Readonly<{
  decimate(input: DecimationInput): Promise<DecimationOutcome>;
  cancel(seriesId?: string): void;
  dispose(): void;
}>;

/** Latest request wins. Inputs are copied before transfer so source buffers stay attached. */
export function createDecimationClient(worker?: WorkerLike): DecimationClient {
  let nextRequestId = 1;
  const pending = new Map<number, Pending>();
  const onMessage = (event: MessageEvent<WorkerDecimationResult | { type: "error"; requestId: number; message: string }>): void => {
    const message = event.data;
    const current = pending.get(message.requestId);
    if (!current) return; // Cancelled or stale reply.
    pending.delete(message.requestId);
    if (message.type === "error") {
      activeInput.delete(message.requestId);
      current.reject(new Error(message.message));
    }
    else {
      const points = Array.from(message.indices, (index) => Object.freeze({
        index,
        x: Number(activeInput.get(message.requestId)?.x[index]),
        y: Number(activeInput.get(message.requestId)?.y[index]),
      }));
      activeInput.delete(message.requestId);
      current.resolve(Object.freeze({ requestId: message.requestId, cancelled: false, points: Object.freeze(points) }));
    }
  };
  const onError = (event: ErrorEvent): void => {
    for (const entry of pending.values()) entry.reject(new Error(event.message || "Falha no Worker de decimação."));
    pending.clear();
    activeInput.clear();
  };
  const activeInput = new Map<number, DecimationInput["series"]>();
  worker?.addEventListener("message", onMessage);
  worker?.addEventListener("error", onError);

  const cancel = (seriesId?: string): void => {
    for (const [requestId, entry] of pending) {
      if (seriesId !== undefined && entry.seriesId !== seriesId) continue;
      worker?.postMessage({ type: "cancel", requestId });
      entry.resolve(Object.freeze({ requestId, cancelled: true }));
      pending.delete(requestId);
      activeInput.delete(requestId);
    }
    if (seriesId === undefined) {
      pending.clear();
      activeInput.clear();
    }
  };
  const decimate = (input: DecimationInput): Promise<DecimationOutcome> => {
    cancel(input.series.id);
    const requestId = nextRequestId++;
    const request = createRequest(input, requestId);
    if (!worker) {
      const indices = decimateIndices(request);
      const points = indices.map((index) => Object.freeze({
        index, x: Number(input.series.x[index]), y: Number(input.series.y[index]),
      }));
      return Promise.resolve(Object.freeze({ requestId, cancelled: false, points: Object.freeze(points) }));
    }
    activeInput.set(requestId, input.series);
    return new Promise((resolve, reject) => {
      pending.set(requestId, { seriesId: input.series.id, resolve, reject });
      worker.postMessage(request, [request.x.buffer as ArrayBuffer, request.y.buffer as ArrayBuffer]);
    });
  };
  const dispose = (): void => {
    cancel();
    worker?.removeEventListener("message", onMessage);
    worker?.removeEventListener("error", onError);
    worker?.terminate();
  };
  return Object.freeze({ decimate, cancel, dispose });
}

/** Creates the module Worker when available; callers can use the sync fallback in tests/SSR. */
export function createDecimationWorker(): WorkerLike | undefined {
  if (typeof Worker === "undefined") return undefined;
  return new Worker(new URL("./decimation.worker.js", import.meta.url), { type: "module" });
}
