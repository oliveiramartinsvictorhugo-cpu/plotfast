import { useEffect, useState } from "react";
import { PlotFastHost, type ModuleEntry, type AppUpdateInfo } from "./moduleHost";
import { loadModule } from "./moduleLoader";
import { maybeAutoBench } from "./bench";

// UI mínima do Spike F0-5: exercita a ponte PlotFastHost. list/install/revert e
// o carregamento do módulo pelo protocolo próprio (Tarefas 5–7) são reais; a
// atualização do app (check/apply) ainda é stub até a Tarefa 8.

type Status = { kind: "idle" | "ok" | "err"; text: string };

function App() {
  const [pong, setPong] = useState<string>("(não testado)");
  const [modules, setModules] = useState<ModuleEntry[]>([]);
  const [appUpdate, setAppUpdate] = useState<AppUpdateInfo | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle", text: "" });
  const [moduleLog, setModuleLog] = useState<string>("");

  // Testa a ponte ao abrir e, se ligado, roda o autobench (Tarefa 10).
  useEffect(() => {
    PlotFastHost.ping()
      .then(setPong)
      .catch((e) => setPong(`erro: ${String(e)}`));
    maybeAutoBench((msg) => setStatus({ kind: "idle", text: msg })).catch(() => {});
  }, []);

  async function run<T>(label: string, fn: () => Promise<T>, onOk: (v: T) => void) {
    setStatus({ kind: "idle", text: `${label}…` });
    try {
      const v = await fn();
      onOk(v);
      setStatus({ kind: "ok", text: `${label}: ok` });
    } catch (e) {
      setStatus({ kind: "err", text: `${label}: ${String(e)}` });
    }
  }

  // Tarefa 7: instala o módulo, carrega o código pelo protocolo próprio e roda
  // o comando "hello" — tudo SEM reiniciar o app.
  async function installLoadRun(id: string) {
    setStatus({ kind: "idle", text: "instalar + carregar + hello…" });
    setModuleLog("");
    try {
      await PlotFastHost.installModule(id);
      const loaded = await loadModule(id);
      const hello = loaded.commands.get("plotfast.spike.hello");
      if (!hello) throw new Error('comando "hello" não registrado pelo módulo');
      hello(); // dispara ctx.info("hello")
      setModuleLog(loaded.logs.join("\n") || "(sem log)");
      setStatus({ kind: "ok", text: "módulo carregado e hello executado SEM reiniciar" });
    } catch (e) {
      setStatus({ kind: "err", text: `carregar módulo: ${String(e)}` });
    }
  }

  return (
    <main className="wrap">
      <h1>PlotFast — Spike F0-5</h1>
      <p className="sub">Fluxo de módulos (.plotfast-module) e atualização por latest.json</p>

      <section className="card">
        <h2>Ponte</h2>
        <p>
          <code>ping()</code> → <strong>{pong}</strong>
        </p>
      </section>

      <section className="card">
        <h2>Módulos (registry.json)</h2>
        <div className="row">
          <button onClick={() => run("list_modules", () => PlotFastHost.listModules(), setModules)}>
            Listar módulos
          </button>
        </div>
        {modules.length > 0 && (
          <ul className="list">
            {modules.map((m) => (
              <li key={m.id}>
                <span className="mono">{m.id}</span> {m.version}{" "}
                {m.compatible ? "" : "(incompatível)"}
                <button
                  className="link"
                  onClick={() =>
                    run("install_module", () => PlotFastHost.installModule(m.id), () => {})
                  }
                >
                  instalar
                </button>
                <button
                  className="link"
                  onClick={() =>
                    run("revert_module", () => PlotFastHost.revertModule(m.id), () => {})
                  }
                >
                  reverter
                </button>
                <button className="link" onClick={() => installLoadRun(m.id)}>
                  carregar sem reiniciar
                </button>
              </li>
            ))}
          </ul>
        )}
        {moduleLog && (
          <p>
            log do módulo: <strong className="mono">{moduleLog}</strong>
          </p>
        )}
      </section>

      <section className="card">
        <h2>Atualização do app (latest.json)</h2>
        <div className="row">
          <button
            onClick={() => run("check_app_update", () => PlotFastHost.checkAppUpdate(), setAppUpdate)}
          >
            Verificar atualização
          </button>
          <button
            disabled={!appUpdate?.available}
            onClick={() => run("apply_app_update", () => PlotFastHost.applyAppUpdate(), () => {})}
          >
            Instalar (com aceite)
          </button>
        </div>
        {appUpdate && (
          <p>
            atual {appUpdate.currentVersion}
            {appUpdate.available ? ` → ${appUpdate.newVersion}` : " (sem atualização)"}
          </p>
        )}
      </section>

      <p className={`status ${status.kind}`}>{status.text}</p>
    </main>
  );
}

export default App;
