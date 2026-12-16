// @plotfast/sdk — SDK de módulos .plotfast-module (api 1).
//
// Tarefa 2 (F1-1): esqueleto compilável. O contrato do módulo, o registro e a
// assinatura entram nas tarefas de módulos (Seção 6). A dependência de
// @plotfast/core demonstra o link cruzado do workspace (referência do TS).

import { PLOTFAST_SCHEMA_VERSION } from "@plotfast/core";

/** Versão da API de módulos (`api`), fixada em 1 para a primeira versão. */
export const MODULE_API_VERSION = 1 as const;

/** Versão do esquema `.plotfast` que esta API de módulos pressupõe. */
export const TARGET_SCHEMA_VERSION = PLOTFAST_SCHEMA_VERSION;
