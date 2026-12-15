/**
 * Renderiza a cena para string SVG (headless), com a fonte Arimo embutida e o
 * texto científico, e imprime trechos-chave para conferir sem abrir o WebView.
 * Roda via esbuild + node.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server.browser";
import { makeDrxFigureSpec } from "../src/scene/drxSample";
import { SceneModel } from "../src/scene/sceneModel";
import { SceneSvg } from "../src/scene/SceneSvg";
import { ArimoFontSet } from "../src/text/fontMetrics";

function loadFontsFromDisk(): ArimoFontSet {
  const base = join(process.cwd(), "node_modules", "@fontsource", "arimo", "files");
  const read = (name: string): ArrayBuffer => {
    const b = readFileSync(join(base, name));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  };
  return ArimoFontSet.fromBuffers({
    normal: read("arimo-latin-400-normal.woff"),
    bold: read("arimo-latin-700-normal.woff"),
    italic: read("arimo-latin-400-italic.woff"),
    boldItalic: read("arimo-latin-700-italic.woff"),
  });
}

const scene = new SceneModel(makeDrxFigureSpec());
const fonts = loadFontsFromDisk();
const svg = renderToStaticMarkup(<SceneSvg scene={scene} fonts={fonts} />);

const checks: [string, boolean][] = [
  ["abre <svg", svg.startsWith("<svg")],
  ['clipPath id="drx-demo-clip-yseg-0"', svg.includes('id="drx-demo-clip-yseg-0"')],
  ['clipPath id="drx-demo-clip-yseg-1"', svg.includes('id="drx-demo-clip-yseg-1"')],
  ["ref url(#drx-demo-clip-yseg-", svg.includes("url(#drx-demo-clip-yseg-")],
  ["rótulo do máximo cortado", /máx\. \d+/.test(svg)],
  ['sem id nu sem prefixo (id="clip-', !svg.includes('id="clip-yseg')],
  // Texto científico + fonte embutida (tarefa 4)
  ["@font-face Arimo embutida", svg.includes("@font-face") && svg.includes("base64,")],
  ["usa <tspan>", svg.includes("<tspan")],
  ["sobrescrito/subscrito com fonte menor", /font-size="7"/.test(svg) || /font-size="8/.test(svg)],
];

let ok = true;
for (const [name, pass] of checks) {
  console.log(`${pass ? "  ok" : "FAIL"}  ${name}`);
  if (!pass) ok = false;
}
console.log(`\nSVG com ${svg.length} caracteres.`);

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
