/** Descriptive statistics; quantiles use Hyndman–Fan type 7 (linear interpolation). */
export const QUANTILE_METHOD = "Hyndman–Fan tipo 7 (interpolação linear)" as const;

export interface DescriptiveStatistics {
  nUsed: number; includedCount: number; emptyCount: number; errorCount: number; excludedCount: number;
  sum: number | null; mean: number | null; median: number | null; standardDeviation: number | null;
  variance: number | null; standardError: number | null; min: number | null; max: number | null;
  q1: number | null; q3: number | null; percentile: number | null; percentileInput: number; quantileMethod: typeof QUANTILE_METHOD;
  undefinedReasons: Partial<Record<"sum" | "mean" | "median" | "variance" | "standardDeviation" | "standardError" | "min" | "max" | "q1" | "q3" | "percentile", string>>;
}
export type DetailedStatistics = DescriptiveStatistics;

/** Compatibility API retained for callers using the original statistics name. */
export function descriptiveStatistics(values: readonly (number | null)[], included?: readonly boolean[]): DescriptiveStatistics {
  return describeValues(values, { included });
}

export function describeValues(values: readonly (number | string | null | undefined)[], options: { included?: readonly boolean[]; errors?: readonly boolean[]; percentile?: number } = {}): DescriptiveStatistics {
  const p = options.percentile ?? 50;
  if (!Number.isFinite(p) || p < 0 || p > 100) throw new RangeError("Percentil deve estar entre 0 e 100.");
  if (options.included && options.included.length !== values.length || options.errors && options.errors.length !== values.length) throw new RangeError("Máscaras/diagnósticos com tamanho diferente dos valores.");
  const finite: number[] = []; let emptyCount = 0, errorCount = 0, excludedCount = 0;
  for (let index = 0; index < values.length; index++) {
    if (options.included?.[index] === false) { excludedCount++; continue; }
    const raw = values[index];
    if (options.errors?.[index] || typeof raw === "string" && raw.trim() !== "" && !Number.isFinite(Number(raw))) { errorCount++; continue; }
    if (raw == null || typeof raw === "string" && raw.trim() === "") { emptyCount++; continue; }
    const value = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(value)) errorCount++; else finite.push(value);
  }
  const nUsed = finite.length;
  finite.sort((a, b) => a - b);
  let sum: number | null = null, mean: number | null = null, variance: number | null = null;
  if (nUsed) { sum = finite.reduce((total, value) => total + value, 0); mean = sum / nUsed; }
  if (nUsed > 1) variance = finite.reduce((total, value) => total + (value - mean!) ** 2, 0) / (nUsed - 1);
  const quantile = (fraction: number): number | null => {
    if (!nUsed) return null;
    const position = (nUsed - 1) * fraction, lower = Math.floor(position), upper = Math.ceil(position);
    return finite[lower]! + (finite[upper]! - finite[lower]!) * (position - lower);
  };
  const undefinedReasons: DescriptiveStatistics["undefinedReasons"] = {};
  if (!nUsed) for (const key of ["sum", "mean", "median", "min", "max", "q1", "q3", "percentile"] as const) undefinedReasons[key] = "Nenhum valor finito incluído.";
  if (nUsed < 2) for (const key of ["variance", "standardDeviation", "standardError"] as const) undefinedReasons[key] = "São necessários pelo menos dois valores finitos incluídos (n ≥ 2).";
  const standardDeviation = variance === null ? null : Math.sqrt(variance);
  return { nUsed, includedCount: values.length - excludedCount, emptyCount, errorCount, excludedCount, sum, mean,
    median: quantile(.5), standardDeviation, variance, standardError: standardDeviation === null ? null : standardDeviation / Math.sqrt(nUsed),
    min: nUsed ? finite[0]! : null, max: nUsed ? finite[nUsed - 1]! : null, q1: quantile(.25), q3: quantile(.75),
    percentile: quantile(p / 100), percentileInput: p, quantileMethod: QUANTILE_METHOD, undefinedReasons };
}
