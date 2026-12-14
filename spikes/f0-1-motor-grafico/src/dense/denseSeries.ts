/**
 * Conjunto de dados denso e DETERMINÍSTICO para o teste de desempenho (spike
 * 1b): 3 curvas somando ~200 mil pontos, em `Float64Array` paralelos, com
 * picos finos para a decimação ter o que preservar.
 */

export interface DenseCurve {
  id: string;
  color: string;
  xs: Float64Array;
  ys: Float64Array;
}

export interface DenseDataset {
  curves: DenseCurve[];
  /** Domínio x total (compartilhado pelas curvas). */
  xDomain: [number, number];
  /** Domínio y total (envolve todas as curvas). */
  yDomain: [number, number];
  /** Total de pontos somando todas as curvas. */
  totalPoints: number;
}

/** PRNG determinístico (mulberry32) para ruído reprodutível. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COLORS = ["#2563eb", "#dc2626", "#16a34a"];

/**
 * Gera `curves` curvas, cada uma com `pointsPerCurve` amostras em `x ∈ [0, 1]`.
 * Padrão: 3 curvas × 66.667 ≈ 200 mil pontos.
 */
export function makeDenseDataset(
  pointsPerCurve = 66_667,
  curveCount = 3,
): DenseDataset {
  const curves: DenseCurve[] = [];
  let yLo = Infinity;
  let yHi = -Infinity;

  for (let c = 0; c < curveCount; c++) {
    const xs = new Float64Array(pointsPerCurve);
    const ys = new Float64Array(pointsPerCurve);
    const rand = mulberry32(1000 + c * 7919);

    const baseFreq = 6 + c * 4; // ondas lentas distintas por curva
    const spikeFreq = 120 + c * 40; // detalhe fino que só a decimação preserva
    const offset = c * 2.2;

    for (let i = 0; i < pointsPerCurve; i++) {
      const x = i / (pointsPerCurve - 1); // 0..1
      const slow = Math.sin((x * baseFreq + offset) * Math.PI);
      const fast = 0.35 * Math.sin(x * spikeFreq * Math.PI);
      const noise = (rand() - 0.5) * 0.25;
      // Pico fino ocasional (vale para ver a decimação segurar o extremo).
      const spike = i % 5000 === 0 ? (c + 1) * 1.5 : 0;
      const y = offset + slow + fast + noise + spike;
      xs[i] = x;
      ys[i] = y;
      if (y < yLo) yLo = y;
      if (y > yHi) yHi = y;
    }

    curves.push({ id: `dense-${c}`, color: COLORS[c % COLORS.length], xs, ys });
  }

  const pad = (yHi - yLo) * 0.05;
  return {
    curves,
    xDomain: [0, 1],
    yDomain: [yLo - pad, yHi + pad],
    totalPoints: curves.reduce((s, cv) => s + cv.xs.length, 0),
  };
}
