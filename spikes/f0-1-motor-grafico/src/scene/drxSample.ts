import type { DataPoint, FigureSpec } from "./types";

/**
 * Gera um padrão de DRX sintético e DETERMINÍSTICO para o teste de aceite da
 * quebra de eixo (Seção 26, "Teste de aceite"; requirement 1 do Spike F0-1):
 *
 * - um pico dominante com ~18.475 contagens;
 * - dez picos secundários com intensidades entre 400 e 1.600 contagens;
 * - eixo x em 2θ (graus), eixo y em contagens;
 * - quebra de eixo de 2.400 a 17.000 no eixo `y`.
 *
 * Determinístico: sem ruído aleatório, para a saída SVG sair igual byte a byte
 * entre execuções e sistemas.
 */

const DOMINANT_COUNTS = 18475;

/** Posição (2θ) e intensidade (contagens) de cada pico. */
interface Peak {
  twoTheta: number;
  intensity: number;
  /** Largura a meia altura, em graus 2θ. */
  fwhm: number;
}

/** Pico dominante + dez secundários entre 400 e 1600 contagens. */
const PEAKS: Peak[] = [
  { twoTheta: 31.8, intensity: DOMINANT_COUNTS, fwhm: 0.22 },
  { twoTheta: 22.4, intensity: 420, fwhm: 0.18 },
  { twoTheta: 28.1, intensity: 1580, fwhm: 0.2 },
  { twoTheta: 34.6, intensity: 760, fwhm: 0.2 },
  { twoTheta: 36.9, intensity: 1190, fwhm: 0.22 },
  { twoTheta: 40.2, intensity: 540, fwhm: 0.24 },
  { twoTheta: 45.7, intensity: 980, fwhm: 0.26 },
  { twoTheta: 50.3, intensity: 630, fwhm: 0.28 },
  { twoTheta: 54.1, intensity: 1420, fwhm: 0.3 },
  { twoTheta: 57.8, intensity: 470, fwhm: 0.32 },
  { twoTheta: 62.5, intensity: 1050, fwhm: 0.34 },
];

/** Perfil gaussiano de um pico em 2θ. */
function gaussian(twoTheta: number, peak: Peak): number {
  const sigma = peak.fwhm / 2.354820045; // FWHM -> sigma
  const d = twoTheta - peak.twoTheta;
  return peak.intensity * Math.exp(-(d * d) / (2 * sigma * sigma));
}

/**
 * Amostra o difratograma num passo fixo em 2θ.
 * @param start 2θ inicial (graus)
 * @param end 2θ final (graus)
 * @param step passo (graus)
 */
/** Linha de base plana e determinística (sem ruído). */
const BASELINE = 35;

/** Intensidade total (linha de base + todos os picos) em um dado 2θ. */
function intensityAt(twoTheta: number): number {
  let y = BASELINE;
  for (const p of PEAKS) {
    y += gaussian(twoTheta, p);
  }
  return y;
}

export function makeDrxPattern(start = 20, end = 65, step = 0.02): DataPoint[] {
  // Amostras do grid regular.
  const grid: number[] = [];
  const n = Math.round((end - start) / step);
  for (let i = 0; i <= n; i++) {
    grid.push(start + i * step);
  }
  // Garante uma amostra EXATA no centro de cada pico, para o ápice (e o máximo
  // cortado da quebra de eixo) cair sobre um ponto real do difratograma.
  for (const p of PEAKS) {
    grid.push(p.twoTheta);
  }
  grid.sort((a, b) => a - b);

  return grid.map((x) => ({ x, y: intensityAt(x) }));
}

/**
 * Intensidade NOMINAL do pico dominante (18.475 contagens), conforme o caso da
 * Seção 26. O máximo REAL do difratograma é um pouco maior (linha de base +
 * caudas dos vizinhos) e é ele que o rótulo `label_max` exibe.
 */
export const DRX_MAX_COUNTS = DOMINANT_COUNTS;

/**
 * `FigureSpec` do caso DRX com a quebra de eixo de 2.400 a 17.000 no eixo `y`,
 * usando `position: 0.72` como no exemplo da Seção 26 (os picos pequenos ficam
 * com 72% da altura).
 */
export function makeDrxFigureSpec(): FigureSpec {
  const points = makeDrxPattern();
  return {
    id: "drx-demo",
    widthMm: 160,
    heightMm: 110,
    margins: { top: 8, right: 8, bottom: 16, left: 20 },
    x: {
      // Marcação científica: 2θ com unidade; demonstra <i> e texto normal.
      label: "<i>2θ</i> (°)",
      domain: [20, 65],
    },
    y: {
      label: "Intensidade (contagens)",
      domain: [0, 19500],
      breaks: [
        {
          from: 2400,
          to: 17000,
          position: 0.72,
          gapMm: 1.5,
          mark: "slash",
          bothSides: true,
          labelMax: true,
        },
      ],
    },
    series: [
      {
        id: "pattern",
        label: "DRX sintético",
        color: "#2563eb",
        points,
      },
    ],
  };
}
