// BrowserHost — implementação em memória do PlotFastHost (design.md §3.3, opção
// 2: backend puro TS, sem WASM/SQLite).
//
// Valida o CONTRATO lógico (ordem de desfazer/refazer, truncamento do redo,
// igualdade de estado por serialização, erros de abertura, árvore de
// metadados). A semântica SQLite/WAL/recuperação NÃO é exercitada aqui — fica
// no TauriHost e nos testes nativos do núcleo (Tarefas 5–8). Serve ao Vitest e
// à "versão leve" de navegador (ADR-0001).

import type {
  ImportChunkStream,
  ImportTextDatasetCommand,
  ImportTextDatasetSession,
  MeasurementNode,
  ProjectHandle,
  ProjectTree,
  SampleNode,
} from "./model.js";
import type { FitExecutionResult, PreparedFitRequest } from "@plotfast/fit";
import { applyDatasetCellEditsToChunk } from "./dataset-chunk.js";
import {
  type Command,
  type CommandResult,
  type HistoryState,
  type OpenResult,
  type PlotFastHost,
  PlotFastHostError,
  type RecoveryReport,
  type UndoRedoResult,
} from "./host.js";

/** Estado inicial de um projeto em memória (fixture de teste). */
export interface BrowserProjectSeed {
  /** `false` simula um arquivo que não é `.plotfast` → erro NotPlotfast. */
  applicationIdOk?: boolean;
  /** `> 1` simula esquema mais novo → abre somente leitura (SchemaTooNew). */
  userVersion?: number;
  /** `false` simula falha de integridade → erro IntegrityFailed. */
  integrityOk?: boolean;
  samples?: SeedSample[];
  looseMeasurements?: MeasurementNode[];
  /** Steps pré-existentes (para o comando SetStepEnabled, §6). */
  steps?: { id: string; enabled: boolean }[];
  /** Blocos de dataset, por `datasetId` e índice (para readChunk). */
  chunks?: Record<string, ArrayBuffer[]>;
  /** Relatório de recuperação a devolver (simula abertura suja, R6). */
  recovery?: RecoveryReport | null;
}

interface SeedSample {
  id: string;
  name: string;
  formula?: string | null;
  measurements?: MeasurementNode[];
}

const CURRENT_SCHEMA_VERSION = 3;

/**
 * Operação reversível interna. O conjunto público `Command` (host.ts) é um
 * subconjunto; `RemoveSample` existe só como inverso de `AddSample` e não é
 * exposto na interface (o webview não remove amostras por este caminho nesta
 * spec). Manter os inversos tipados evita casts.
 */
type Op = Command | { kind: "RemoveSample"; id: string } | { kind: "SetDatasetActive"; datasetId: string; active: boolean };

interface PendingTextImport {
  command: ImportTextDatasetCommand;
  rawBytes: Uint8Array;
  rawReceived: number;
  chunks: Uint8Array[];
  chunkReceived: number[];
}

interface ImportedDataset {
  command: ImportTextDatasetCommand;
  chunks: ArrayBuffer[];
  active: boolean;
}

interface HistoryEntry {
  seq: number;
  op: Op;
  inverse: Op;
}

/** Estado mutável de um projeto aberto. */
interface ProjectState {
  path: string;
  readOnly: boolean;
  samples: Map<string, SampleNode>;
  looseMeasurements: MeasurementNode[];
  steps: Map<string, boolean>;
  figures: Map<string, string>;
  chunks: Record<string, ArrayBuffer[]>;
  pendingImports: Map<string, PendingTextImport>;
  importedDatasets: Map<string, ImportedDataset>;
  archivedRawFiles: Map<string, Uint8Array>;
  /** Log imutável por `seq` crescente. */
  history: HistoryEntry[];
  /** Ponteiro undo/redo: nº de entradas ativas (0..history.length). */
  cursor: number;
  nextSeq: number;
  checkpoints: { name: string; seq: number }[];
  cellEdits: Map<string, string | null>;
  columnMetadata: Map<string, import("./model.js").DatasetColumn[]>;
  recovery: RecoveryReport | null;
}

