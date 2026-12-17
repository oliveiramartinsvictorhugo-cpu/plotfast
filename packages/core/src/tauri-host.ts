// Implementação da ponte PlotFastHost para o runtime Tauri.
import { Channel, invoke } from "@tauri-apps/api/core";
import type {
  Command,
  CommandResult,
  HistoryState,
  ImportChunkStream,
  ImportTextDatasetSession,
  OpenResult,
  PlotFastHost,
  PngExportHost,
  PngExportRequest,
  RecoveryReport,
  UndoRedoResult,
} from "./host.js";
import { PlotFastHostError } from "./host.js";
import { encodeImportChunkPayload } from "./import-protocol.js";
import type { ProjectHandle, ProjectTree } from "./model.js";
import { applyDatasetCellEditsToChunk } from "./dataset-chunk.js";
import type { FitExecutionResult, PreparedFitRequest } from "@plotfast/fit";
import { decodeNativeFitResult, encodeNativeFitRequest } from "@plotfast/fit";
import { FitError } from "@plotfast/fit";

/** Transporte estreito para permitir testar o mapeamento sem inicializar WebView. */
export interface TauriBridge {
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
  readChunk(args: {
    handle: ProjectHandle;
    datasetId: string;
    chunkIndex: number;
  }): Promise<ArrayBuffer>;
  exportPng(request: PngExportRequest): Promise<Uint8Array>;
  invokeRaw(command: string, payload: Uint8Array): Promise<void>;
  executeFit?(payload: Uint8Array, signal?: AbortSignal): Promise<Uint8Array>;
}

const tauriBridge: TauriBridge = {
  invoke: <T>(command: string, args?: Record<string, unknown>) => invoke<T>(command, args),
  readChunk: ({ handle, datasetId, chunkIndex }) =>
    new Promise<ArrayBuffer>((resolve, reject) => {
      const chunks: ArrayBuffer[] = [];
      const onChunk = new Channel<ArrayBuffer>();
      onChunk.onmessage = (chunk) => chunks.push(chunk);
      invoke("readChunk", { handle, datasetId, chunkIndex, onChunk })
        .then(() => {
          const size = chunks.reduce((total, chunk) => total + chunk.byteLength, 0);
          const joined = new Uint8Array(size);
          let offset = 0;
          for (const chunk of chunks) {
            joined.set(new Uint8Array(chunk), offset);
            offset += chunk.byteLength;
          }
          resolve(joined.buffer);
        })
        .catch(reject);
    }),
  exportPng: (request) =>
    new Promise<Uint8Array>((resolve, reject) => {
      const chunks: ArrayBuffer[] = [];
      const onPng = new Channel<ArrayBuffer>();
      onPng.onmessage = (chunk) => chunks.push(chunk);
      invoke("exportPng", { ...request, onPng })
        .then(() => {
          const size = chunks.reduce((total, chunk) => total + chunk.byteLength, 0);
          const joined = new Uint8Array(size);
          let offset = 0;
          for (const chunk of chunks) {
            joined.set(new Uint8Array(chunk), offset);
            offset += chunk.byteLength;
          }
          resolve(joined);
        })
        .catch(reject);
    }),
  invokeRaw: (command, payload) => invoke<void>(command, payload),
  executeFit: (payload, signal) => {
    const cancel = () => { void invoke<boolean>("cancelFit"); };
    signal?.addEventListener("abort", cancel, { once: true });
    return invoke<ArrayBuffer>("executeFit", payload as unknown as Record<string, unknown>)
      .then((buffer) => new Uint8Array(buffer))
      .finally(() => signal?.removeEventListener("abort", cancel));
  },
};

function mapOpenError(error: unknown): never {
  if (error instanceof PlotFastHostError) throw error;
  const message = error instanceof Error ? error.message : String(error);
  const code = message.includes("application_id")
    ? "NotPlotfast"
    : message.includes("integrity_check")
      ? "IntegrityFailed"
      : null;
  if (code !== null) throw new PlotFastHostError(code, message);
  throw error instanceof Error ? error : new Error(message);
}

export class TauriHost implements PlotFastHost, PngExportHost {
  constructor(private readonly bridge: TauriBridge = tauriBridge) {}

  async openProject(path: string): Promise<OpenResult> {
    try {
      return await this.bridge.invoke<OpenResult>("openProject", { path });
    } catch (error) {
      return mapOpenError(error);
    }
  }

