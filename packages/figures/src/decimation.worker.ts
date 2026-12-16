import { decimateIndicesCancellable, type WorkerDecimationMessage, type WorkerDecimationRequest } from "./decimation.js";

type WorkerScope = {
  onmessage: ((event: MessageEvent<WorkerDecimationMessage>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

const scope = globalThis as unknown as WorkerScope;
const cancelled = new Set<number>();
const scheduled = new Set<number>();

scope.onmessage = (event): void => {
  const message = event.data;
  if (message.type === "cancel") {
    if (scheduled.has(message.requestId)) cancelled.add(message.requestId);
    return;
  }
  const request = message as WorkerDecimationRequest;
  scheduled.add(request.requestId);
  // Defer computation one task so an immediate cancellation can be observed.
  setTimeout(async () => {
    if (cancelled.has(request.requestId)) { cancelled.delete(request.requestId); scheduled.delete(request.requestId); return; }
    try {
      const result = await decimateIndicesCancellable(request, () => cancelled.has(request.requestId));
      const wasCancelled = cancelled.delete(request.requestId);
      if (result === undefined || wasCancelled) { scheduled.delete(request.requestId); return; }
      const indices = Uint32Array.from(result);
      scheduled.delete(request.requestId);
      scope.postMessage({ type: "result", requestId: request.requestId, indices }, [indices.buffer]);
    } catch (error) {
      scheduled.delete(request.requestId);
      scope.postMessage({
        type: "error",
        requestId: request.requestId,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }, 0);
};
