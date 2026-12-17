// A ponte PlotFastHost — interface desacoplada entre a interface e o runtime.
//
// Ninguém acima dela sabe se o runtime é Tauri, navegador ou (futuro) Electron
// — é a materialização da decisão 24.6 / ADR-0001 ("se um critério crítico
// falhar, o Electron assume trocando apenas a ponte"). O webview NUNCA chama
// `invoke` nem fala SQL: só estes métodos (requirements.md R2).
//
// Implementações nesta Tarefa 3: `BrowserHost` (em memória, testes/versão leve).
// `TauriHost` (contra o núcleo Rust) entra na Tarefa 7.

import type {
  DatasetCellEdit,
  DatasetColumn,
  ImportChunkStream,
  ImportTextDatasetCommand,
  ImportTextDatasetSession,
  LocalTextImportFile,
  ProjectHandle,
  ProjectTree,
} from "./model.js";
import type { FitExecutionResult, PreparedFitRequest } from "@plotfast/fit";

export type { ImportChunkStream, ImportTextDatasetCommand, ImportTextDatasetSession } from "./model.js";
export type { LocalTextImportFile } from "./model.js";

// --- Comandos mínimos de prova (design.md §6) -----------------------------
//
// Conjunto pequeno, já presente no modelo e reversível de forma óbvia, só para
// provar o ciclo aplicar/desfazer/refazer de ponta a ponta. Os comandos de
// domínio reais (importar dataset, editar células, aplicar passo, criar figura)
// entram nas tarefas F1 seguintes, reusando `applyCommand`.

export interface AddSampleCommand {
  kind: "AddSample";
  id: string;
  name: string;
  formula?: string;
}

export interface RenameSampleCommand {
  kind: "RenameSample";
  id: string;
  from: string;
  to: string;
}

export interface SetStepEnabledCommand {
  kind: "SetStepEnabled";
  stepId: string;
  enabled: boolean;
}

/** Replaces a figure document with an exact expected-before value for undo. */
export interface SetFigureSpecCommand {
  kind: "SetFigureSpec";
  id: string;
  from: string | null;
  to: string | null;
}

export interface EditDatasetCellsCommand {
  kind: "EditDatasetCells";
  datasetId: string;
  edits: DatasetCellEdit[];
}

export interface SetDatasetColumnsCommand {
  kind: "SetDatasetColumns";
  datasetId: string;
  from: DatasetColumn[];
  to: DatasetColumn[];
}

export interface SetFormulaColumnCommand {
  kind: "SetFormulaColumn";
  datasetId: string;
  fromColumns: DatasetColumn[];
  toColumns: DatasetColumn[];
  edits: DatasetCellEdit[];
}

/** União discriminada dos comandos desta spec (cresce por tarefa). */
export type Command =
  | AddSampleCommand
  | RenameSampleCommand
  | SetStepEnabledCommand
  | SetFigureSpecCommand
  | ImportTextDatasetCommand
  | EditDatasetCellsCommand
  | SetDatasetColumnsCommand
  | SetFormulaColumnCommand;

// --- DTOs de resultado -----------------------------------------------------

export interface OpenResult {
  handle: ProjectHandle;
  tree: ProjectTree;
  /** Tempo medido "open → árvore pronta", em ms (medição real do núcleo). */
  openMs: number;
  /** Projeto aberto em somente leitura (ex.: `user_version` maior — R3.4). */
  readOnly: boolean;
}

export interface CommandResult {
  /** Posição do histórico após aplicar (nº de comandos ativos, 1-based). */
  historyPosition: number;
  /** `seq` do comando gravado em `history`. */
  seq: number;
}

export interface UndoRedoResult {
  /** `true` se havia o que desfazer/refazer; `false` se a pilha estava no fim. */
  applied: boolean;
  historyPosition: number;
}

