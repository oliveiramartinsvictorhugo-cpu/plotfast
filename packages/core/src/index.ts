// @plotfast/core — modelo de dados .plotfast + ponte PlotFastHost (lado TS).
//
// Tarefa 2 (F1-1): esqueleto compilável. A interface PlotFastHost, os tipos do
// modelo (.plotfast) e os clientes entram na Tarefa 3 (design.md §3). Por ora,
// só as constantes do formato (Seção 5 do plano; ADR-0005), compartilhadas com
// o núcleo Rust (apps/desktop/src-tauri).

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
