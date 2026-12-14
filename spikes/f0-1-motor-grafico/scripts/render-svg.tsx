/**
 * Renderiza a cena para string SVG (headless) e imprime trechos-chave, para
 * conferir a saída sem abrir o WebView. Roda via esbuild + node.
 */
import { renderToStaticMarkup } from "react-dom/server.browser";
import { makeDrxFigureSpec } from "../src/scene/drxSample";
import { SceneModel } from "../src/scene/sceneModel";
import { SceneSvg } from "../src/scene/SceneSvg";

const scene = new SceneModel(makeDrxFigureSpec());
const svg = renderToStaticMarkup(<SceneSvg scene={scene} />);

const checks: [string, boolean][] = [
  ["abre <svg", svg.startsWith("<svg")],
  ['clipPath id="drx-demo-clip-yseg-0"', svg.includes('id="drx-demo-clip-yseg-0"')],
  ['clipPath id="drx-demo-clip-yseg-1"', svg.includes('id="drx-demo-clip-yseg-1"')],
  ["ref url(#drx-demo-clip-yseg-", svg.includes("url(#drx-demo-clip-yseg-")],
  ["rótulo do máximo cortado", /máx\. \d+/.test(svg)],
  ["sem id nu sem prefixo (id=\"clip-", !svg.includes('id="clip-yseg')],
];

let ok = true;
for (const [name, pass] of checks) {
  console.log(`${pass ? "  ok" : "FAIL"}  ${name}`);
  if (!pass) ok = false;
}
console.log(`\nSVG com ${svg.length} caracteres.`);

// Grava a saída para inspeção/comparação (usada na tarefa 5 de exportação).
// Caminho relativo ao diretório de trabalho (a raiz do spike).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
try {
  const dir = join(process.cwd(), "out");
  mkdirSync(dir, { recursive: true });
  const outPath = join(dir, "drx-scene.svg");
  writeFileSync(outPath, `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`);
  console.log(`Gravado em ${outPath}`);
} catch (e) {
  console.warn("Não foi possível gravar o SVG:", e);
}

process.exit(ok ? 0 : 1);
