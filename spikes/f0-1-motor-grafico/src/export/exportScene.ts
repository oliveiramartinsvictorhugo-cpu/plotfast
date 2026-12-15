import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { SceneSvg } from "../scene/SceneSvg";
import type { SceneModel } from "../scene/sceneModel";
import type { ArimoFontSet } from "../text/fontMetrics";

/**
 * Exportação da cena (tarefa 5).
 *
 * A MESMA cena que desenha a tela gera o SVG exportável (Seção 26: "uma
 * geometria, duas saídas"). O SVG sai com a fonte Arimo embutida; o PNG vem do
 * backend Rust (resvg) via comando Tauri; o PDF reaproveita o SVG embrulhado
 * (placeholder do spike — a geração de PDF nativa fica para a Fase 1).
 */

/** Serializa a cena para uma string SVG standalone (com `xmlns`). */
export function sceneToSvgString(scene: SceneModel, fonts: ArimoFontSet | null): string {
  const body = renderToStaticMarkup(createElement(SceneSvg, { scene, fonts }));
  // `renderToStaticMarkup` não injeta o namespace; adiciona para o SVG ser
  // standalone (resvg e visualizadores exigem o xmlns).
  const withNs = body.replace(
    /^<svg /,
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ',
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n${withNs}\n`;
}

/** Dispara o download de um blob no navegador/webview. */
export function downloadBlob(data: BlobPart, filename: string, mime: string): void {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Converte base64 em bytes (sobre um `ArrayBuffer` concreto, para o Blob). */
export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const buffer = new ArrayBuffer(bin.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
