import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { ArimoFontSet, buildScene, parseScientificMarkup, renderScientificSvgText, renderSceneSvg, type ArimoFontBuffers, type FigureSpec } from "./index.js";

const faces = [
  "Arimo-Regular.ttf", "Arimo-Bold.ttf", "Arimo-Italic.ttf", "Arimo-BoldItalic.ttf",
  "Arimo-Greek-Regular.ttf", "Arimo-Greek-Bold.ttf", "Arimo-Greek-Italic.ttf", "Arimo-Greek-BoldItalic.ttf",
] as const;

async function loadBuffers(): Promise<ArimoFontBuffers> {
  const pairs = await Promise.all(faces.map(async (file) => {
    const source = await readFile(new URL("../assets/fonts/arimo/" + file, import.meta.url));
    const copy = new Uint8Array(source.byteLength);
    copy.set(source);
    const key = file === "Arimo-Regular.ttf" ? "regular"
      : file === "Arimo-Bold.ttf" ? "bold"
        : file === "Arimo-Italic.ttf" ? "italic"
          : file === "Arimo-BoldItalic.ttf" ? "boldItalic"
            : file === "Arimo-Greek-Regular.ttf" ? "greekRegular"
              : file === "Arimo-Greek-Bold.ttf" ? "greekBold"
                : file === "Arimo-Greek-Italic.ttf" ? "greekItalic" : "greekBoldItalic";
    return [key, copy.buffer] as const;
  }));
  return Object.fromEntries(pairs) as ArimoFontBuffers;
}

let fontSet: Promise<ArimoFontSet> | undefined;
const arimo = (): Promise<ArimoFontSet> => fontSet ??= loadBuffers().then((buffers) => ArimoFontSet.fromBuffers(buffers));

describe("Arimo metrics and scientific text", () => {
  it("parses scientific spans and nested bold/italic markup without interpreting unknown tags", () => {
    expect(parseScientificMarkup("cm<sup>−1</sup> <b><i>χ</i></b> &amp; &lt;x&gt; <script>"))
      .toEqual([
        { text: "cm", baseline: "normal", bold: false, italic: false },
        { text: "−1", baseline: "sup", bold: false, italic: false },
        { text: " ", baseline: "normal", bold: false, italic: false },
        { text: "χ", baseline: "normal", bold: true, italic: true },
        { text: " & <x> <script>", baseline: "normal", bold: false, italic: false },
      ]);
  });

  it("measures with packaged TTFs, uses Greek faces as fallback, and keeps sub/sup offsets", async () => {
    const fonts = await arimo();
    expect(fonts.unitsPerEm).toBe(2048);
    const layout = fonts.layout("cm⁻¹ Å <i>χ</i> <b>Δ</b>", 12);
    expect(layout.widthPx).toBeGreaterThan(0);
    expect(layout.runs.every((run) => Number.isFinite(run.widthPx) && run.widthPx >= 0)).toBe(true);
    expect(layout.missingGlyphs).toEqual([{ codePoint: "U+207B", character: "⁻" }]);
    expect(layout.runs.some((run) => run.text === "[U+207B]" && run.missingCodePoints.includes("U+207B"))).toBe(true);
    expect(layout.runs.some((run) => run.family === "Arimo Greek" && run.text.includes("χ"))).toBe(true);
    expect(layout.runs.some((run) => run.fontStyle === "italic" && run.text.includes("χ"))).toBe(true);
    expect(fonts.layout("x<sub>i</sub> y<sup>2</sup>", 10).runs).toEqual(expect.arrayContaining([
      expect.objectContaining({ fontSizePx: 7, dyPx: 2 }),
      expect.objectContaining({ fontSizePx: 7, dyPx: -3.5 }),
    ]));
    expect(fonts.layout("cm⁻¹ Å χ Δ", 12).widthPx).toBe(fonts.layout("cm⁻¹ Å χ Δ", 12).widthPx);
  });

  it("reports missing code points and displays explicit U+ placeholders", async () => {
    const layout = (await arimo()).layout("label \u{10ffff}", 10);
    expect(layout.missingGlyphs).toEqual([{ codePoint: "U+10FFFF", character: "\u{10ffff}" }]);
    expect(layout.runs.some((run) => run.text === "[U+10FFFF]" && run.missingCodePoints.includes("U+10FFFF"))).toBe(true);
  });

  it("emits XML-safe absolute tspans with font-face data and missing-glyph diagnostics", async () => {
    const fonts = await arimo();
    const svg = renderScientificSvgText(fonts, "A&B <sub>χ</sub> \u{10ffff}", {
      x: 100, y: 40, fontSize: 12, anchor: "middle", id: "science-label",
    });
    expect(svg).toContain("id=\"science-label\"");
    expect(svg).toContain("aria-label=\"A&amp;B χ \u{10ffff}\"");
    expect(svg).toContain("data-missing-codepoints=\"U+10FFFF\"");
    expect(svg).toContain("[U+10FFFF]");
    expect(svg).toContain("font-family=\"Arimo Greek\"");
    expect(svg.match(/<tspan /g)?.length).toBeGreaterThan(1);
    expect(fonts.fontFaceCss).toContain("data:font/ttf;base64,");
    expect(fonts.fontFaceCss).toContain("font-family:'Arimo Greek'");
  });

  it("uses the measured font layout in the scene SVG overlay for scientific and long labels", async () => {
    const fonts = await arimo();
    const text = "DRX: cm⁻¹ Å <i>χ</i> <b>Δ</b>; E = hν / k<sub>B</sub> T";
    const spec: FigureSpec = {
      schemaVersion: 1,
      figureId: "arimo-screen-svg",
      preset: "custom",
      page: { width: 140, height: 90, unit: "mm" },
      typography: { family: "Arimo", fontSize: 9 },
      panels: [{
        id: "panel",
        xAxis: { id: "x", scale: "linear", domain: [0, 1], label: text },
        yAxis: { id: "y", scale: "linear", domain: [0, 1], label: "Sinal χ" },
        series: [],
      }],
      insets: [],
      objects: [{ id: "long-label", kind: "text", x: 0.1, y: 0.1, text, fontSize: 12 }],
    };
    const scene = buildScene(spec, { resolve: () => ({ revision: 1, columns: {} }) }, { width: 800, height: 500 });
    const measuredLayout = fonts.layout(text, 12);
    const svg = renderSceneSvg(scene, { includeSeries: false, fonts });

    expect(measuredLayout.missingGlyphs).toEqual([{ codePoint: "U+207B", character: "⁻" }]);
    expect(svg).toContain("font-family:'Arimo'");
    expect(svg).toContain("font-family=\"Arimo Greek\"");
    expect(svg).toContain("aria-label=\"DRX: cm⁻¹ Å χ Δ; E = hν / kB T\"");
    expect(svg).toContain("data-missing-codepoints=\"U+207B\"");
    expect(svg).toContain("[U+207B]");
    expect(svg).toContain("<tspan");
    expect(svg).toContain("font-size=\"8.399999999999999\"");
    expect(svg).toBe(renderSceneSvg(scene, { includeSeries: false, fonts }));
  });
});
