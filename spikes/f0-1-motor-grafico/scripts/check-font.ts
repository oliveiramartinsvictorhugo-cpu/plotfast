/**
 * Prova que opentype.js parseia o WOFF do Arimo e mede larguras a partir do
 * ARQUIVO da fonte (não do navegador). Roda via esbuild + node.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import opentype from "opentype.js";

const base = join(process.cwd(), "node_modules", "@fontsource", "arimo", "files");

function load(name: string): opentype.Font {
  const buf = readFileSync(join(base, name));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return opentype.parse(ab);
}

let failures = 0;
function assert(cond: boolean, msg: string): void {
  console.log(`${cond ? "  ok" : "FAIL"}  ${msg}`);
  if (!cond) failures++;
}

const normal = load("arimo-latin-400-normal.woff");
const bold = load("arimo-latin-700-normal.woff");
const italic = load("arimo-latin-400-italic.woff");

console.log("unitsPerEm:", normal.unitsPerEm);
assert(normal.unitsPerEm === 2048, "Arimo tem unitsPerEm = 2048 (métrica do Arial)");

const wNormal = normal.getAdvanceWidth("Intensidade", 12);
const wBold = bold.getAdvanceWidth("Intensidade", 12);
console.log(`largura "Intensidade" @12px: normal=${wNormal.toFixed(3)} bold=${wBold.toFixed(3)}`);
assert(wNormal > 0, "largura normal > 0 (veio do arquivo da fonte)");
assert(wBold > wNormal, "negrito é mais largo que normal (como esperado no Arial)");

const wItalic = italic.getAdvanceWidth("f", 12);
assert(wItalic > 0, "itálico mede 'f' (> 0)");

// Determinismo: a mesma string mede igual byte a byte.
const a = normal.getAdvanceWidth("H2O cm-1", 10);
const b = normal.getAdvanceWidth("H2O cm-1", 10);
assert(a === b, "medição determinística (mesma entrada, mesma largura)");

console.log("");
if (failures === 0) {
  console.log("TODAS AS VERIFICAÇÕES PASSARAM");
  process.exit(0);
} else {
  console.error(`${failures} FALHARAM`);
  process.exit(1);
}
