import { useEffect, useState } from "react";
import { PlotFastHost, type ModuleEntry, type AppUpdateInfo } from "./moduleHost";

// UI mínima do Spike F0-5: exercita a ponte PlotFastHost. Nesta Tarefa 2 os
// comandos de módulo/atualização ainda são stubs no núcleo (retornam erro
// "unimplemented"); a UI só prova que a ponte alcança o Rust e que o contrato
// de tipos compila. O fluxo real entra nas Tarefas 5–8.

type Status = { kind: "idle" | "ok" | "err"; text: string };

function App() {
  const [pong, setPong] = useState<string>("(não testado)");
  const [modules, setModules] = useState<ModuleEntry[]>([]);
  const [appUpdate, setAppUpdate] = useState<AppUpdateInfo | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle", text: "" });

  // Testa a ponte ao abrir, como no F0-3/F0-4.
  useEffect(() => {
    PlotFastHost.ping()
      .then(setPong)
      .catch((e) => setPong(`erro: ${String(e)}`));
  }, []);

  async function run<T>(label: string, fn: () => Promise<T>, onOk: (v: T) => void) {
    setStatus({ kind: "idle", text: `${label}…` });
    try {
      const v = await fn();
      onOk(v);
      setStatus({ kind: "ok", text: `${label}: ok` });
    } catch (e) {
      // Os stubs retornam "unimplemented" nesta tarefa — esperado.
      setStatus({ kind: "err", text: `${label}: ${String(e)}` });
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
              </li>
            ))}
          </ul>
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
