// @plotfast/core — modelo de dados .plotfast + ponte PlotFastHost (lado TS).
//
// Tarefa 3 (F1-1): a interface PlotFastHost, os tipos do modelo, o BrowserHost
// (em memória), TauriHost e a bateria compartilhada de teste de contrato.

/** `application_id` do arquivo `.plotfast` — "PLFT" em ASCII (0x504C4654). */
export const PLOTFAST_APPLICATION_ID = 0x504c_4654;

/** Versão do esquema de produção do `.plotfast` (`user_version`). */
export const PLOTFAST_SCHEMA_VERSION = 3;

/** Extensões de arquivo do projeto e dos artefatos (Seção 5). */
export const PLOTFAST_EXTENSIONS = {
  project: ".plotfast",
  recipe: ".plotfast-recipe.json",
  preset: ".plotfast-preset.json",
  module: ".plotfast-module",
} as const;

export type {
  DatasetColumn,
  DatasetColumnType,
  DatasetColumnRole,
  DatasetCellEdit,
  DecimalSeparator,
  ImportChunkStream,
  ImportTextDatasetCommand,
  ImportTextDatasetSession,
  LocalTextImportFile,
  MeasurementNode,
  ProjectHandle,
  ProjectTree,
  SampleNode,
  TextDelimiter,
  TextEncoding,
  TextImportOptions,
} from "./model.js";

export type {
  AddSampleCommand,
  Command,
  CommandResult,
  HistoryState,
  OpenErrorCode,
  OpenResult,
  PlotFastHost,
  PngExportHost,
  PngExportRequest,
  RecoveryReport,
  RenameSampleCommand,
  SetStepEnabledCommand,
  SetFigureSpecCommand,
  EditDatasetCellsCommand,
  SetDatasetColumnsCommand,
  SetFormulaColumnCommand,
  UndoRedoResult,
} from "./host.js";
export { PlotFastHostError } from "./host.js";

export { BrowserHost } from "./browser-host.js";
export type { BrowserProjectSeed } from "./browser-host.js";
export { TauriHost } from "./tauri-host.js";
export type { TauriBridge } from "./tauri-host.js";

export { runHostContract } from "./contract.js";
export type { ContractSeed, HostFixture, TestApi } from "./contract.js";

export { DATASET_CHUNK_BYTES, DATASET_CHUNK_FORMAT_VERSION, prepareTextImport } from "./text-import.js";
export { createManualDataset } from "./manual-dataset.js";
export { applyDatasetCellEditsToChunk, decodeDatasetChunk } from "./dataset-chunk.js";
export type { DecodedDatasetChunk } from "./dataset-chunk.js";
export { compileFormula, evaluateFormula, evaluateFormulaGraph, formulaOrder, formulaUnitWarning, FORMULA_LIMITS, FORMULA_VERSION, FORMULA_NAN_SENTINEL, FormulaSyntaxError } from "./formula.js";
export type { CompiledFormula, FormulaColumnDefinition, FormulaColumnInput, FormulaDiagnostic, FormulaEvaluation, FormulaNode } from "./formula.js";
export { descriptiveStatistics, describeValues, QUANTILE_METHOD } from "./statistics.js";
export type { DescriptiveStatistics, DetailedStatistics } from "./statistics.js";
export type { PreparedTextImport, TextImportError, TextImportSettings } from "./text-import.js";
