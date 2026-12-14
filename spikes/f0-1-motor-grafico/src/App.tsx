import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useState } from "react";

/**
 * Casca mínima do Spike 1 (F0-1).
 *
 * As tarefas seguintes (SceneModel, decimação/Canvas, texto científico,
 * exportação SVG/PDF/PNG via resvg) preenchem esta casca. Aqui apenas
 * confirmamos que o frontend React sobe dentro do WebView do Tauri 2 e
 * consegue conversar com o backend Rust.
 */
function App() {
  const [tauriVersion, setTauriVersion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getVersion()
      .then(setTauriVersion)
      .catch((e: unknown) => setError(String(e)));
  }, []);

  return (
    <main>
      <h1>PlotFast — Spike F0-1</h1>
      <p>Protótipo isolado do motor gráfico próprio (SVG + Canvas 2D sobre D3).</p>
      {tauriVersion && <p>Ponte Tauri ativa. Versão do app: {tauriVersion}.</p>}
      {error && <p>Frontend fora do Tauri (dev no navegador): {error}</p>}
    </main>
  );
}

export default App;
