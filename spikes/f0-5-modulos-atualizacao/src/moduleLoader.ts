// moduleLoader.ts — carrega o código de um módulo instalado SEM reiniciar o app
// (Tarefa 7). O webview faz `import()` da URL do protocolo próprio servido pelo
// núcleo; o módulo expõe `activate(ctx)`, que registra comandos no SDK mínimo.
//
// Isto prova o invariante da Seção 6 ("Sem reiniciar"): instalar/ativar um módulo
// e executar o comando "hello" acontece na mesma sessão, sem recarregar a janela.

import { PlotFastHost } from "./moduleHost";

/** SDK mínimo exposto ao módulo (só o necessário para o spike). */
export interface ModuleContext {
  registerCommand(id: string, run: () => void): void;
  info(msg: string): void;
}

/** Módulo carregado: comandos registrados + log do que o módulo emitiu. */
export interface LoadedModule {
  commands: Map<string, () => void>;
  logs: string[];
}

/**
 * Carrega `main.js` do módulo instalado via protocolo próprio e chama
 * `activate(ctx)`. Retorna os comandos registrados e os logs — tudo sem
 * reiniciar. O comentário `@vite-ignore` no import dinâmico evita que o Vite
 * tente resolver a URL em tempo de build.
 */
export async function loadModule(id: string, entry = "main.js"): Promise<LoadedModule> {
  const url = await PlotFastHost.moduleUrl(id, entry);
  const loaded: LoadedModule = { commands: new Map(), logs: [] };
  const ctx: ModuleContext = {
    registerCommand: (cmdId, run) => loaded.commands.set(cmdId, run),
    info: (msg) => loaded.logs.push(msg),
  };
  const mod = await import(/* @vite-ignore */ url);
  if (typeof mod.activate !== "function") {
    throw new Error("módulo sem export activate(ctx)");
  }
  mod.activate(ctx);
  return loaded;
}
