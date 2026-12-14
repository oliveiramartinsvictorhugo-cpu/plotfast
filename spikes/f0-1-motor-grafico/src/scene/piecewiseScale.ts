import { scaleLinear, type ScaleLinear } from "d3-scale";
import type { AxisBreakSpec } from "./types";

/**
 * Escala linear por partes (piecewise) para a quebra de eixo.
 *
 * O eixo deixa de ser uma única escala e passa a ser uma lista de TRECHOS
 * visíveis, cada um com sua própria `scaleLinear` e seu retângulo de recorte,
 * separados por uma folga (`gap`). A faixa removida não existe no desenho
 * (Seção 26, "A quebra de eixo").
 *
 * Trabalha em um sistema de pixels crescente `[pxStart, pxEnd]` (comprimento
 * do eixo). O chamador decide o sentido: para o eixo `y` do SVG, basta passar
 * `pxStart`/`pxEnd` já invertidos (base embaixo).
 */

/** Um trecho visível do eixo. */
export interface AxisSegment {
  /** Domínio de dados coberto por este trecho: `[lo, hi]` (lo < hi). */
  domain: [number, number];
  /** Faixa de pixels ocupada por este trecho: `[pxLo, pxHi]` (pxLo < pxHi). */
  pixelRange: [number, number];
  /** Escala de dados -> pixel deste trecho. */
  scale: ScaleLinear<number, number>;
}

/** Uma fronteira de quebra entre dois trechos, já posicionada em pixels. */
export interface BreakBoundary {
  spec: AxisBreakSpec;
  /** Valor de dados onde o trecho anterior termina (`from`). */
  fromValue: number;
  /** Valor de dados onde o trecho seguinte começa (`to`). */
  toValue: number;
  /** Centro da folga, em pixels (onde a marca é desenhada). */
  pixelCenter: number;
  /** Metade da folga, em pixels (meia-altura da marca). */
  pixelHalfGap: number;
}

export interface PiecewiseScale {
  segments: AxisSegment[];
  boundaries: BreakBoundary[];
  /**
   * Mapeia um valor de dados para pixel. Retorna `null` se o valor cai dentro
   * de uma faixa removida (não deve ser desenhado).
   */
  scale(value: number): number | null;
  /** Domínio total do eixo. */
  domain: [number, number];
}

interface BuildOptions {
  domain: [number, number];
  /** Pixel do início do domínio (valor mínimo). */
  pxStart: number;
  /** Pixel do fim do domínio (valor máximo). */
  pxEnd: number;
  breaks?: AxisBreakSpec[];
  /** Pixels por milímetro, para converter `gapMm` em pixels. */
  pxPerMm: number;
}

const DEFAULT_GAP_MM = 1.5;

/**
 * Normaliza e valida as quebras: ordena por `from`, descarta as que caem fora
 * do domínio e rejeita quebras sobrepostas.
 */
function normalizeBreaks(
  breaks: AxisBreakSpec[],
  [domLo, domHi]: [number, number],
): AxisBreakSpec[] {
  const valid = breaks
    .map((b) => ({ ...b, from: Math.min(b.from, b.to), to: Math.max(b.from, b.to) }))
    .filter((b) => b.to > domLo && b.from < domHi)
    .sort((a, b) => a.from - b.from);

  for (let i = 1; i < valid.length; i++) {
    if (valid[i].from < valid[i - 1].to) {
      throw new Error(
        `Quebras de eixo sobrepostas: [${valid[i - 1].from}, ${valid[i - 1].to}] e [${valid[i].from}, ${valid[i].to}].`,
      );
    }
  }
  if (valid.length > 3) {
    throw new Error("Máximo de 3 quebras por eixo (Seção 26).");
  }
  return valid;
}

/**
 * Constrói a escala por partes. Com `breaks` vazio, degenera para uma única
 * escala linear sobre todo o domínio.
 */
