import { useState } from "react";
import { PlotFastHost } from "./projectHost.ts";

// Scaffold da Tarefa 2: a UI apenas confirma a ponte com o núcleo Rust
// (`ping`). Abrir o projeto, montar a árvore, salvar incremental e medir a
// recuperação entram nas Tarefas 4–8.
export default function App() {
  const [status, setStatus] = useState<string>("—");

  async function testBridge() {
    setStatus("…");
    try {
      const pong = await PlotFastHost.ping();
      setStatus(`ponte OK: ${pong}`);
    } catch (e) {
      setStatus(`falha na ponte: ${String(e)}`);
    }
  }

  return (
    <main className="container">
      <h1>PlotFast — Spike F0-4</h1>
      <p className="subtitle">Projeto .plotfast (SQLite) de 200 MB</p>

      <button type="button" onClick={testBridge}>
        Testar ponte (ping)
      </button>
      <p className="status">{status}</p>

      <p className="note">
        Scaffold (Tarefa 2). Abertura rápida, salvamento incremental e
        recuperação após fechamento à força entram nas Tarefas 3–8.
      </p>
    </main>
  );
}