/** Estado do histórico (posição + o que é possível) para a UI de desfazer. */
export interface HistoryState {
  /** Nº de comandos ativos (abaixo do cursor, inclusive). */
  position: number;
  /** Total de comandos no log (ativos + desfeitos ainda refazíveis). */
  length: number;
  canUndo: boolean;
  canRedo: boolean;
  /** Pontos de controle nomeados, por `seq` (Seção 5; `checkpoint_mark`). */
  checkpoints: { name: string; seq: number }[];
}

/** Relatório de recuperação após abertura suja (R6); `null` em abertura limpa. */
export interface RecoveryReport {
  integrityOk: boolean;
  historyCount: number;
  lastCommittedSeq: number | null;
  message: string;
}

/** SVG export payload and exactly one output-sizing mode (pixel pair or DPI). */
export type PngExportRequest = Readonly<{
  svg: string;
  width: number;
  height: number;
  dpi?: never;
}> | Readonly<{
  svg: string;
  width?: never;
  height?: never;
  dpi: number;
}>;

/** Narrow binary export boundary implemented by Tauri and isolated host fakes. */
export interface PngExportHost {
  exportPng(request: PngExportRequest): Promise<Uint8Array>;
  saveExportFile?(format: "png" | "svg", bytes: Uint8Array): Promise<string | null>;
}

// --- Erros tipados da abertura (R3.3) --------------------------------------

export type OpenErrorCode = "NotPlotfast" | "IntegrityFailed" | "SchemaTooNew";

export class PlotFastHostError extends Error {
  constructor(
    readonly code: OpenErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PlotFastHostError";
  }
}

// --- A interface -----------------------------------------------------------

export interface PlotFastHost {
  /** True when the host offers a native file dialog. */
  readonly nativeFileDialog: boolean;
  chooseProjectFile(): Promise<string | null>;
  chooseNewProjectPath(): Promise<string | null>;
  createProject(path: string): Promise<OpenResult>;
  chooseTextImportFile(): Promise<LocalTextImportFile | null>;
  readTextImportFile(path: string): Promise<LocalTextImportFile>;

  // Ciclo de vida (conexão quente no núcleo; o handle identifica o projeto).
  openProject(path: string): Promise<OpenResult>;
  closeProject(handle: ProjectHandle): Promise<void>;
  projectTree(handle: ProjectHandle): Promise<ProjectTree>;
  figureSpec(handle: ProjectHandle, figureId: string): Promise<string | null>;

  // Dados sob demanda (binário, nunca JSON de números — Seção 4).
  readChunk(
    handle: ProjectHandle,
    datasetId: string,
    chunkIndex: number,
  ): Promise<ArrayBuffer>;
  datasetCellEdits(handle: ProjectHandle, datasetId: string): Promise<DatasetCellEdit[]>;
  datasetChunkRowCounts(handle: ProjectHandle, datasetId: string): Promise<number[]>;

  /** Prepare a local, temporary import; its bytes are sent as raw IPC chunks. */
  beginTextImport(handle: ProjectHandle, session: ImportTextDatasetSession): Promise<void>;
  writeImportChunk(
    handle: ProjectHandle,
    sessionId: string,
    stream: ImportChunkStream,
    chunkIndex: number,
    offset: number,
    bytes: ArrayBuffer,
  ): Promise<void>;
  abortTextImport(handle: ProjectHandle, sessionId: string): Promise<void>;

  // Mutação reversível (uma transação; grava history com inverso).
  applyCommand(handle: ProjectHandle, cmd: Command): Promise<CommandResult>;
  undo(handle: ProjectHandle): Promise<UndoRedoResult>;
  redo(handle: ProjectHandle): Promise<UndoRedoResult>;
  historyState(handle: ProjectHandle): Promise<HistoryState>;
  createCheckpoint(handle: ProjectHandle, name: string): Promise<number>;

  // Recuperação.
  recoveryReport(handle: ProjectHandle): Promise<RecoveryReport | null>;

  /** Run a prepared numerical fit without JSON-serializing scientific arrays. */
  executeFit(request: PreparedFitRequest, options?: { signal?: AbortSignal; onProgress?: (fraction: number) => void }): Promise<FitExecutionResult>;
}