  closeProject(handle: ProjectHandle): Promise<void> {
    return this.bridge.invoke("closeProject", { handle });
  }

  projectTree(handle: ProjectHandle): Promise<ProjectTree> {
    return this.bridge.invoke("projectTree", { handle });
  }

  figureSpec(handle: ProjectHandle, figureId: string): Promise<string | null> {
    return this.bridge.invoke("figureSpec", { handle, figureId });
  }

  async readChunk(handle: ProjectHandle, datasetId: string, chunkIndex: number): Promise<ArrayBuffer> {
    const [buffer, edits, tree] = await Promise.all([
      this.bridge.readChunk({ handle, datasetId, chunkIndex }),
      this.datasetCellEdits(handle, datasetId),
      this.projectTree(handle),
    ]);
    if (tree === undefined || tree === null) return buffer;
    const measurement = [...tree.samples.flatMap((sample) => sample.measurements), ...tree.looseMeasurements]
      .find((item) => item.datasetId === datasetId);
    if (measurement?.columns === undefined || measurement.columns === null) return buffer;
    return applyDatasetCellEditsToChunk(buffer, measurement.columns, edits, chunkIndex);
  }

  datasetCellEdits(handle: ProjectHandle, datasetId: string): Promise<import("./model.js").DatasetCellEdit[]> {
    return this.bridge.invoke("datasetCellEdits", { handle, datasetId });
  }

  datasetChunkRowCounts(handle: ProjectHandle, datasetId: string): Promise<number[]> {
    return this.bridge.invoke("datasetChunkRowCounts", { handle, datasetId });
  }

  beginTextImport(handle: ProjectHandle, session: ImportTextDatasetSession): Promise<void> {
    return this.bridge.invoke("beginTextImport", { handle, session });
  }

  writeImportChunk(
    handle: ProjectHandle,
    sessionId: string,
    stream: ImportChunkStream,
    chunkIndex: number,
    offset: number,
    bytes: ArrayBuffer,
  ): Promise<void> {
    return this.bridge.invokeRaw("writeImportChunk", encodeImportChunkPayload(
      handle, sessionId, stream, chunkIndex, offset, bytes,
    ));
  }

  abortTextImport(handle: ProjectHandle, sessionId: string): Promise<void> {
    return this.bridge.invoke("abortTextImport", { handle, sessionId });
  }

  exportPng(request: PngExportRequest): Promise<Uint8Array> {
    return this.bridge.exportPng(request);
  }

  applyCommand(handle: ProjectHandle, cmd: Command): Promise<CommandResult> {
    return this.bridge.invoke("applyCommand", { handle, cmd });
  }

  undo(handle: ProjectHandle): Promise<UndoRedoResult> {
    return this.bridge.invoke("undo", { handle });
  }

  redo(handle: ProjectHandle): Promise<UndoRedoResult> {
    return this.bridge.invoke("redo", { handle });
  }

  historyState(handle: ProjectHandle): Promise<HistoryState> {
    return this.bridge.invoke("historyState", { handle });
  }

  createCheckpoint(handle: ProjectHandle, name: string): Promise<number> {
    return this.bridge.invoke("createCheckpoint", { handle, name });
  }

  recoveryReport(handle: ProjectHandle): Promise<RecoveryReport | null> {
    return this.bridge.invoke("recoveryReport", { handle });
  }

  executeFit(request: PreparedFitRequest, options: { signal?: AbortSignal; onProgress?: (fraction: number) => void } = {}): Promise<FitExecutionResult> {
    if (options.signal?.aborted) return Promise.reject(new Error("Ajuste cancelado."));
    options.onProgress?.(0.05);
    if (!this.bridge.executeFit) return Promise.reject(new Error("A ponte Tauri não oferece transporte binário para ajuste."));
    options.onProgress?.(0.4);
    const fit = this.bridge.executeFit(encodeNativeFitRequest(request), options.signal);
    return fit.then((bytes) => {
      if (options.signal?.aborted) throw new Error("Ajuste cancelado.");
      options.onProgress?.(1);
      return decodeNativeFitResult(bytes, request);
    }).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      if (options.signal?.aborted || message.includes("cancelled")) throw new FitError("cancelled", "Ajuste cancelado pelo usuário.");
      if (message.includes("sidecar") || message.includes("PFR2")) throw new FitError("engine-unavailable", message);
      throw new FitError("engine-failed", message);
    });
  }
}
