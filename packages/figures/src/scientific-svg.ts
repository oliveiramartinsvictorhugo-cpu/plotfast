import type { ArimoFontSet, ScientificTextLayout } from "./arimo-metrics.js";

export type ScientificSvgOptions = Readonly<{
  x: number;
  y: number;
  fontSize: number;
  fill?: string;
  anchor?: "start" | "middle" | "end";
  id?: string;
}>;

const esc = (value: string): string => value
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll("\"", "&quot;").replaceAll("'", "&apos;");
const n = (value: number): string => Object.is(value, -0) ? "0" : String(value);

/** Emits escaped SVG tspans with absolute positions measured from Arimo TTF files. */
export function renderScientificSvgText(
  fonts: ArimoFontSet,
  markup: string,
  options: ScientificSvgOptions,
): string {
  const layout: ScientificTextLayout = fonts.layout(markup, options.fontSize);
  const anchor = options.anchor ?? "start";
  const start = anchor === "middle" ? options.x - layout.widthPx / 2
    : anchor === "end" ? options.x - layout.widthPx : options.x;
  let cursor = start;
  const tspans = layout.runs.map((run) => {
    const x = cursor;
    cursor += run.widthPx;
    const missing = run.missingCodePoints.length
      ? " data-missing-codepoints=\"" + esc(run.missingCodePoints.join(" ")) + "\""
      : "";
    return "<tspan x=\"" + n(x) + "\" y=\"" + n(options.y + run.dyPx) + "\" font-family=\"" +
      esc(run.family) + "\" font-size=\"" + n(run.fontSizePx) + "\" font-weight=\"" +
      run.fontWeight + "\" font-style=\"" + run.fontStyle + "\"" + missing + ">" +
      esc(run.text) + "</tspan>";
  }).join("");
  const missing = layout.missingGlyphs.map((glyph) => glyph.codePoint).join(" ");
  const id = options.id ? " id=\"" + esc(options.id) + "\"" : "";
  const diagnostics = missing ? " data-missing-codepoints=\"" + esc(missing) + "\"" : "";
  return "<text" + id + " font-family=\"Arimo\" fill=\"" + esc(options.fill ?? "#222") +
    "\" text-anchor=\"start\" aria-label=\"" + esc(layout.sourceText) + "\"" + diagnostics + ">" +
    tspans + "</text>";
}
