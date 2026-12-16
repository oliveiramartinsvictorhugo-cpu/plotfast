// @plotfast/core — modelo de dados .plotfast + ponte PlotFastHost (lado TS).
//
// Tarefa 3 (F1-1): a interface PlotFastHost, os tipos do modelo, o BrowserHost
// (em memória) e a bateria de teste de contrato. O TauriHost (contra o núcleo
// Rust) entra na Tarefa 7; a persistência SQLite, nas Tarefas 5–8.

/** `application_id` do arquivo `.plotfast` — "PLFT" em ASCII (0x504C4654). */
export const PLOTFAST_APPLICATION_ID = 0x504c_4654;

/** Versão do esquema de produção do `.plotfast` (`user_version`). */
export const PLOTFAST_SCHEMA_VERSION = 1;

/** Extensões de arquivo do projeto e dos artefatos (Seção 5). */
export const PLOTFAST_EXTENSIONS = {
  project: ".plotfast",
  recipe: ".plotfast-recipe.json",
  preset: ".plotfast-preset.json",
  module: ".plotfast-module",
} as const;

export type {
  MeasurementNode,
  ProjectHandle,
  ProjectTree,
  SampleNode,
} from "./model.js";

export type {
  AddSampleCommand,
  Command,
  CommandResult,
  HistoryState,
  OpenErrorCode,
  OpenResult,
  PlotFastHost,
  RecoveryReport,
  RenameSampleCommand,
  SetStepEnabledCommand,
  UndoRedoResult,
} from "./host.js";
export { PlotFastHostError } from "./host.js";

export { BrowserHost } from "./browser-host.js";
export type { BrowserProjectSeed } from "./browser-host.js";

export { runHostContract } from "./contract.js";
export type { ContractSeed, HostFixture, TestApi } from "./contract.js";
