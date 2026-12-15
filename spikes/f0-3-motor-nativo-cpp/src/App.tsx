import { useEffect, useRef, useState } from "react";
import { startJob, cancelJob, JobCancelled } from "./jobBridge";
import { maybeAutoBench } from "./bench";

// Tarefas 5-6: gera 1.000.000 de pontos no sidecar e recebe o ArrayBuffer no
// webview (sem JSON), com progresso e CANCELAMENTO. Uma animação de referência
// por requestAnimationFrame roda o tempo todo e registra "frames longos" — se a
// UI travasse durante a geração/transferência, apareceriam gaps grandes aqui.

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
  const [cancelMs, setCancelMs] = useState<number | null>(null);

  // jobId corrente e marca de tempo do clique em cancelar (mede clique → idle).
  const currentJob = useRef<string | null>(null);
  const cancelClickedAt = useRef<number | null>(null);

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

  // Benchmark automático (Tarefa 7): se PLOTFAST_AUTOBENCH estiver ligado, mede
  // transferência de 1M, frames longos e latência de cancelamento, grava o JSON
  // e mostra na tela. Não interfere no uso manual quando desligado.
  useEffect(() => {
    maybeAutoBench((msg) => setStatus(msg))
      .then((r) => {
        if (r) {
          setResult(
            `[autobench] ${r.nPoints.toLocaleString("pt-BR")} pts em ` +
              `${r.transferMs} ms (${r.mbPerSec} MB/s); frames longos ` +
              `${r.longFrames}/${r.frames} (maior gap ${r.maxGapMs} ms); ` +
              `cancelar clique→idle ${r.cancelClickToIdleMs} ms ` +
              `(${r.cancelUnder1s ? "✓ < 1 s" : "✗ ≥ 1 s"}).`,
          );
          setStatus("autobench concluído");
        }
      })
      .catch((e) => setStatus(`autobench erro: ${String(e)}`));
  }, []);

  async function handleGenerate() {
    setBusy(true);
    setResult(null);
    setProgress(0);
    setCancelMs(null);
    setStatus("iniciando…");
    rafStats.current = { long: 0, maxGap: 0 };
    cancelClickedAt.current = null;

    const jobId = crypto.randomUUID();
    currentJob.current = jobId;
    const seed = 42;
    const t0 = performance.now();
    try {
      const r = await startJob(jobId, N_POINTS, seed, {
        onStarted: (n) => setStatus(`gerando ${n.toLocaleString("pt-BR")} pontos…`),
        onProgress: (p, t) => setProgress(t > 0 ? p / t : 0),
      });
      const dt = performance.now() - t0;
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
      if (e instanceof JobCancelled) {
        // Mede a latência real do cancelamento: do clique até voltar ao idle.
        if (cancelClickedAt.current != null) {
          setCancelMs(performance.now() - cancelClickedAt.current);
        }
        setStatus("cancelado");
      } else {
        setStatus(`erro: ${String(e)}`);
      }
    } finally {
      currentJob.current = null;
      setLongFrames(rafStats.current.long);
      setMaxGap(rafStats.current.maxGap);
      setBusy(false);
    }
  }

  async function handleCancel() {
    const jobId = currentJob.current;
    if (!jobId) return;
    cancelClickedAt.current = performance.now();
    setStatus("cancelando…");
    try {
      await cancelJob(jobId);
    } catch (e) {
      setStatus(`erro ao cancelar: ${String(e)}`);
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
        <div className="buttons">
          <button type="button" onClick={handleGenerate} disabled={busy}>
            {busy ? "Gerando…" : "Gerar 1.000.000 de pontos"}
          </button>
          <button type="button" onClick={handleCancel} disabled={!busy} className="cancel">
            Cancelar
          </button>
        </div>

        <div className="bar" aria-hidden>
          <div className="bar-fill" style={{ width: `${(progress * 100).toFixed(1)}%` }} />
        </div>

        <p className="status">
          Estado: <strong>{status}</strong>
        </p>
        {result && <p className="result">{result}</p>}
        {cancelMs != null && (
          <p className="metric">
            Cancelamento (clique → idle): <strong>{cancelMs.toFixed(0)} ms</strong>{" "}
            {cancelMs < 1000 ? "✓ < 1 s" : "✗ ≥ 1 s"}
          </p>
        )}

        <p className="metric">
          UI durante a operação — frames longos (&gt;{LONG_FRAME_MS}ms):{" "}
          <strong>{longFrames}</strong>; maior gap: <strong>{maxGap.toFixed(0)}ms</strong>
        </p>
      </section>
    </main>
  );
}
