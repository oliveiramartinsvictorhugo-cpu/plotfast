import { describe, expect, it } from "vitest";
import { describeValues, QUANTILE_METHOD } from "./statistics.js";

describe("descriptiveStatistics", () => {
  it("calculates descriptive metrics with sample variance and type 7 quartiles", () => {
    expect(describeValues([1, 2, 3, 4])).toMatchObject({ nUsed: 4, sum: 10, mean: 2.5, median: 2.5, q1: 1.75, q3: 3.25, variance: 5 / 3, standardError: Math.sqrt(5 / 12), min: 1, max: 4 });
  });
  it("reports missing, errors, excluded values, and undefined small-sample metrics", () => {
    expect(describeValues([null, NaN, 7, 99], { included: [true, true, true, false] })).toMatchObject({ nUsed: 1, emptyCount: 1, errorCount: 1, excludedCount: 1, variance: null, standardDeviation: null, standardError: null });
    expect(describeValues([])).toMatchObject({ nUsed: 0, sum: null, mean: null, median: null, min: null, max: null });
  });
});

describe("describeValues audit and percentile options", () => {
  it("reports separate excluded, empty and error counts with a selected percentile", () => {
    const result = describeValues(["2", null, "bad", 5, 99, NaN], { included: [true, true, true, true, false, true], errors: [false, false, false, false, false, true], percentile: 90 });
    expect(result).toMatchObject({ nUsed: 2, sum: 7, mean: 3.5, percentile: 4.7, percentileInput: 90, emptyCount: 1, errorCount: 2, excludedCount: 1, includedCount: 5, quantileMethod: QUANTILE_METHOD });
  });
  it("rejects invalid percentiles and explains undefined sample metrics", () => {
    expect(() => describeValues([1], { percentile: 100.1 })).toThrow("Percentil");
    expect(() => describeValues([1], { included: [] })).toThrow("Máscara");
    expect(describeValues([1]).undefinedReasons.standardError).toContain("n ≥ 2");
  });
});
