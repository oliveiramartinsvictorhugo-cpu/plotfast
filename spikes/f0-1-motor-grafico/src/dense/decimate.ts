/**
 * Decimação mínimo/máximo por coluna de pixels (tarefa 3 / spike 1b).
 *
 * Para traços densos, desenhar um ponto por amostra é desperdício: a tela tem,
 * digamos, 1.600 colunas de pixel. A decimação varre as amostras uma vez e,
 * para cada coluna de pixel do eixo x, guarda o MENOR e o MAIOR `y` que caem
 * nela. O desenho vira um zigue-zague de duas amostras por coluna, que preserva
 * picos e vales (ao contrário de "pegar 1 a cada N", que some com picos finos).
 *
 * Trabalha sobre `Float64Array` paralelos (`xs`, `ys`) ordenados por `x`
 * crescente — o formato que viaja barato entre Web Worker e interface.
 */

/**
 * Resultado da decimação: para cada coluna, o par (minY, maxY) em unidades de
 * DADOS. Colunas sem nenhuma amostra ficam marcadas em `filled`.
 *
 * Layout achatado para transferência barata: `values[2*c]` = minY da coluna c,
 * `values[2*c+1]` = maxY da coluna c.
 */
export interface DecimateResult {
  /** Número de colunas de pixel. */
  columns: number;
  /** Pares (minY, maxY) por coluna, em unidades de dados. */
  values: Float32Array;
  /** `filled[c] === 1` se a coluna c recebeu ao menos uma amostra. */
  filled: Uint8Array;
}

export interface DecimateInput {
  xs: Float64Array;
  ys: Float64Array;
  /** Janela visível do eixo x em unidades de dados: `[xMin, xMax]`. */
  xDomain: [number, number];
  /** Número de colunas de pixel (largura útil do gráfico em px). */
  columns: number;
}

/**
 * Decima por coluna de pixels. Uma única passagem O(n) sobre as amostras
 * visíveis; assume `xs` ordenado (usa busca binária para achar o início da
 * janela e para no fim).
 */
export function decimateMinMax(input: DecimateInput): DecimateResult {
  const { xs, ys, columns } = input;
  const [xMin, xMax] = input.xDomain;
  const span = xMax - xMin;

  const values = new Float32Array(columns * 2);
  const filled = new Uint8Array(columns);
  if (span <= 0 || columns <= 0) {
    return { columns, values, filled };
  }

  const invSpan = columns / span;
  const n = xs.length;

  // Primeira amostra com x >= xMin (busca binária em array ordenado).
  let i = lowerBound(xs, xMin);
  // Inclui uma amostra à esquerda da janela para o traço não "flutuar" na borda.
  if (i > 0) i -= 1;

  for (; i < n; i++) {
    const x = xs[i];
    if (x > xMax) break;

    // Coluna de pixel desta amostra.
    let col = Math.floor((x - xMin) * invSpan);
    if (col < 0) col = 0;
    else if (col >= columns) col = columns - 1;

    const y = ys[i];
    const base = col * 2;
    if (filled[col] === 0) {
      values[base] = y; // min
      values[base + 1] = y; // max
      filled[col] = 1;
    } else {
      if (y < values[base]) values[base] = y;
      if (y > values[base + 1]) values[base + 1] = y;
    }
  }

  return { columns, values, filled };
}

/** Índice da primeira posição cujo valor é >= `target` (array ordenado). */
function lowerBound(arr: Float64Array, target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
