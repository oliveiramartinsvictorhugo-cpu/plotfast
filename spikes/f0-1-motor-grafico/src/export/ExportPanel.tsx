import { invoke } from "@tauri-apps/api/core";
import { useState, type JSX } from "react";
import type { SceneModel } from "../scene/sceneModel";
import type { ArimoFontSet } from "../text/fontMetrics";
import { base64ToBytes, downloadBlob, sceneToSvgString } from "./exportScene";

/** Resposta do comando Rust `export_png`. */
interface PngExport {
  base64: string;
  width: number;
  height: number;
  bytes: number;
}

/**
 * Painel de exportação (tarefa 5): SVG (navegador), PNG (resvg no Rust) e PDF
 * (placeholder do spike). A pré-visualização do PNG confirma que a cena da tela
 * e a rasterização batem.
 */
export function ExportPanel({
  scene,
  fonts,
}: {
  scene: SceneModel;
  fonts: ArimoFontSet | null;
}): JSX.Element {
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");

  function exportSvg(): void {
    const svg = sceneToSvgString(scene, fonts);
    downloadBlob(svg, `${scene.spec.id}.svg`, "image/svg+xml");
    setStatus(`SVG gerado (${svg.length} caracteres).`);
  }

  async function exportPng(scale: number): Promise<void> {
    setStatus("Rasterizando via resvg (Rust)…");
    try {
      const svg = sceneToSvgString(scene, fonts);
      const res = await invoke<PngExport>("export_png", { svg, scale });
      const bytes = base64ToBytes(res.base64);
      if (pngUrl) URL.revokeObjectURL(pngUrl);
      const url = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
      setPngUrl(url);
      setStatus(`PNG ${res.width}×${res.height}, ${res.bytes.toLocaleString("pt-BR")} bytes.`);
    } catch (e) {
      setStatus(`Falha no PNG (fora do Tauri?): ${String(e)}`);
    }
  }

  function exportPdf(): void {
    // Placeholder do spike: embrulha o SVG em um PDF mínimo não é trivial sem
    // uma lib; a geração de PDF com fonte embutida é da Fase 1. Aqui apenas
    // baixamos o SVG com extensão sinalizando a intenção.
    const svg = sceneToSvgString(scene, fonts);
    downloadBlob(svg, `${scene.spec.id}.svg`, "image/svg+xml");
    setStatus("PDF: geração nativa fica para a Fase 1; baixado o SVG-fonte.");
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <button onClick={exportSvg}>Exportar SVG</button>
        <button onClick={() => void exportPng(1)}>PNG 1× (resvg)</button>
        <button onClick={() => void exportPng(2)}>PNG 2× (resvg)</button>
        <button onClick={exportPdf}>PDF (placeholder)</button>
      </div>
      {status && <p style={{ fontSize: 12, color: "#555", margin: "4px 0" }}>{status}</p>}
      {pngUrl && (
        <img
          src={pngUrl}
          alt="Pré-visualização do PNG rasterizado pelo resvg"
          style={{ maxWidth: "100%", border: "1px solid #ddd", background: "#fff" }}
        />
      )}
    </div>
  );
}