export function buildPiecewiseScale(opts: BuildOptions): PiecewiseScale {
  const { domain, pxStart, pxEnd, pxPerMm } = opts;
  const [domLo, domHi] = domain;
  if (domHi <= domLo) {
    throw new Error(`Domínio inválido: [${domLo}, ${domHi}].`);
  }

  const breaks = normalizeBreaks(opts.breaks ?? [], domain);

  // Comprimento (magnitude) e sentido do eixo em pixels. `dir` é +1 quando os
  // pixels crescem (eixo x) e -1 quando decrescem (eixo y do SVG, base embaixo).
  const totalLenPx = Math.abs(pxEnd - pxStart);
  const dir = Math.sign(pxEnd - pxStart) || 1;

  // Sem quebra: trecho único.
  if (breaks.length === 0) {
    const scale = scaleLinear().domain(domain).range([pxStart, pxEnd]);
    const segment: AxisSegment = {
      domain: [domLo, domHi],
      pixelRange: [pxStart, pxEnd],
      scale,
    };
    return makeScale([segment], [], domain);
  }

  // Trechos de dados: partem do domínio e cortam nas faixas removidas.
  const dataSegments: [number, number][] = [];
  let cursor = domLo;
  for (const b of breaks) {
    dataSegments.push([cursor, b.from]);
    cursor = b.to;
  }
  dataSegments.push([cursor, domHi]);

  // Folgas em pixels (magnitude), uma por quebra.
  const gapsPx = breaks.map((b) => (b.gapMm ?? DEFAULT_GAP_MM) * pxPerMm);
  const totalGapPx = gapsPx.reduce((s, g) => s + g, 0);
  const usableLenPx = totalLenPx - totalGapPx;
  if (usableLenPx <= 0) {
    throw new Error("Folgas das quebras maiores que o comprimento do eixo.");
  }

  // Fração de pixels de cada trecho (soma 1).
  const fractions = computeSegmentFractions(dataSegments, breaks);

  // Monta trechos avançando de `pxStart` para `pxEnd` no sentido `dir`,
  // intercalando as folgas. `pxLo`/`pxHi` guardam as pontas na ordem de dados
  // (lo = valor de dados menor), independentemente do sentido do pixel.
  const segments: AxisSegment[] = [];
  const boundaries: BreakBoundary[] = [];
  let px = pxStart;
  for (let i = 0; i < dataSegments.length; i++) {
    const segLen = fractions[i] * usableLenPx;
    const pxA = px; // ponta correspondente ao menor valor de dados do trecho
    const pxB = px + dir * segLen; // ponta correspondente ao maior valor
    const [dLo, dHi] = dataSegments[i];
    segments.push({
      domain: [dLo, dHi],
      pixelRange: [pxA, pxB],
      scale: scaleLinear().domain([dLo, dHi]).range([pxA, pxB]),
    });
    px = pxB;

    // Após cada trecho (exceto o último) vem uma folga + fronteira de quebra.
    if (i < breaks.length) {
      const gap = gapsPx[i];
      boundaries.push({
        spec: breaks[i],
        fromValue: breaks[i].from,
        toValue: breaks[i].to,
        pixelCenter: px + dir * (gap / 2),
        pixelHalfGap: gap / 2,
      });
      px += dir * gap;
    }
  }

  return makeScale(segments, boundaries, domain);
}

/**
 * Fração de pixels por trecho.
 * - Automático (nenhuma `position`): mesma escala em todos os trechos, ou seja,
 *   os pixels se dividem proporcionalmente à largura de dados de cada trecho.
 * - Com `position` em uma quebra: a fração antes dessa quebra é fixada; os
 *   demais trechos dividem o restante proporcionalmente aos seus dados.
 */
function computeSegmentFractions(
  dataSegments: [number, number][],
  breaks: AxisBreakSpec[],
): number[] {
  const widths = dataSegments.map(([lo, hi]) => hi - lo);

  // Caso simples: nenhuma posição manual -> proporcional aos dados.
  const anyManual = breaks.some((b) => b.position !== undefined);
  if (!anyManual) {
    const totalWidth = widths.reduce((s, w) => s + w, 0);
    return widths.map((w) => w / totalWidth);
  }

  // Suporte do spike: uma única quebra com `position` (caso DRX da Seção 26).
  // Trecho 0 recebe `position`; o restante divide `1 - position` por dados.
  if (breaks.length === 1 && breaks[0].position !== undefined) {
    const pos = clamp01(breaks[0].position);
    const restWidths = widths.slice(1);
    const restTotal = restWidths.reduce((s, w) => s + w, 0);
    const fractions = [pos];
    for (const w of restWidths) {
      fractions.push((1 - pos) * (w / restTotal));
    }
    return fractions;
  }

  // Múltiplas posições manuais: fora do escopo do spike; cai para proporcional.
  const totalWidth = widths.reduce((s, w) => s + w, 0);
  return widths.map((w) => w / totalWidth);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function makeScale(
  segments: AxisSegment[],
  boundaries: BreakBoundary[],
  domain: [number, number],
): PiecewiseScale {
  const scale = (value: number): number | null => {
    for (const seg of segments) {
      const [lo, hi] = seg.domain;
      if (value >= lo && value <= hi) {
        return seg.scale(value);
      }
    }
    return null; // dentro de uma faixa removida
  };
  return { segments, boundaries, scale, domain };
}
