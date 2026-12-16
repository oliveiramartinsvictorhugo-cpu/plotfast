import type { NumericBuffer } from "./scene.js";

export type PeakBreakSuggestion =
  | Readonly<{ ok: true; from: number; to: number; highestIndex: number; secondIndex: number }>
  | Readonly<{ ok: false; reason: "insufficient_peaks" | "ambiguous_peaks" }>;

function finiteValue(values: NumericBuffer, index: number): number | undefined {
  const value = Number(values[index]);
  return Number.isFinite(value) ? value : undefined;
}

/** Suggests the interval between the two highest distinct local maxima; never mutates data. */
export function suggestPeakBreak(values: NumericBuffer): PeakBreakSuggestion {
  const peaks: Array<{ value: number; index: number }> = [];
  for (let index = 0; index < values.length; index += 1) {
    const value = finiteValue(values, index);
    if (value === undefined) continue;
    const previous = index > 0 ? finiteValue(values, index - 1) : undefined;
    const next = index + 1 < values.length ? finiteValue(values, index + 1) : undefined;
    const isPeak = (previous === undefined || value >= previous) &&
      (next === undefined || value >= next) &&
      ((previous !== undefined && value > previous) || (next !== undefined && value > next));
    if (isPeak) peaks.push({ value, index });
  }
  peaks.sort((left, right) => right.value - left.value || left.index - right.index);
  if (peaks.length < 2) return Object.freeze({ ok: false, reason: "insufficient_peaks" });
  const highest = peaks[0]!;
  const second = peaks.find((peak) => peak.value < highest.value);
  if (!second) return Object.freeze({ ok: false, reason: "ambiguous_peaks" });
  return Object.freeze({
    ok: true,
    from: second.value,
    to: highest.value,
    highestIndex: highest.index,
    secondIndex: second.index,
  });
}
