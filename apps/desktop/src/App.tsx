// Casca mínima do PlotFast Desktop (Tarefa 4, F1-1).
//
// A interface fala com o núcleo SÓ pela ponte `PlotFastHost` (ADR-0001). Nesta
// tarefa a implementação é o `BrowserHost` (em memória); o `TauriHost` (contra
// o núcleo Rust) entra na Tarefa 7, trocando só a implementação injetada aqui.
// Nenhuma chamada `invoke` direta — é o que torna a troca de runtime barata.

import { BrowserHost, type PlotFastHost, type ProjectTree } from "@plotfast/core";
import { useEffect, useState } from "react";

/** Monta um host de demonstração com um projeto semeado em memória. */
function makeDemoHost(): { host: PlotFastHost; path: string } {
  const host = new BrowserHost();
  const path = "mem://demo.plotfast";
  host.seed(path, {
    samples: [
      { id: "s1", name: "Amostra demo", formula: "Fe2O3" },
      { id: "s2", name: "Branco" },
    ],
    looseMeasurements: [
      {
        id: "m-loose",
        technique: "Generic",
        instrumentProfile: null,
        acquiredAt: null,
        datasetId: null,
        nRows: null,
        nChunks: null,
      },
    ],
  });
  return { host, path };
}

export function App(): React.JSX.Element {
  const [tree, setTree] = useState<ProjectTree | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { host, path } = makeDemoHost();
    let handle: string | null = null;
    host
      .openProject(path)
      .then((opened) => {
        handle = opened.handle;
        setTree(opened.tree);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      if (handle !== null) {
        void host.closeProject(handle);
      }
    };
  }, []);

  return (
    <main className="app">
      <h1>PlotFast Desktop</h1>
      <p className="subtitle">
        Casca mínima (F1-1, Tarefa 4). A interface fala com o núcleo pela ponte
        <code> PlotFastHost</code>.
      </p>

      {error !== null && <p className="error">Erro ao abrir o projeto: {error}</p>}

      {tree !== null && (
        <section className="tree">
          <h2>
            Projeto demo — {tree.sampleCount} amostra(s), {tree.measurementCount}{" "}
            medição(ões)
          </h2>
          <ul>
            {tree.samples.map((s) => (
              <li key={s.id}>
                <strong>{s.name}</strong>
                {s.formula !== null ? ` (${s.formula})` : ""}
              </li>
            ))}
            {tree.looseMeasurements.length > 0 && (
              <li>
                <em>Dados avulsos</em>: {tree.looseMeasurements.length} medição(ões)
                sem amostra
              </li>
            )}
          </ul>
        </section>
      )}
    </main>
  );
}
