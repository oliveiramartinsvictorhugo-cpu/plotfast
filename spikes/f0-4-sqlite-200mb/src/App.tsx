import { useEffect, useState } from "react";
import { PlotFastHost } from "./projectHost.ts";
import { maybeAutoBench } from "./bench.ts";

// A UI confirma a ponte (`ping`) e, quando PLOTFAST_AUTOBENCH está ligado,
// dispara o benchmark no WebView2 ao abrir a janela (Tarefa 8).
export default function App() {
  const [status, setStatus] = useState<string>("—");
  const [benchLog, setBenchLog] = useState<string>("");

  useEffect(() => {
    // Autobench automático na abertura (Tarefa 8), se pedido pelo backend.
    maybeAutoBench((msg) => setBenchLog(msg)).catch((e) =>
      setBenchLog(`autobench falhou: ${String(e)}`),
    );
  }, []);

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
      {benchLog && <p className="status">{benchLog}</p>}

      <p className="note">
        Abertura rápida, salvamento incremental e recuperação após fechamento à
        força são medidos pela ponte `PlotFastHost`. O autobench no WebView2
        (Tarefa 8) roda ao abrir quando PLOTFAST_AUTOBENCH está ligado.
      </p>
    </main>
  );
}
