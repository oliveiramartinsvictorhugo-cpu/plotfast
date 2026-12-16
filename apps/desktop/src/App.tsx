import { TauriHost, type ProjectTree } from "@plotfast/core";
import { useEffect, useState } from "react";
import { FigureEditor } from "./FigureEditor.js";
import { DesktopFigureAdapter } from "./figure-adapter.js";

const host = new TauriHost();

export function App(): React.JSX.Element {
  const [path, setPath] = useState("");
  const [handle, setHandle] = useState<string | null>(null);
  const [tree, setTree] = useState<ProjectTree | null>(null);
  const [figureAdapter, setFigureAdapter] = useState<DesktopFigureAdapter | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => {
    if (handle !== null) void host.closeProject(handle);
  }, [handle]);

  async function openProject(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setTree(null);
    setFigureAdapter(null);
    if (handle !== null) {
      await host.closeProject(handle).catch(() => undefined);
      setHandle(null);
    }
    try {
      const opened = await host.openProject(path.trim());
      let figure: DesktopFigureAdapter;
      try {
        figure = await DesktopFigureAdapter.open(host, opened.handle);
      } catch (cause) {
        await host.closeProject(opened.handle).catch(() => undefined);
        throw cause;
      }
      setHandle(opened.handle);
      setTree(opened.tree);
      setFigureAdapter(figure);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <h1>PlotFast Desktop</h1>
      <p className="subtitle">Abra um projeto <code>.plotfast</code> pela ponte PlotFastHost.</p>
      <form className="open-form" onSubmit={(event) => void openProject(event)}>
        <label htmlFor="project-path">Caminho do projeto</label>
        <input id="project-path" value={path} onChange={(event) => setPath(event.target.value)} required />
        <button type="submit" disabled={busy}>{busy ? "Abrindo…" : "Abrir projeto"}</button>
      </form>
      {error !== null && <p className="error">Erro ao abrir o projeto: {error}</p>}
      {tree !== null && (
        <section className="tree">
          <h2>{tree.sampleCount} amostra(s), {tree.measurementCount} medição(ões)</h2>
          <ul>
            {tree.samples.map((sample) => (
              <li key={sample.id}>
                <strong>{sample.name}</strong>{sample.formula !== null ? ` (${sample.formula})` : ""}
                {sample.measurements.length > 0 && <ul>{sample.measurements.map((measurement) => (
                  <li key={measurement.id}>{measurement.technique} · {measurement.id}</li>
                ))}</ul>}
              </li>
            ))}
            {tree.looseMeasurements.length > 0 && (
              <li><em>Dados avulsos</em><ul>{tree.looseMeasurements.map((measurement) => (
                <li key={measurement.id}>{measurement.technique} · {measurement.id}</li>
              ))}</ul></li>
            )}
          </ul>
        </section>
      )}
      {figureAdapter !== null && <FigureEditor adapter={figureAdapter} />}
    </main>
  );
}
