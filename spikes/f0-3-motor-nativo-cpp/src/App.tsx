import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";

// Scaffold da Tarefa 4: só confirma que a ponte Tauri responde e documenta o
// que vem a seguir. A UI real do job (gerar 1M, progresso, cancelar, ler o
// ArrayBuffer, animação de referência) entra nas Tarefas 5-6.
export default function App() {
  const [status, setStatus] = useState<string>("ocioso");

  async function handlePing() {
    try {
      const reply = await invoke<string>("ping");
      setStatus(`ponte Tauri ok: ${reply}`);
    } catch (e) {
      setStatus(`erro: ${String(e)}`);
    }
  }

  return (
    <main className="shell">
      <h1>PlotFast — Spike F0-3</h1>
      <p className="sub">Motor nativo C++ como sidecar (scaffold)</p>

      <section className="panel">
        <button type="button" onClick={handlePing}>
          Testar ponte Tauri
        </button>
        <p className="status">
          Estado: <strong>{status}</strong>
        </p>
      </section>

      <section className="todo">
        <h2>Próximas tarefas (fora do scaffold)</h2>
        <ul>
          <li>
            <strong>Tarefa 5:</strong> <code>start_job</code> spawna o sidecar,
            lê o frame binário e entrega 1.000.000 de pontos como{" "}
            <code>ArrayBuffer</code> (sem JSON); animação de referência detecta
            travamento.
          </li>
          <li>
            <strong>Tarefa 6:</strong> <code>cancel_job</code> encerra o processo
            (<code>child.kill()</code>) e volta ao idle em menos de 1 s.
          </li>
        </ul>
      </section>
    </main>
  );
}
