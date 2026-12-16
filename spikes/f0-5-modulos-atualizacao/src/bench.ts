// bench.ts — medição automática do Spike F0-5 na janela real (WebView2), Tarefa 10.
//
// Roda sem gesto manual quando o backend sinaliza `PLOTFAST_AUTOBENCH`
// (comando `bench_requested`). Exercita, pela ponte `PlotFastHost` e pelo
// protocolo próprio, o fluxo COMPLETO na janela Tauri:
//   1. list_modules (GET + ETag + assinatura);
//   2. install_module (etapas: SHA-256 + assinatura + ZIP seguro + ativa);
//   3. carregar o módulo por import() da URL do protocolo e rodar "hello"
//      — o round-trip VIVO sem reiniciar (Tarefa 7);
//   4. revert_module (sem baixar);
//   5. check_app_update (fallback de endpoint + comparador não rebaixa).
// Grava o resultado por `save_bench`, espelhando F0-3/F0-4.

import { invoke } from "@tauri-apps/api/core";
import { PlotFastHost } from "./moduleHost";
import { loadModule } from "./moduleLoader";

export interface BenchResult {
  userAgent: string;
  // list
  listMs: number;
  listCount: number;
  listCompatible: boolean;
  // install
  installMs: number;
  installStage: string;
  installReadonly: boolean;
  // carregar sem reiniciar (round-trip do import)
  loadMs: number;
  helloLog: string;
  loadedWithoutRestart: boolean;
  // revert
  revertMs: number;
  revertVersion: string;
  // check app update
  checkMs: number;
  updateAvailable: boolean;
  updateNewVersion: string | null;
  timestamp: string;
}

export async function runBench(): Promise<BenchResult> {
  const [, , moduleId] = await PlotFastHost.benchPrepare();

  // 1. list
  let t = performance.now();
  const modules = await PlotFastHost.listModules();
  const listMs = performance.now() - t;
  const entry = modules.find((m) => m.id === moduleId);

  // 2. install (duas vezes: a 2ª move a ativa p/ `previous`, habilitando revert)
  t = performance.now();
  const inst = await PlotFastHost.installModule(moduleId);
  const installMs = performance.now() - t;
  await PlotFastHost.installModule(moduleId); // popula a versão anterior

  // 3. carregar por import() (protocolo próprio) e rodar "hello" — sem reiniciar
  t = performance.now();
  const loaded = await loadModule(moduleId);
  const hello = loaded.commands.get("plotfast.spike.hello");
  if (hello) hello();
  const loadMs = performance.now() - t;
  const helloLog = loaded.logs.join("\n");

  // 4. revert
  t = performance.now();
  const rev = await PlotFastHost.revertModule(moduleId);
  const revertMs = performance.now() - t;

  // 5. check app update
  t = performance.now();
  const upd = await PlotFastHost.checkAppUpdate();
  const checkMs = performance.now() - t;

  return {
    userAgent: navigator.userAgent,
    listMs: Math.round(listMs * 100) / 100,
    listCount: modules.length,
    listCompatible: entry?.compatible ?? false,
    installMs: Math.round(installMs * 100) / 100,
    installStage: inst.stage,
    installReadonly: false, // confirmado no harness headless; a ponte não lê perms
    loadMs: Math.round(loadMs * 100) / 100,
    helloLog,
    loadedWithoutRestart: loaded.commands.has("plotfast.spike.hello"),
    revertMs: Math.round(revertMs * 100) / 100,
    revertVersion: rev.version,
    checkMs: Math.round(checkMs * 100) / 100,
    updateAvailable: upd.available,
    updateNewVersion: upd.newVersion,
    timestamp: new Date().toISOString(),
  };
}

let handled = false;
export async function maybeAutoBench(onLog: (msg: string) => void): Promise<BenchResult | null> {
  // Guarda síncrona: o React StrictMode monta o efeito 2x em dev.
  if (handled) return null;
  handled = true;
  const requested = await invoke<boolean>("bench_requested").catch(() => false);
  if (!requested) {
    handled = false;
    return null;
  }
  onLog("autobench em curso…");
  try {
    const result = await runBench();
    const path = await invoke<string>("save_bench", {
      name: "webview2",
      json: JSON.stringify(result, null, 2),
    });
    onLog(`autobench gravado em ${path}`);
    return result;
  } catch (e) {
    await invoke("save_bench", {
      name: "webview2-error",
      json: JSON.stringify({ error: String(e), stack: (e as Error)?.stack ?? null }, null, 2),
    }).catch(() => {});
    onLog(`autobench falhou: ${String(e)}`);
    throw e;
  }
}
