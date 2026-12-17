// Implementação da ponte PlotFastHost para o runtime Tauri.
import { Channel, invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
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
import type { LocalTextImportFile, ProjectHandle, ProjectTree } from "./model.js";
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
  selectProjectPath?(): Promise<string | null>;
  selectNewProjectPath?(): Promise<string | null>;
  selectImportPath?(): Promise<string | null>;
  readImportFile?(path: string): Promise<Uint8Array>;
  executeFit?(payload: Uint8Array, signal?: AbortSignal): Promise<Uint8Array>;
  saveExportFile?(format: "png" | "svg", bytes: Uint8Array): Promise<string | null>;
}

export function collectChannelBytes(
  command: string,
  invokeTransfer: (onChunk: (chunk: ArrayBuffer) => void) => Promise<number>,
): Promise<Uint8Array> {
  return new Promise<Uint8Array>((resolve, reject) => {
    const chunks: ArrayBuffer[] = [];
    let receivedBytes = 0;
    let expectedBytes: number | null = null;
    let settled = false;
    const finish = (): void => {
      if (settled || expectedBytes === null) return;
      if (receivedBytes > expectedBytes) {
        settled = true;
        reject(new Error(`O comando ${command} transmitiu mais bytes que o declarado.`));
        return;
      }
      if (receivedBytes !== expectedBytes) return;
      const output = new Uint8Array(expectedBytes);
      let offset = 0;
      for (const chunk of chunks) {
        output.set(new Uint8Array(chunk), offset);
        offset += chunk.byteLength;
      }
      settled = true;
      resolve(output);
    };
    const onChunk = (chunk: ArrayBuffer): void => {
      if (settled) return;
      chunks.push(chunk);
      receivedBytes += chunk.byteLength;
      finish();
    };
    void invokeTransfer(onChunk)
      .then((byteCount) => {
        if (!Number.isSafeInteger(byteCount) || byteCount < 0) {
          settled = true;
          reject(new Error(`O comando ${command} retornou um tamanho de transferência inválido.`));
          return;
        }
        expectedBytes = byteCount;
        finish();
      })
      .catch((error: unknown) => {
        if (settled) return;
        settled = true;
        reject(error);
      });
  });
}

function invokeBytesWithChannel(
  command: string,
  args: Record<string, unknown>,
  channelName: string,
): Promise<Uint8Array> {
  return collectChannelBytes(command, (receiveChunk) => {
    const channel = new Channel<ArrayBuffer>();
    channel.onmessage = receiveChunk;
    return invoke<number>(command, { ...args, [channelName]: channel });
  });
}