/**
 * Host em memória. Registre projetos de teste com `seed(path, seed)` e abra-os
 * com `openProject(path)`.
 */
export class BrowserHost implements PlotFastHost {
  readonly nativeFileDialog = false;
  private readonly seeds = new Map<string, BrowserProjectSeed>();
  private readonly open = new Map<ProjectHandle, ProjectState>();
  private handleCounter = 0;

  /** Registra o estado inicial de um projeto num caminho (fixture). */
  seed(path: string, seed: BrowserProjectSeed = {}): void {
    this.seeds.set(path, seed);
  }

  async chooseTextImportFile(): Promise<null> {
    return null;
  }

  async readTextImportFile(_path: string): Promise<import("./model.js").LocalTextImportFile> {
    throw new Error("O BrowserHost não pode ler caminhos locais; use um File do navegador.");
  }

  async chooseProjectFile(): Promise<null> { return null; }

  async chooseNewProjectPath(): Promise<null> { return null; }

  async createProject(path: string): Promise<OpenResult> {
    if (this.seeds.has(path)) throw new Error("Já existe um projeto neste caminho.");
    this.seed(path);
    return this.openProject(path);
  }

  async openProject(path: string): Promise<OpenResult> {
    const seed = this.seeds.get(path);
    if (seed === undefined) {
      throw new PlotFastHostError(
        "NotPlotfast",
        `Projeto não encontrado: ${path}`,
      );
    }
    if (seed.applicationIdOk === false) {
      throw new PlotFastHostError(
        "NotPlotfast",
        "application_id não corresponde a um .plotfast",
      );
    }
    if (seed.integrityOk === false) {
      throw new PlotFastHostError("IntegrityFailed", "integrity_check falhou");
    }
    const userVersion = seed.userVersion ?? CURRENT_SCHEMA_VERSION;
    const readOnly = userVersion > CURRENT_SCHEMA_VERSION;

    const state: ProjectState = {
      path,
      readOnly,
      samples: new Map(
        (seed.samples ?? []).map((s) => [
          s.id,
          {
            id: s.id,
            name: s.name,
            formula: s.formula ?? null,
            measurements: s.measurements ?? [],
          },
        ]),
      ),
      looseMeasurements: [...(seed.looseMeasurements ?? [])],
      steps: new Map((seed.steps ?? []).map((st) => [st.id, st.enabled])),
      figures: new Map(),
      chunks: seed.chunks ?? {},
      pendingImports: new Map(),
      importedDatasets: new Map(),
      archivedRawFiles: new Map(),
      history: [],
      cursor: 0,
      nextSeq: 1,
      checkpoints: [],
      cellEdits: new Map(),
      columnMetadata: new Map(),
      recovery: seed.recovery ?? null,
    };

    const handle: ProjectHandle = `mem-${++this.handleCounter}`;
    this.open.set(handle, state);
    return { handle, tree: buildTree(state), openMs: 0, readOnly };
  }

  async closeProject(handle: ProjectHandle): Promise<void> {
    // Sem conexão real; só libera o estado (espelha o checkpoint+release do núcleo).
    this.open.delete(handle);
  }

  async projectTree(handle: ProjectHandle): Promise<ProjectTree> {
    return buildTree(this.get(handle));
  }

  async figureSpec(handle: ProjectHandle, figureId: string): Promise<string | null> {
    return this.get(handle).figures.get(figureId) ?? null;
  }

