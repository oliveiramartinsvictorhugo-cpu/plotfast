// moduleHost.ts — ponte TS (PlotFastHost) para o núcleo Rust do Spike F0-5.
//
// O webview nunca baixa, confere assinatura ou mexe no disco direto: chama
// estes comandos, que o núcleo Rust atende (cliente do registro, instalador em
// etapas, atualizador do app). Nesta Tarefa 2 os comandos são STUBS explícitos
// (retornam `unimplemented`), com o contrato de tipos já fixado para as Tarefas
// 5–8. A atualização do app usa `tauri-plugin-updater`; o wrapper `checkAppUpdate`
// expõe o que o núcleo decide (comparar versão, não rebaixar) e a instalação
// passa pelo plugin (`@tauri-apps/plugin-updater`) com aceite do usuário.

import { invoke } from "@tauri-apps/api/core";

/** Entrada de módulo vinda do `registry.json` (assinado). */
export interface ModuleEntry {
  id: string;
  name: string;
  version: string;
  /** Faixa SemVer de versões do app com que o módulo funciona. */
  enginesPlotfast: string;
  url: string;
  sha256: string;
  sizeBytes: number;
  /** Já instalado nesta versão? (preenchido pelo núcleo) */
  installed: boolean;
  /** Oferecível? false quando `engines.plotfast` não cobre o app (filtro). */
  compatible: boolean;
}

/** Estado da instalação em etapas (Tarefa 6). */
export type InstallStage =
  | "downloaded"
  | "sha256-checked"
  | "signature-checked"
  | "unpacked"
  | "manifest-validated"
  | "activated"
  | "quarantined";

export interface InstallResult {
  id: string;
  version: string;
  /** Até onde chegou; `quarantined` indica falha de hash/assinatura/manifest. */
  stage: InstallStage;
  /** Mensagem clara quando o pacote vai para quarentena. */
  message: string;
  /** Versão anterior preservada no disco (para reverter), se houver. */
  previousVersion: string | null;
}

/** Resultado da verificação de atualização do app (lido do `latest.json`). */
export interface AppUpdateInfo {
  /** Há uma versão maior e assinada disponível? (comparador não rebaixa) */
  available: boolean;
  currentVersion: string;
  /** Versão oferecida, quando `available`. */
  newVersion: string | null;
  notes: string | null;
  sizeBytes: number | null;
}

/** Ponte fina para o núcleo Rust. Uma instância por aplicação. */
export const PlotFastHost = {
  /** Teste de ponte: deve devolver "pong". */
  ping(): Promise<string> {
    return invoke<string>("ping");
  },

  /**
   * Baixa o `registry.json` (ETag), valida a assinatura com a chave pública de
   * módulos e devolve a lista, já marcando compatibilidade (`engines.plotfast`)
   * contra a versão do app. Sem API do GitHub (Tarefa 5).
   */
  listModules(): Promise<ModuleEntry[]> {
    return invoke<ModuleEntry[]>("list_modules");
  },

  /**
   * Instala um módulo em etapas: baixa → SHA-256 → assinatura → desempacota →
   * valida manifest/engines → ativa. Falha em qualquer etapa → quarentena, sem
   * ativar (Tarefa 6).
   */
  installModule(id: string): Promise<InstallResult> {
    return invoke<InstallResult>("install_module", { id });
  },

  /** Atualiza um módulo já instalado para a versão do registro (Tarefa 6). */
  updateModule(id: string): Promise<InstallResult> {
    return invoke<InstallResult>("update_module", { id });
  },

  /** Reverte para a versão anterior guardada no disco, sem baixar (Tarefa 6). */
  revertModule(id: string): Promise<InstallResult> {
    return invoke<InstallResult>("revert_module", { id });
  },

  /**
   * URL do protocolo próprio (`plotfast-module://…` / `http://plotfast-module.localhost/…`)
   * para um arquivo do módulo instalado. O webview faz `import()` dessa URL e
   * carrega o código **sem reiniciar** o app (Tarefa 7).
   */
  moduleUrl(id: string, file: string): Promise<string> {
    return invoke<string>("module_url", { id, file });
  },

  /**
   * Verifica a atualização do app pelo `latest.json` (endpoints [domínio, Pages]),
   * validando o arquivo inteiro e a assinatura obrigatória; o comparador não
   * rebaixa. Devolve o que mostrar ao usuário antes de instalar (Tarefa 8).
   */
  checkAppUpdate(): Promise<AppUpdateInfo> {
    return invoke<AppUpdateInfo>("check_app_update");
  },

  /**
   * Instala a atualização do app **com o aceite do usuário** (Tarefa 8). O
   * download/instalação em si passam pelo `tauri-plugin-updater`; este comando
   * guarda o ponto de decisão do núcleo (ex.: salvar projeto antes de fechar).
   */
  applyAppUpdate(): Promise<void> {
    return invoke<void>("apply_app_update");
  },

  /**
   * Autobench (Tarefa 10): prepara o servidor estático em processo e as variáveis
   * de ambiente; devolve `[registryUrl, updateEndpoint, moduleId]`.
   */
  benchPrepare(): Promise<[string, string, string]> {
    return invoke<[string, string, string]>("bench_prepare");
  },
};