const tauriBridge: TauriBridge = {
  invoke: <T>(command: string, args?: Record<string, unknown>) => invoke<T>(command, args),
  readChunk: ({ handle, datasetId, chunkIndex }) => invokeBytesWithChannel(
    "read_chunk", { handle, datasetId, chunkIndex }, "onChunk",
  ).then((bytes) => bytes.buffer as ArrayBuffer),
  exportPng: (request) => invokeBytesWithChannel("export_png", { ...request }, "onPng"),
  invokeRaw: (command, payload) => invoke<void>(command, payload),
  selectProjectPath: async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "Projeto PlotFast", extensions: ["plotfast"] }],
    });
    return typeof selected === "string" ? selected : null;
  },
  selectNewProjectPath: async () => {
    const selected = await save({
      defaultPath: "Novo projeto.plotfast",
      filters: [{ name: "Projeto PlotFast", extensions: ["plotfast"] }],
    });
    if (selected === null) return null;
    return selected.toLowerCase().endsWith(".plotfast") ? selected : `${selected}.plotfast`;
  },
  selectImportPath: async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "Dados tabulares", extensions: ["csv", "tsv", "txt"] }],
    });
    return typeof selected === "string" ? selected : null;
  },
  readImportFile: (path) => invokeBytesWithChannel("read_import_file", { path }, "onChunk"),
  saveExportFile: async (format, bytes) => {
    const path = await save({ defaultPath: `Figura PlotFast.${format}`, filters: [{ name: format.toUpperCase(), extensions: [format] }] });
    if (path === null) return null;
    const destination = path.toLowerCase().endsWith(`.${format}`) ? path : `${path}.${format}`;
    await invoke("save_export_file", { path: destination, format, bytes: Array.from(bytes) });
    return destination;
  },
  executeFit: (payload, signal) => {
    const cancel = () => { void invoke<boolean>("cancel_fit"); };
    signal?.addEventListener("abort", cancel, { once: true });
    return invoke<ArrayBuffer>("execute_fit", payload as unknown as Record<string, unknown>)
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
  readonly nativeFileDialog = true;

  constructor(private readonly bridge: TauriBridge = tauriBridge) {}

  chooseProjectFile(): Promise<string | null> {
    if (!this.bridge.selectProjectPath) return Promise.reject(new Error("O seletor de projetos não está configurado."));
    return this.bridge.selectProjectPath();
  }

  chooseNewProjectPath(): Promise<string | null> {
    if (!this.bridge.selectNewProjectPath) return Promise.reject(new Error("O seletor de destino não está configurado."));
    return this.bridge.selectNewProjectPath();
  }

  createProject(path: string): Promise<OpenResult> {
    return this.bridge.invoke("create_project", { path });
  }

  async chooseTextImportFile(): Promise<LocalTextImportFile | null> {
    if (!this.bridge.selectImportPath) throw new Error("O diálogo de arquivos não está configurado.");
    const path = await this.bridge.selectImportPath();
    return path === null ? null : this.readTextImportFile(path);
  }

  async readTextImportFile(path: string): Promise<LocalTextImportFile> {
    if (!this.bridge.readImportFile) throw new Error("A leitura binária de arquivos locais não está configurada.");
    const name = path.split(/[\\/]/).filter(Boolean).at(-1) || "dados.txt";
    return { name, path, bytes: await this.bridge.readImportFile(path) };
  }

  async openProject(path: string): Promise<OpenResult> {
    try {
      return await this.bridge.invoke<OpenResult>("open_project", { path });
    } catch (error) {
      return mapOpenError(error);
    }
  }

  closeProject(handle: ProjectHandle): Promise<void> {
    return this.bridge.invoke("close_project", { handle });
  }

  projectTree(handle: ProjectHandle): Promise<ProjectTree> {
    return this.bridge.invoke("project_tree", { handle });
  }

  figureSpec(handle: ProjectHandle, figureId: string): Promise<string | null> {
    return this.bridge.invoke("figure_spec", { handle, figureId });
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
    return this.bridge.invoke("dataset_cell_edits", { handle, datasetId });
  }

  datasetChunkRowCounts(handle: ProjectHandle, datasetId: string): Promise<number[]> {
    return this.bridge.invoke("dataset_chunk_row_counts", { handle, datasetId });
  }

  beginTextImport(handle: ProjectHandle, session: ImportTextDatasetSession): Promise<void> {
    return this.bridge.invoke("begin_text_import", { handle, session });
  }

  writeImportChunk(
    handle: ProjectHandle,
    sessionId: string,
    stream: ImportChunkStream,
    chunkIndex: number,
    offset: number,
    bytes: ArrayBuffer,
  ): Promise<void> {
    return this.bridge.invokeRaw("write_import_chunk", encodeImportChunkPayload(
      handle, sessionId, stream, chunkIndex, offset, bytes,
    ));
  }

  abortTextImport(handle: ProjectHandle, sessionId: string): Promise<void> {
    return this.bridge.invoke("abort_text_import", { handle, sessionId });
  }

  exportPng(request: PngExportRequest): Promise<Uint8Array> {
    return this.bridge.exportPng(request);
  }

  saveExportFile(format: "png" | "svg", bytes: Uint8Array): Promise<string | null> {
    if (!this.bridge.saveExportFile) return Promise.reject(new Error("O diálogo de exportação não está configurado."));
    return this.bridge.saveExportFile(format, bytes);
  }

  applyCommand(handle: ProjectHandle, cmd: Command): Promise<CommandResult> {
    return this.bridge.invoke("apply_command", { handle, cmd });
  }

  undo(handle: ProjectHandle): Promise<UndoRedoResult> {
    return this.bridge.invoke("undo", { handle });
  }

  redo(handle: ProjectHandle): Promise<UndoRedoResult> {
    return this.bridge.invoke("redo", { handle });
  }

  historyState(handle: ProjectHandle): Promise<HistoryState> {
    return this.bridge.invoke("history_state", { handle });
  }

  createCheckpoint(handle: ProjectHandle, name: string): Promise<number> {
    return this.bridge.invoke("create_checkpoint", { handle, name });
  }

  recoveryReport(handle: ProjectHandle): Promise<RecoveryReport | null> {
    return this.bridge.invoke("recovery_report", { handle });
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