  async readChunk(
    handle: ProjectHandle,
    datasetId: string,
    chunkIndex: number,
  ): Promise<ArrayBuffer> {
    const state = this.get(handle);
    const chunk = state.chunks[datasetId]?.[chunkIndex]
      ?? state.importedDatasets.get(datasetId)?.chunks[chunkIndex];
    if (chunk === undefined) {
      throw new Error(`Bloco inexistente: ${datasetId}#${chunkIndex}`);
    }
    const columns = state.importedDatasets.get(datasetId)?.command.columns
      ?? state.columnMetadata.get(datasetId)
      ?? [...state.samples.values()].flatMap((sample) => sample.measurements).concat(state.looseMeasurements).find((item) => item.datasetId === datasetId)?.columns
      ?? [];
    if (columns.length === 0) return chunk;
    return applyDatasetCellEditsToChunk(chunk, columns, await this.datasetCellEdits(handle, datasetId), chunkIndex);
  }

  async datasetCellEdits(handle: ProjectHandle, datasetId: string): Promise<import("./model.js").DatasetCellEdit[]> {
    const state = this.get(handle);
    const prefix = `${datasetId}:`;
    return [...state.cellEdits.entries()].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => {
      const [, chunkIndex, rowIndex, ...column] = key.split(":");
      return { chunkIndex: Number(chunkIndex), rowIndex: Number(rowIndex), columnId: column.join(":"), from: null, to: value };
    });
  }

  async datasetChunkRowCounts(handle: ProjectHandle, datasetId: string): Promise<number[]> {
    const state = this.get(handle);
    const chunks = state.chunks[datasetId] ?? state.importedDatasets.get(datasetId)?.chunks;
    if (chunks === undefined) throw new Error(`Dataset inexistente: ${datasetId}`);
    return chunks.map((chunk) => new DataView(chunk).getUint32(6, true));
  }

  async beginTextImport(handle: ProjectHandle, session: ImportTextDatasetSession): Promise<void> {
    const state = this.get(handle);
    this.assertWritable(state);
    const { command } = session;
    if (state.pendingImports.has(command.sessionId) || state.importedDatasets.has(command.datasetId)) {
      throw new Error("A sessão ou o dataset de importação já existe.");
    }
    if (!Number.isSafeInteger(command.sizeBytes) || command.sizeBytes < 0 || command.sizeBytes > 0x7fff_ffff) {
      throw new Error("Tamanho de arquivo de importação inválido.");
    }
    if (session.chunkSizes.length !== command.nChunks || session.chunkSizes.some((size) =>
      !Number.isSafeInteger(size) || size <= 0 || size > 256 * 1024)) {
      throw new Error("Tamanhos dos blocos de dataset inválidos.");
    }
    state.pendingImports.set(command.sessionId, {
      command,
      rawBytes: new Uint8Array(command.sizeBytes),
      rawReceived: 0,
      chunks: session.chunkSizes.map((size) => new Uint8Array(size)),
      chunkReceived: session.chunkSizes.map(() => 0),
    });
  }

  async writeImportChunk(
    handle: ProjectHandle,
    sessionId: string,
    stream: ImportChunkStream,
    chunkIndex: number,
    offset: number,
    bytes: ArrayBuffer,
  ): Promise<void> {
    const state = this.get(handle);
    this.assertWritable(state);
    const pending = state.pendingImports.get(sessionId);
    if (pending === undefined) throw new Error("Sessão de importação inexistente.");
    const chunk = stream === "raw" ? pending.rawBytes : pending.chunks[chunkIndex];
    if (chunk === undefined) throw new Error("Bloco de dataset inexistente.");
    const received = stream === "raw" ? pending.rawReceived : pending.chunkReceived[chunkIndex]!;
    const bytesView = new Uint8Array(bytes);
    if (offset !== received || offset + bytesView.byteLength > chunk.byteLength) {
      throw new Error("Offset ou tamanho de bloco de importação inválido.");
    }
    chunk.set(bytesView, offset);
    if (stream === "raw") pending.rawReceived += bytesView.byteLength;
    else pending.chunkReceived[chunkIndex] = received + bytesView.byteLength;
  }

  async abortTextImport(handle: ProjectHandle, sessionId: string): Promise<void> {
    this.get(handle).pendingImports.delete(sessionId);
  }

  async applyCommand(
    handle: ProjectHandle,
    cmd: Command,
  ): Promise<CommandResult> {
    const state = this.get(handle);
    this.assertWritable(state);
    const inverse = applyOp(state, cmd);

    // Cursor no meio → o redo é descartado (semântica de editor; design.md §4).
    if (state.cursor < state.history.length) {
      const discarded = state.history.slice(state.cursor);
      state.history.length = state.cursor;
      const discardedSeqs = new Set(discarded.map((e) => e.seq));
      state.checkpoints = state.checkpoints.filter(
        (c) => !discardedSeqs.has(c.seq),
      );
    }

    const seq = state.nextSeq++;
    state.history.push({ seq, op: cmd, inverse });
    state.cursor = state.history.length;
    return { historyPosition: state.cursor, seq };
  }

  async undo(handle: ProjectHandle): Promise<UndoRedoResult> {
    const state = this.get(handle);
    this.assertWritable(state);
    if (state.cursor === 0) {
      return { applied: false, historyPosition: 0 };
    }
    const entry = state.history[state.cursor - 1];
    if (entry === undefined) {
      return { applied: false, historyPosition: state.cursor };
    }
    applyOp(state, entry.inverse);
    state.cursor -= 1;
    return { applied: true, historyPosition: state.cursor };
  }

  async redo(handle: ProjectHandle): Promise<UndoRedoResult> {
    const state = this.get(handle);
    this.assertWritable(state);
    if (state.cursor >= state.history.length) {
      return { applied: false, historyPosition: state.cursor };
    }
    const entry = state.history[state.cursor];
    if (entry === undefined) {
      return { applied: false, historyPosition: state.cursor };
    }
    applyOp(state, entry.op);
    state.cursor += 1;
    return { applied: true, historyPosition: state.cursor };
  }

  async historyState(handle: ProjectHandle): Promise<HistoryState> {
    const state = this.get(handle);
    return {
      position: state.cursor,
      length: state.history.length,
      canUndo: state.cursor > 0,
      canRedo: state.cursor < state.history.length,
      checkpoints: state.checkpoints.map((c) => ({ ...c })),
    };
  }

  async createCheckpoint(handle: ProjectHandle, name: string): Promise<number> {
    const state = this.get(handle);
    this.assertWritable(state);
    const seq = state.cursor === 0 ? 0 : state.history[state.cursor - 1]?.seq ?? 0;
    state.checkpoints = state.checkpoints.filter((mark) => mark.name !== name);
    state.checkpoints.push({ name, seq });
    return state.cursor;
  }

  async recoveryReport(handle: ProjectHandle): Promise<RecoveryReport | null> {
    return this.get(handle).recovery;
  }

  async executeFit(request: PreparedFitRequest, options: { signal?: AbortSignal; onProgress?: (fraction: number) => void } = {}): Promise<FitExecutionResult> {
    if (options.signal?.aborted) throw new Error("cancelled");
    options.onProgress?.(0.1);
    const x = request.x.slice();
    const y = request.y.slice();
    const params = request.params.map((parameter) => parameter.initial);
    if (request.model === "linear") {
      const slopeIndex = request.params.findIndex((parameter) => parameter.name === "slope");
      const interceptIndex = request.params.findIndex((parameter) => parameter.name === "intercept");
      const fixedSlope = request.params[slopeIndex]?.fixed ?? false;
      const fixedIntercept = request.params[interceptIndex]?.fixed ?? false;
      const mean = (values: Float64Array): number => values.reduce((sum, value) => sum + value, 0) / values.length;
      if (!fixedSlope || !fixedIntercept) {
        const mx = mean(x), my = mean(y);
        let numerator = 0, denominator = 0;
        for (let index = 0; index < x.length; index++) { numerator += (x[index]! - mx) * (y[index]! - my); denominator += (x[index]! - mx) ** 2; }
        const slope = denominator > 0 ? numerator / denominator : params[slopeIndex]!;
        if (!fixedSlope) params[slopeIndex] = Math.min(request.params[slopeIndex]!.upper, Math.max(request.params[slopeIndex]!.lower, slope));
        if (!fixedIntercept) {
          const intercept = my - params[slopeIndex]! * mx;
          params[interceptIndex] = Math.min(request.params[interceptIndex]!.upper, Math.max(request.params[interceptIndex]!.lower, intercept));
        }
      }
    }
    const fitted = Float64Array.from(x, (value) => request.model === "linear"
      ? params[0]! + params[1]! * value
      : request.model === "gaussian"
        ? params[0]! + params[1]! * Math.exp(-0.5 * ((value - params[2]!) / params[3]!) ** 2)
        : params[0]! + params[1]! * Math.exp(-value / params[2]!));
    const residuals = Float64Array.from(y, (value, index) => value - fitted[index]!);
    let rss = 0, weightedSquares = 0;
    for (let index = 0; index < residuals.length; index++) { rss += residuals[index]! ** 2; weightedSquares += (residuals[index]! * request.weights[index]!) ** 2; }
    if (options.signal?.aborted) throw new Error("cancelled");
    options.onProgress?.(1);
    return {
      x, fitted, residuals, progress: 1,
      result: {
        status: request.model === "linear" ? "converged" : "no-convergence", engine: { name: "browser-mock", version: "1" }, cost: weightedSquares / 2,
        rss, weightedRss: weightedSquares,
        diagnostics: { dof: x.length - params.filter((_value, index) => !request.params[index]!.fixed).length },
        params: request.params.map((parameter, index) => ({ name: parameter.name, value: params[index]!, fixed: parameter.fixed })),
        warnings: [
          ...(request.model === "linear" ? [] : [{ code: "no-convergence" as const, message: "O mock do BrowserHost não otimiza modelos não lineares." }]),
          { code: "uncertainty-unavailable", message: "Incertezas não são calculadas pelo executor mock do BrowserHost." },
        ],
      },
    };
  }

  // --- Auxiliar de teste --------------------------------------------------

  /**
   * Serializa o estado lógico relevante (amostras + steps + avulsas), para o
   * critério de igualdade por hash do contrato (R5.3, nível lógico). Independe
   * do histórico, da ordem de inserção e de referências.
   */
  snapshot(handle: ProjectHandle): string {
    const state = this.get(handle);
    const samples = [...state.samples.values()]
      .map((s) => ({ id: s.id, name: s.name, formula: s.formula }))
      .sort((a, b) => a.id.localeCompare(b.id));
    const steps = [...state.steps.entries()]
      .map(([id, enabled]) => ({ id, enabled }))
      .sort((a, b) => a.id.localeCompare(b.id));
    const loose = [...state.looseMeasurements]
      .map((m) => m.id)
      .sort((a, b) => a.localeCompare(b));
    return JSON.stringify({ samples, steps, loose });
  }

  // --- Internos -----------------------------------------------------------

  private get(handle: ProjectHandle): ProjectState {
    const state = this.open.get(handle);
    if (state === undefined) {
      throw new Error(`Handle de projeto inválido ou fechado: ${handle}`);
    }
    return state;
  }

  private assertWritable(state: ProjectState): void {
    if (state.readOnly) {
      throw new Error("Projeto aberto em somente leitura (esquema mais novo)");
    }
  }
}

