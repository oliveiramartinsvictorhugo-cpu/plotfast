/**
 * Verificação do texto científico (tarefa 4): parser de marcação + layout com
 * larguras medidas no arquivo da fonte Arimo + render SVG headless.
 * Roda via esbuild + node.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server.browser";
import { parseMarkup } from "../src/text/markup";
import { ArimoFontSet } from "../src/text/fontMetrics";
import { ScientificText } from "../src/text/ScientificText";

let failures = 0;
function assert(cond: boolean, msg: string): void {
  console.log(`${cond ? "  ok" : "FAIL"}  ${msg}`);
  if (!cond) failures++;
}

// Carrega os WOFF do disco (no webview, use ArimoFontSet.load()).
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

console.log("1) Parser de marcação");
{
  const runs = parseMarkup("Fe<sub>2</sub>O<sub>3</sub>");
  assert(runs.length === 4, "Fe2O3 vira 4 trechos (Fe, 2, O, 3)");
  assert(runs[0].text === "Fe" && runs[0].baseline === "normal", "'Fe' é normal");
  assert(runs[1].text === "2" && runs[1].baseline === "sub", "'2' é subscrito");
  assert(runs[3].text === "3" && runs[3].baseline === "sub", "'3' é subscrito");

  const nested = parseMarkup("<b><i>x</i></b>");
  assert(nested.length === 1 && nested[0].bold && nested[0].italic, "aninhamento <b><i> acumula estilos");

  const sup = parseMarkup("cm<sup>-1</sup> e 2θ<sup>2</sup>");
  const supRuns = sup.filter((r) => r.baseline === "sup");
  assert(supRuns.length === 2, "dois sobrescritos reconhecidos");

  const unknown = parseMarkup("a <foo>b</foo> c");
  assert(unknown.map((r) => r.text).join("") === "a <foo>b</foo> c", "tag desconhecida vira texto literal");

  const dangling = parseMarkup("x</sub>y");
  assert(dangling.map((r) => r.text).join("") === "xy", "fechamento sem abertura é ignorado");
}

console.log("2) Layout: larguras vêm do arquivo da fonte");
{
  const fonts = loadFontsFromDisk();

  // Arial/Arimo compartilham o avanço de muitos glifos isolados entre regular
  // e negrito; uma palavra inteira já revela a diferença de largura.
  const normal = fonts.layout(parseMarkup("Intensidade"), 12);
  const bold = fonts.layout(parseMarkup("<b>Intensidade</b>"), 12);
  assert(bold[0].widthPx > normal[0].widthPx, "negrito mede mais largo que normal");

  const sub = fonts.layout(parseMarkup("<sub>2</sub>"), 12);
  assert(sub[0].fontSizePx < 12, `subscrito usa fonte menor (${sub[0].fontSizePx.toFixed(2)}px < 12)`);
  assert(sub[0].dyPx > 0, "subscrito desce (dy > 0)");

  const sup = fonts.layout(parseMarkup("<sup>2</sup>"), 12);
  assert(sup[0].dyPx < 0, "sobrescrito sobe (dy < 0)");

  // Determinismo: duas medições iguais.
  const a = fonts.totalWidth(fonts.layout(parseMarkup("H<sub>2</sub>O"), 10));
  const b = fonts.totalWidth(fonts.layout(parseMarkup("H<sub>2</sub>O"), 10));
  assert(a === b, "largura total determinística");
}

console.log("3) Render SVG: tspans, @font-face e dy");
{
  const fonts = loadFontsFromDisk();
  const svg = renderToStaticMarkup(
    ScientificText({
      markup: "Fe<sub>2</sub>O<sub>3</sub> cm<sup>-1</sup> <b>bold</b> <i>it</i>",
      fonts,
      x: 100,
      y: 50,
      fontSizePx: 12,
      anchor: "middle",
    }),
  );
  assert(svg.includes("<text"), "emite <text>");
  assert((svg.match(/<tspan/g) || []).length >= 6, "emite vários <tspan>");
  assert(/font-weight="700"/.test(svg), "trecho em negrito tem font-weight 700");
  assert(/font-style="italic"/.test(svg), "trecho itálico tem font-style italic");
  assert(/font-size="8\.4"/.test(svg), "sub/sup usam fonte menor (8.4 = 12*0.7)");

  // @font-face embutido é testado pelo fontFaceCss.
  assert(fonts.fontFaceCss.includes("@font-face") && fonts.fontFaceCss.includes("base64,"), "CSS @font-face com base64");
  assert((fonts.fontFaceCss.match(/@font-face/g) || []).length === 4, "4 faces (normal/bold/italic/boldItalic)");
}

console.log("");
if (failures === 0) {
  console.log("TODAS AS VERIFICAÇÕES PASSARAM");
  process.exit(0);
} else {
  console.error(`${failures} FALHARAM`);
  process.exit(1);
}

