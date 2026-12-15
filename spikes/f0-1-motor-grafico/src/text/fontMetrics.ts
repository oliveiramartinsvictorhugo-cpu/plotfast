// O build ESM do opentype.js expõe membros nomeados (sem export default);
// o `@types` declara default, então importamos por namespace para pegar ambos.
import * as opentype from "opentype.js";
import type { Font } from "opentype.js";
import type { Baseline, TextRun } from "./markup";

// Este módulo é PURO (sem imports de asset do Vite), para poder ser usado
// também em Node/testes. O carregamento das URLs das fontes do Vite fica em
// `loadArimo.ts`.

export type FaceKey = "normal" | "bold" | "italic" | "boldItalic";

/** Fração do tamanho de fonte usada por sub/sobrescrito. */
export const SUBSUP_SCALE = 0.7;
/** Deslocamento vertical de sub/sobrescrito, como fração do tamanho de fonte. */
export const SUB_DY = 0.2;
export const SUP_DY = -0.35;

export interface RunLayout {
  run: TextRun;
  /** Tamanho de fonte efetivo (px) deste trecho. */
  fontSizePx: number;
  /** Largura de avanço (px), medida no arquivo da fonte. */
  widthPx: number;
  /** Deslocamento vertical relativo à linha de base normal (px). */
  dyPx: number;
  /** Família/estilo resolvidos para o `<tspan>`. */
  fontWeight: 400 | 700;
  fontStyle: "normal" | "italic";
}

export class ArimoFontSet {
  private faces: Record<FaceKey, Font>;
  /** CSS `@font-face` com as 4 faces embutidas em base64 (para o SVG). */
  readonly fontFaceCss: string;
  readonly familyName = "Arimo";

  private constructor(
    faces: Record<FaceKey, Font>,
    fontFaceCss: string,
  ) {
    this.faces = faces;
    this.fontFaceCss = fontFaceCss;
  }

  /**
   * Busca os 4 WOFF por `fetch` das URLs fornecidas e constrói o conjunto.
   * No webview, passe as URLs do Vite (ver `loadArimo.ts`).
   */
  static async loadFromUrls(urls: Record<FaceKey, string>): Promise<ArimoFontSet> {
    const buffers = {} as Record<FaceKey, ArrayBuffer>;
    for (const key of Object.keys(urls) as FaceKey[]) {
      const res = await fetch(urls[key]);
      buffers[key] = await res.arrayBuffer();
    }
    return ArimoFontSet.fromBuffers(buffers);
  }

  /** Constrói a partir de buffers já carregados (usado em testes/Node). */
  static fromBuffers(buffers: Record<FaceKey, ArrayBuffer>): ArimoFontSet {
    const styleOf: Record<FaceKey, [400 | 700, "normal" | "italic"]> = {
      normal: [400, "normal"],
      bold: [700, "normal"],
      italic: [400, "italic"],
      boldItalic: [700, "italic"],
    };

    const faces = {} as Record<FaceKey, Font>;
    const cssParts: string[] = [];
    for (const key of Object.keys(styleOf) as FaceKey[]) {
      const buf = buffers[key];
      faces[key] = opentype.parse(buf);
      const [weight, style] = styleOf[key];
      const b64 = toBase64(new Uint8Array(buf));
      cssParts.push(
        `@font-face{font-family:'Arimo';font-style:${style};font-weight:${weight};` +
          `src:url('data:font/woff;base64,${b64}') format('woff');}`,
      );
    }
    return new ArimoFontSet(faces, cssParts.join("\n"));
  }

  private faceFor(run: TextRun): Font {
    if (run.bold && run.italic) return this.faces.boldItalic;
    if (run.bold) return this.faces.bold;
    if (run.italic) return this.faces.italic;
    return this.faces.normal;
  }

  /** Mede e posiciona um trecho para um tamanho de fonte base (px). */
  layoutRun(run: TextRun, baseFontPx: number): RunLayout {
    const scaled = run.baseline === "normal" ? baseFontPx : baseFontPx * SUBSUP_SCALE;
    const face = this.faceFor(run);
    const widthPx = face.getAdvanceWidth(run.text, scaled);
    const dyPx = dyFor(run.baseline, baseFontPx);
    return {
      run,
      fontSizePx: scaled,
      widthPx,
      dyPx,
      fontWeight: run.bold ? 700 : 400,
      fontStyle: run.italic ? "italic" : "normal",
    };
  }

  /** Mede e posiciona uma sequência de trechos. */
  layout(runs: TextRun[], baseFontPx: number): RunLayout[] {
    return runs.map((r) => this.layoutRun(r, baseFontPx));
  }

  /** Largura total (px) de uma lista de trechos já posicionados. */
  totalWidth(layouts: RunLayout[]): number {
    return layouts.reduce((s, l) => s + l.widthPx, 0);
  }
}

function dyFor(baseline: Baseline, baseFontPx: number): number {
  if (baseline === "sub") return baseFontPx * SUB_DY;
  if (baseline === "sup") return baseFontPx * SUP_DY;
  return 0;
}

/** Base64 de um Uint8Array sem depender de Node `Buffer` (roda no webview). */
function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  // `btoa` existe no webview; no Node de teste, cai no Buffer.
  if (typeof btoa === "function") return btoa(binary);
  return (globalThis as { Buffer?: { from(s: string, e: string): { toString(e: string): string } } })
    .Buffer!.from(binary, "binary")
    .toString("base64");
}
