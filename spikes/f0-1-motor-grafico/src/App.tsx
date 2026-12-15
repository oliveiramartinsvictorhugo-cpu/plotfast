import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useMemo, useState } from "react";
import { CanvasPlot } from "./dense/CanvasPlot";
import { ExportPanel } from "./export/ExportPanel";
import { DRX_MAX_COUNTS, makeDrxFigureSpec } from "./scene/drxSample";
import { SceneModel } from "./scene/sceneModel";
import { SceneSvg } from "./scene/SceneSvg";
import type { ArimoFontSet } from "./text/fontMetrics";
import { loadArimo } from "./text/loadArimo";

/**
 * Spike 1 (F0-1) — tarefa 2.
 *
 * Renderiza o `SceneModel` para o caso de aceite: DRX sintético com pico de
 * 18.475 contagens e dez picos entre 400 e 1.600, com quebra de eixo no eixo
 * `y` (2.400 a 17.000), marcas inclinadas nas duas molduras e rótulo do máximo
 * cortado. Os `id`s internos do SVG são prefixados com o `id` da figura.
 */
function App() {
  const [tauriVersion, setTauriVersion] = useState<string | null>(null);
  const [fonts, setFonts] = useState<ArimoFontSet | null>(null);

  const scene = useMemo(() => new SceneModel(makeDrxFigureSpec()), []);

  useEffect(() => {
    getVersion()
      .then(setTauriVersion)
      .catch(() => setTauriVersion(null));
    loadArimo()
      .then(setFonts)
      .catch((e: unknown) => console.error("Falha ao carregar Arimo:", e));
  }, []);

  return (
    <main>
      <h1>PlotFast — Spike F0-1 · SceneModel + quebra de eixo</h1>
      <p>
        DRX sintético com pico dominante (~{DRX_MAX_COUNTS.toLocaleString("pt-BR")}{" "}
        contagens nominais) e dez picos secundários (400–1.600), quebra de eixo
        no eixo <code> y</code> de 2.400 a 17.000.
        {tauriVersion
          ? ` Ponte Tauri ativa (v${tauriVersion}).`
          : " (frontend fora do Tauri)"}
      </p>
      <div
        style={{
          display: "inline-block",
          border: "1px solid #ddd",
          padding: 8,
          background: "#fff",
        }}
      >
        <SceneSvg scene={scene} fonts={fonts} />
      </div>
      <p style={{ fontSize: 12, color: "#555" }}>
        Texto científico (tarefa 4): rótulos e anotações usam{" "}
        <code>&lt;sub&gt;</code>, <code>&lt;sup&gt;</code>, <code>&lt;i&gt;</code> e{" "}
        <code>&lt;b&gt;</code> via <code>&lt;tspan&gt;</code>, com largura medida
        no arquivo da fonte <strong>Arimo</strong> embutida.
        {fonts ? "" : " (carregando fonte…)"}
      </p>

      <h2 style={{ fontSize: "1rem", marginTop: "1.5rem" }}>
        Exportação SVG / PNG / PDF (tarefa 5)
      </h2>
      <ExportPanel scene={scene} fonts={fonts} />

      <h2 style={{ fontSize: "1rem", marginTop: "1.5rem" }}>
        Canvas 2D denso + decimação (tarefa 3)
      </h2>
      <CanvasPlot />
    </main>
  );
}

export default App;