/**
 * Aplica uma operação ao estado e devolve o seu inverso. Pura em relação ao
 * histórico (não mexe no cursor nem no log). É o coração reversível do host.
 */
function applyOp(state: ProjectState, op: Op): Op {
  switch (op.kind) {
    case "AddSample": {
      if (state.samples.has(op.id)) {
        throw new Error(`Amostra já existe: ${op.id}`);
      }
      state.samples.set(op.id, {
        id: op.id,
        name: op.name,
        formula: op.formula ?? null,
        measurements: [],
      });
      return { kind: "RemoveSample", id: op.id };
    }
    case "RemoveSample": {
      const sample = state.samples.get(op.id);
      if (sample === undefined) {
        throw new Error(`Amostra inexistente: ${op.id}`);
      }
      state.samples.delete(op.id);
      const add: Command = {
        kind: "AddSample",
        id: sample.id,
        name: sample.name,
        ...(sample.formula !== null ? { formula: sample.formula } : {}),
      };
      return add;
    }
    case "RenameSample": {
      const sample = state.samples.get(op.id);
      if (sample === undefined) {
        throw new Error(`Amostra inexistente: ${op.id}`);
      }
      if (sample.name !== op.from) {
        throw new Error(
          `Nome atual (${sample.name}) difere de 'from' (${op.from})`,
        );
      }
      sample.name = op.to;
      return { kind: "RenameSample", id: op.id, from: op.to, to: op.from };
    }
    case "SetStepEnabled": {
      if (!state.steps.has(op.stepId)) {
        throw new Error(`Step inexistente: ${op.stepId}`);
      }
      state.steps.set(op.stepId, op.enabled);
      return { kind: "SetStepEnabled", stepId: op.stepId, enabled: !op.enabled };
    }
    case "SetFigureSpec": {
      const previous = state.figures.get(op.id) ?? null;
      if (previous !== op.from) throw new Error(`FigureSpec atual divergente: ${op.id}`);
      if (op.to === null) {
        state.figures.delete(op.id);
      } else {
        const value: unknown = JSON.parse(op.to);
        if (typeof value !== "object" || value === null ||
          (value as { figureId?: unknown }).figureId !== op.id ||
          (value as { schemaVersion?: unknown }).schemaVersion !== 1) {
          throw new Error(`FigureSpec inválido: ${op.id}`);
        }
        state.figures.set(op.id, op.to);
      }
      return { kind: "SetFigureSpec", id: op.id, from: op.to, to: previous };
    }
    case "ImportTextDataset": {
      const existing = state.importedDatasets.get(op.datasetId);
      if (existing !== undefined) {
        if (existing.active) throw new Error(`Dataset já está ativo: ${op.datasetId}`);
        existing.active = true;
        return { kind: "SetDatasetActive", datasetId: op.datasetId, active: false };
      }
      const pending = state.pendingImports.get(op.sessionId);
      if (pending === undefined || pending.rawReceived !== op.sizeBytes
        || pending.chunkReceived.some((count, index) => count !== pending.chunks[index]!.byteLength)) {
        throw new Error("A transferência da importação está incompleta.");
      }
      if (JSON.stringify(pending.command) !== JSON.stringify(op)) throw new Error("Metadados da sessão divergentes.");
      const imported: ImportedDataset = {
        command: op,
        chunks: pending.chunks.map((chunk) => chunk.slice().buffer),
        active: true,
      };
      state.importedDatasets.set(op.datasetId, imported);
      state.archivedRawFiles.set(op.rawFileId, pending.rawBytes.slice());
      state.pendingImports.delete(op.sessionId);
      return { kind: "SetDatasetActive", datasetId: op.datasetId, active: false };
    }
    case "SetDatasetActive": {
      const dataset = state.importedDatasets.get(op.datasetId);
      if (dataset === undefined) throw new Error(`Dataset inexistente: ${op.datasetId}`);
      const previous = dataset.active;
      dataset.active = op.active;
      return { kind: "SetDatasetActive", datasetId: op.datasetId, active: previous };
    }
    case "EditDatasetCells": {
      const inverseEdits = op.edits.map((edit) => {
        const key = `${op.datasetId}:${edit.chunkIndex}:${edit.rowIndex}:${edit.columnId}`;
        const current = state.cellEdits.get(key) ?? null;
        if (current !== edit.from) throw new Error(`Célula divergente: ${key}`);
        if (edit.to === null) state.cellEdits.delete(key);
        else state.cellEdits.set(key, edit.to);
        return { ...edit, from: edit.to, to: current };
      });
      return { kind: "EditDatasetCells", datasetId: op.datasetId, edits: inverseEdits };
    }
    case "SetDatasetColumns": {
      const current = state.columnMetadata.get(op.datasetId)
        ?? state.importedDatasets.get(op.datasetId)?.command.columns
        ?? state.looseMeasurements.find((measurement) => measurement.datasetId === op.datasetId)?.columns
        ?? [];
      if (JSON.stringify(current) !== JSON.stringify(op.from)) throw new Error(`Cabeçalhos divergentes: ${op.datasetId}`);
      state.columnMetadata.set(op.datasetId, op.to);
      const dataset = state.importedDatasets.get(op.datasetId);
      if (dataset !== undefined) dataset.command = { ...dataset.command, columns: op.to };
      return { kind: "SetDatasetColumns", datasetId: op.datasetId, from: op.to, to: current };
    }
    case "SetFormulaColumn": {
      const current = state.columnMetadata.get(op.datasetId)
        ?? state.importedDatasets.get(op.datasetId)?.command.columns
        ?? state.looseMeasurements.find((measurement) => measurement.datasetId === op.datasetId)?.columns
        ?? [];
      if (JSON.stringify(current) !== JSON.stringify(op.fromColumns)) throw new Error(`Fórmula/cabeçalhos divergentes: ${op.datasetId}`);
      const inverseEdits = op.edits.map((edit) => {
        const key = `${op.datasetId}:${edit.chunkIndex}:${edit.rowIndex}:${edit.columnId}`;
        const currentValue = state.cellEdits.get(key) ?? null;
        if (currentValue !== edit.from) throw new Error(`Célula divergente: ${key}`);
        return { ...edit, from: edit.to, to: currentValue };
      });
      state.columnMetadata.set(op.datasetId, op.toColumns);
      const dataset = state.importedDatasets.get(op.datasetId);
      if (dataset !== undefined) dataset.command = { ...dataset.command, columns: op.toColumns };
      for (const edit of op.edits) {
        const key = `${op.datasetId}:${edit.chunkIndex}:${edit.rowIndex}:${edit.columnId}`;
        if (edit.to === null) state.cellEdits.delete(key); else state.cellEdits.set(key, edit.to);
      }
      return { kind: "SetFormulaColumn", datasetId: op.datasetId, fromColumns: op.toColumns, toColumns: current, edits: inverseEdits };
    }
  }
}

function buildTree(state: ProjectState): ProjectTree {
  const samples = [...state.samples.values()];
  const measurementCount =
    samples.reduce((n, s) => n + s.measurements.length, 0) +
    state.looseMeasurements.length +
    [...state.importedDatasets.values()].filter((dataset) => dataset.active).length;
  return {
    applicationIdOk: true,
    sampleCount: samples.length,
    measurementCount,
    samples: samples.map((s) => ({
      ...s,
      measurements: s.measurements.map((m) => ({ ...m })),
    })),
    looseMeasurements: [
      ...state.looseMeasurements.map((m) => ({ ...m })),
      ...[...state.importedDatasets.values()].filter((dataset) => dataset.active).map(({ command }) => ({
        id: command.measurementId,
        technique: "Genérica",
        instrumentProfile: null,
        acquiredAt: null,
        datasetId: command.datasetId,
        nRows: command.nRows,
        nChunks: command.nChunks,
        datasetRevision: 1,
        columns: state.columnMetadata.get(command.datasetId) ?? command.columns,
        hasInclusionMask: [...state.cellEdits.keys()].some((key) => key.startsWith(`${command.datasetId}:`) && key.endsWith(":__included__")),
      })),
    ],
  };
}
