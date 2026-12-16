import { describe, expect, it } from "vitest";
import {
  createDecimationClient,
  createPiecewiseAxisScale,
  decimateIndicesCancellable,
  decimateIndices,
  type DecimationClient,
  type WorkerDecimationMessage,
  type WorkerDecimationResult,
  type WorkerLike,
} from "./index.js";

const xScale = createPiecewiseAxisScale({
  id: "x", scale: "linear", domain: [0, 999], label: "", breaks: [],
});

function request(strategy: "minmax" | "lttb" = "minmax", width = 10) {
  return {
    type: "decimate" as const,
    requestId: 1,
    x: Float64Array.from({ length: 1000 }, (_, index) => index),
    y: Float64Array.from({ length: 1000 }, (_, index) => index === 251 ? 5000 : index === 802 ? -5000 : Math.sin(index / 20)),
    segments: xScale.segments.map((segment) => ({ domain: segment.domain, range: segment.range })),
    scale: xScale.scale,
    pixelWidth: width,
    strategy,
    threshold: 40,
  };
}

class FakeWorker {
  terminated = false;
  messages: unknown[] = [];
  messageListener?: (event: MessageEvent<WorkerDecimationResult | { type: "error"; requestId: number; message: string }>) => void;
  errorListener?: (event: ErrorEvent) => void;

  postMessage(message: unknown, _transfer?: Transferable[]): void {
    this.messages.push(message);
    const requestMessage = message as WorkerDecimationMessage;
    if (requestMessage.type !== "decimate") return;
    setTimeout(() => {
      if (this.terminated) return;
      const result: WorkerDecimationResult = {
        type: "result",
        requestId: requestMessage.requestId,
        indices: Uint32Array.from(decimateIndices(requestMessage)),
      };
      this.messageListener?.({ data: result } as MessageEvent<WorkerDecimationResult>);
    }, requestMessage.requestId === 1 ? 15 : 1);
  }

  addEventListener(type: "message" | "error", listener: ((event: MessageEvent<WorkerDecimationResult | { type: "error"; requestId: number; message: string }>) => void) | ((event: ErrorEvent) => void)): void {
    if (type === "message") this.messageListener = listener as FakeWorker["messageListener"];
    else this.errorListener = listener as FakeWorker["errorListener"];
  }

  removeEventListener(type: "message" | "error"): void {
    if (type === "message") this.messageListener = undefined;
    else this.errorListener = undefined;
  }

  terminate(): void {
    this.terminated = true;
  }
}

describe("Worker decimation", () => {
  it("keeps min/max extrema by screen pixel in original index order", () => {
    const input = request("minmax", 10);
    const indices = decimateIndices(input);
    expect(indices.length).toBeLessThanOrEqual(40);
    expect(indices).toContain(251);
    expect(indices).toContain(802);
    expect(indices[0]).toBe(0);
    expect(indices[indices.length - 1]).toBe(999);
    expect(indices).toEqual([...indices].sort((a, b) => a - b));
  });

  it("runs LTTB at the requested threshold and retains first/last points", () => {
    const input = request("lttb", 20);
    const indices = decimateIndices(input);
    expect(indices).toHaveLength(40);
    expect(indices[0]).toBe(0);
    expect(indices.at(-1)).toBe(999);
    expect(new Set(indices).size).toBe(indices.length);
  });

  it("yields during long scans and stops when cancellation is requested", async () => {
    const large = request("minmax", 50);
    large.x = Float64Array.from({ length: 50_000 }, (_, index) => index);
    large.y = Float64Array.from({ length: 50_000 }, (_, index) => Math.sin(index));
    large.segments = [{ domain: [0, 50_000], range: [0, 1] }];
    large.pixelWidth = 50;
    let cancelled = false;
    setTimeout(() => { cancelled = true; }, 0);
    await expect(decimateIndicesCancellable(large, () => cancelled, 256)).resolves.toBeUndefined();
  });

  it("excludes x values hidden inside a piecewise axis break", () => {
    const scale = createPiecewiseAxisScale({
      id: "x", scale: "linear", domain: [0, 10], label: "",
      breaks: [{ from: 4, to: 6, gap: 0.05, mark: "hatch", position: "auto" }],
    });
    const input = request("minmax", 10);
    input.x = Float64Array.from([0, 3, 4.5, 5, 5.5, 7, 10]);
    input.y = Float64Array.from([0, 1, 50, 60, 55, 2, 0]);
    input.segments = scale.segments.map((segment) => ({ domain: segment.domain, range: segment.range }));
    input.pixelWidth = 20;
    const indices = decimateIndices(input);
    expect(indices).not.toContain(2);
    expect(indices).not.toContain(3);
    expect(indices).not.toContain(4);
    expect(indices).toContain(1);
    expect(indices).toContain(5);
  });

  it("uses a synchronous fallback without Worker and leaves source arrays attached", async () => {
    const x = Float64Array.from({ length: 1000 }, (_, index) => index);
    const y = Float64Array.from({ length: 1000 }, (_, index) => Math.cos(index / 10));
    const client: DecimationClient = createDecimationClient();
    const result = await client.decimate({
      series: { id: "s", x, y },
      xScale,
      pixelWidth: 12,
      strategy: "minmax",
    });
    expect(result.cancelled).toBe(false);
    if (!result.cancelled) expect(result.points.length).toBeLessThanOrEqual(48);
    expect(x.length).toBe(1000);
    expect(y.length).toBe(1000);
    client.dispose();
  });

  it("cancels older viewport work and ignores stale Worker replies", async () => {
    const worker = new FakeWorker();
    const client = createDecimationClient(worker as unknown as WorkerLike);
    const series = { id: "s", x: Float64Array.from({ length: 1000 }, (_, i) => i), y: Float64Array.from({ length: 1000 }, (_, i) => i) };
    const input = { series, xScale, pixelWidth: 12, strategy: "minmax" as const };
    const firstPromise = client.decimate(input);
    const secondPromise = client.decimate(input);
    const [first, second] = await Promise.all([firstPromise, secondPromise]);
    expect(first.cancelled).toBe(true);
    expect(second.cancelled).toBe(false);
    expect(worker.messages).toHaveLength(3); // first request, cancel, latest request
    expect((worker.messages[1] as { type: string }).type).toBe("cancel");
    expect(series.x.length).toBe(1000);
    client.dispose();
    expect(worker.terminated).toBe(true);
  });

  it("allows different series to decimate concurrently", async () => {
    const worker = new FakeWorker();
    const client = createDecimationClient(worker as unknown as WorkerLike);
    const firstInput = {
      series: { id: "series-a", x: Float64Array.from([0, 1, 2]), y: Float64Array.from([0, 1, 0]) },
      xScale: createPiecewiseAxisScale({ id: "xa", scale: "linear", domain: [0, 2], label: "", breaks: [] }),
      pixelWidth: 4,
      strategy: "minmax" as const,
    };
    const secondInput = { ...firstInput, series: { ...firstInput.series, id: "series-b" } };
    const [first, second] = await Promise.all([client.decimate(firstInput), client.decimate(secondInput)]);
    expect(first.cancelled).toBe(false);
    expect(second.cancelled).toBe(false);
    expect(worker.messages).toHaveLength(2);
    client.dispose();
  });
});
