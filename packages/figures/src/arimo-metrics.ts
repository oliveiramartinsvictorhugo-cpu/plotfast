import * as opentype from "opentype.js";
import type { Font } from "opentype.js";
import { parseScientificMarkup, plainScientificText, type ScientificMarkupRun, type TextBaseline } from "./scientific-markup.js";

export type ArimoFaceKey =
  | "regular" | "bold" | "italic" | "boldItalic"
  | "greekRegular" | "greekBold" | "greekItalic" | "greekBoldItalic";

export type ArimoFontBuffers = Readonly<Record<ArimoFaceKey, ArrayBuffer>>;
export type ArimoFaceFamily = "Arimo" | "Arimo Greek";
export type ArimoLayoutRun = Readonly<{
  sourceText: string;
  text: string;
  family: ArimoFaceFamily;
  fontWeight: 400 | 700;
  fontStyle: "normal" | "italic";
  fontSizePx: number;
  dyPx: number;
  widthPx: number;
  missingCodePoints: readonly string[];
}>;
export type MissingGlyph = Readonly<{ codePoint: string; character: string }>;
export type ScientificTextLayout = Readonly<{
  sourceText: string;
  runs: readonly ArimoLayoutRun[];
  widthPx: number;
  missingGlyphs: readonly MissingGlyph[];
}>;

const faceStyle: Readonly<Record<ArimoFaceKey, { bold: boolean; italic: boolean; greek: boolean }>> = {
  regular: { bold: false, italic: false, greek: false },
  bold: { bold: true, italic: false, greek: false },
  italic: { bold: false, italic: true, greek: false },
  boldItalic: { bold: true, italic: true, greek: false },
  greekRegular: { bold: false, italic: false, greek: true },
  greekBold: { bold: true, italic: false, greek: true },
  greekItalic: { bold: false, italic: true, greek: true },
  greekBoldItalic: { bold: true, italic: true, greek: true },
};
const faceFor = (bold: boolean, italic: boolean, greek: boolean): ArimoFaceKey => {
  if (greek) return bold ? (italic ? "greekBoldItalic" : "greekBold") : (italic ? "greekItalic" : "greekRegular");
  return bold ? (italic ? "boldItalic" : "bold") : (italic ? "italic" : "regular");
};
const effectiveSize = (base: number, baseline: TextBaseline): number => baseline === "normal" ? base : base * 0.7;
const baselineOffset = (base: number, baseline: TextBaseline): number =>
  baseline === "sub" ? base * 0.2 : baseline === "sup" ? base * -0.35 : 0;
const codePointLabel = (character: string): string =>
  "U+" + character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0");

type MutableLayoutRun = {
  sourceText: string;
  text: string;
  family: ArimoFaceFamily;
  fontWeight: 400 | 700;
  fontStyle: "normal" | "italic";
  fontSizePx: number;
  dyPx: number;
  missingCodePoints: string[];
  face: Font;
};

function faceKeyForRun(run: ScientificMarkupRun, greek: boolean): ArimoFaceKey {
  return faceFor(run.bold, run.italic, greek);
}

function hasCharacter(face: Font, character: string): boolean {
  const glyph = face.charToGlyph(character);
  return glyph !== null && glyph.index !== 0;
}

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let start = 0; start < bytes.length; start += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(start, start + chunkSize));
  }
  if (typeof btoa !== "function") throw new Error("btoa indisponível para embutir as fontes Arimo no SVG.");
  return btoa(binary);
}

function makeFontCss(buffers: ArimoFontBuffers): string {
  return (Object.keys(faceStyle) as ArimoFaceKey[]).map((key) => {
    const style = faceStyle[key];
    const family = style.greek ? "Arimo Greek" : "Arimo";
    const weight = style.bold ? 700 : 400;
    const italic = style.italic ? "italic" : "normal";
    const base64 = bufferToBase64(buffers[key]);
    return "@font-face{font-family:'" + family + "';font-style:" + italic + ";font-weight:" + weight +
      ";src:url(data:font/ttf;base64," + base64 + ") format('truetype');}";
  }).join("\n");
}

