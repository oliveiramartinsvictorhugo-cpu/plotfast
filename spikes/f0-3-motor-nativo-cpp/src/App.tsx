import { useEffect, useRef, useState } from "react";
import { startJob } from "./jobClient";

// Tarefa 5: gera 1.000.000 de pontos no sidecar e recebe o ArrayBuffer no
// webview (sem JSON), com progresso. Uma animação de referência por
// requestAnimationFrame roda o tempo todo e registra "frames longos" — se a UI
// travasse durante a geração/transferência, apareceriam gaps grandes aqui.

const N_POINTS = 1_000_000;
// Acima deste gap (ms) entre quadros, contamos como "frame longo" (~3 quadros
// a 60 Hz). Métrica de não bloqueio da UI (critério da Tarefa 5/7).
const LONG_FRAME_MS = 50;

export default function App() {
  const [status, setStatus] = useState("ocioso");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [longFrames, setLongFrames] = useState(0);
  const [maxGap, setMaxGap] = useState(0);

  // --- animação de referência (detector de travamento da UI) ---
  const spinnerRef = useRef<HTMLSpanElement>(null);
  const rafStats = useRef({ long: 0, maxGap: 0 });
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let angle = 0;
    const tick = (now: number) => {
      const gap = now - last;
      last = now;
      if (gap > LONG_FRAME_MS) {
        rafStats.current.long += 1;
        rafStats.current.maxGap = Math.max(rafStats.current.maxGap, gap);
      }
      angle = (angle + gap * 0.3) % 360;
      if (spinnerRef.current) {
        spinnerRef.current.style.transform = `rotate(${angle}deg)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  async function handleGenerate() {
    setBusy(true);
    setResult(null);
    setProgress(0);
    setStatus("iniciando…");
    rafStats.current = { long: 0, maxGap: 0 };

    const jobId = crypto.randomUUID();
    const seed = 42;
    const t0 = performance.now();
    try {
      const r = await startJob(jobId, N_POINTS, seed, {
        onStarted: (n) => setStatus(`gerando ${n.toLocaleString("pt-BR")} pontos…`),
        onProgress: (p, t) => setProgress(t > 0 ? p / t : 0),
      });
      const dt = performance.now() - t0;
      // Amostra de sanidade: primeiro e último ponto do ArrayBuffer.
      const first = r.points[0];
      const lastPt = r.points[r.points.length - 1];
      setResult(
        `${r.nPoints.toLocaleString("pt-BR")} pontos em ArrayBuffer ` +
          `(${(r.points.byteLength / 1e6).toFixed(1)} MB) em ${dt.toFixed(0)} ms. ` +
          `checksum=${r.checksum}. ` +
          `amostra: [0]=${first.toFixed(4)} … [${r.nPoints - 1}]=${lastPt.toFixed(4)}`,
      );
      setStatus("concluído");
    } catch (e) {
      setStatus(`erro: ${String(e)}`);
    } finally {
      setLongFrames(rafStats.current.long);
      setMaxGap(rafStats.current.maxGap);
      setProgress(1);
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <h1>
        PlotFast — Spike F0-3{" "}
        <span ref={spinnerRef} className="spinner" aria-hidden>
          ◆
        </span>
      </h1>
      <p className="sub">Motor nativo C++ como sidecar — 1M de pontos em ArrayBuffer</p>

      <section className="panel">
        <button type="button" onClick={handleGenerate} disabled={busy}>
          {busy ? "Gerando…" : "Gerar 1.000.000 de pontos"}
        </button>

        <div className="bar" aria-hidden>
          <div className="bar-fill" style={{ width: `${(progress * 100).toFixed(1)}%` }} />
        </div>

        <p className="status">
          Estado: <strong>{status}</strong>
        </p>
        {result && <p className="result">{result}</p>}

        <p className="metric">
          UI durante a operação — frames longos (&gt;{LONG_FRAME_MS}ms):{" "}
          <strong>{longFrames}</strong>; maior gap:{" "}
          <strong>{maxGap.toFixed(0)}ms</strong>
        </p>
      </section>

      <section className="todo">
        <h2>Próxima tarefa</h2>
        <ul>
          <li>
            <strong>Tarefa 6:</strong> botão cancelar → <code>child.kill()</code>,
            voltar ao idle em menos de 1 s; resultado cancelado nunca publicado.
          </li>
        </ul>
      </section>
    </main>
  );
}