/** Metrics and glyph fallback are resolved from packaged TTF bytes, never browser font metrics. */
export class ArimoFontSet {
  readonly familyName = "Arimo";
  readonly unitsPerEm: number;
  readonly fontFaceCss: string;
  private readonly faces: Readonly<Record<ArimoFaceKey, Font>>;

  private constructor(faces: Record<ArimoFaceKey, Font>, buffers: ArimoFontBuffers) {
    this.faces = Object.freeze(faces);
    this.unitsPerEm = faces.regular.unitsPerEm;
    this.fontFaceCss = makeFontCss(buffers);
  }

  static fromBuffers(buffers: ArimoFontBuffers): ArimoFontSet {
    const faces = {} as Record<ArimoFaceKey, Font>;
    for (const key of Object.keys(faceStyle) as ArimoFaceKey[]) {
      const bytes = buffers[key];
      if (!(bytes instanceof ArrayBuffer) || bytes.byteLength === 0) {
        throw new TypeError("Buffer Arimo ausente ou vazio: " + key);
      }
      faces[key] = opentype.parse(bytes);
    }
    return new ArimoFontSet(faces, buffers);
  }

  layout(markup: string, baseFontPx: number): ScientificTextLayout {
    if (!Number.isFinite(baseFontPx) || baseFontPx <= 0) throw new RangeError("O tamanho da fonte deve ser finito e positivo.");
    const markupRuns = parseScientificMarkup(markup);
    const groups: MutableLayoutRun[] = [];
    const missing = new Map<string, MissingGlyph>();
    for (const run of markupRuns) {
      const size = effectiveSize(baseFontPx, run.baseline);
      for (const character of Array.from(run.text)) {
        let key = faceKeyForRun(run, false);
        let family: ArimoFaceFamily = "Arimo";
        if (!hasCharacter(this.faces[key], character)) {
          const fallbackKey = faceKeyForRun(run, true);
          if (hasCharacter(this.faces[fallbackKey], character)) {
            key = fallbackKey;
            family = "Arimo Greek";
          } else {
            const codePoint = codePointLabel(character);
            missing.set(codePoint, Object.freeze({ codePoint, character }));
          }
        }
        const missingCodePoint = hasCharacter(this.faces[key], character) ? undefined : codePointLabel(character);
        const text = missingCodePoint ? "[" + missingCodePoint + "]" : character;
        const previous = groups[groups.length - 1];
        const same = previous &&
          previous.family === family &&
          previous.fontWeight === (run.bold ? 700 : 400) &&
          previous.fontStyle === (run.italic ? "italic" : "normal") &&
          previous.fontSizePx === size &&
          previous.dyPx === baselineOffset(baseFontPx, run.baseline) &&
          previous.missingCodePoints.length === (missingCodePoint ? 1 : 0) &&
          (!missingCodePoint || previous.missingCodePoints[0] === missingCodePoint);
        if (same) {
          previous.sourceText += character;
          previous.text += text;
        } else {
          groups.push({
            sourceText: character,
            text,
            family,
            fontWeight: run.bold ? 700 : 400,
            fontStyle: run.italic ? "italic" : "normal",
            fontSizePx: size,
            dyPx: baselineOffset(baseFontPx, run.baseline),
            missingCodePoints: missingCodePoint ? [missingCodePoint] : [],
            face: this.faces[key],
          });
        }
      }
    }
    const runs = groups.map((group) => Object.freeze({
      sourceText: group.sourceText,
      text: group.text,
      family: group.family,
      fontWeight: group.fontWeight,
      fontStyle: group.fontStyle,
      fontSizePx: group.fontSizePx,
      dyPx: group.dyPx,
      widthPx: group.face.getAdvanceWidth(group.text, group.fontSizePx, { kerning: true }),
      missingCodePoints: Object.freeze([...group.missingCodePoints]),
    }));
    return Object.freeze({
      sourceText: plainScientificText(markup),
      runs: Object.freeze(runs),
      widthPx: runs.reduce((sum, run) => sum + run.widthPx, 0),
      missingGlyphs: Object.freeze([...missing.values()]),
    });
  }
}
