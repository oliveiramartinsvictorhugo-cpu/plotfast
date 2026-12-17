import { describe, expect, it } from "vitest";
import { compileFormula, evaluateFormula, evaluateFormulaGraph, formulaOrder, formulaUnitWarning, FormulaSyntaxError } from "./formula.js";

describe("formula-v1 parser and vector evaluator", () => {
  it("parses arithmetic, logic and named columns without evaluating JavaScript", () => {
    const compiled = compileFormula("if(x >= 2 && !isnan, sqrt(x^2) + y, nan)");
    expect(compiled.dependencies).toEqual(["isnan", "x", "y"]);
    expect(() => compileFormula("globalThis.fetch('x')")).toThrow(FormulaSyntaxError);
    expect(() => compileFormula("x.constructor")).toThrow(FormulaSyntaxError);
    expect(() => compileFormula("fetch(x)")).toThrow("Função desconhecida");
    expect([...evaluateFormula("col(A) * 10", { A: new Float64Array([2, 3]) }, 2).values]).toEqual([20, 30]);
  });

  it("evaluates vector elementaries, aggregates, neighborhood and missing values", () => {
    const inputs = { x: new Float64Array([1, 2, Number.NaN, 4]), y: new Float64Array([2, 4, 6, 8]) };
    expect([...evaluateFormula("x + 2*y", inputs, 4).values]).toEqual([5, 10, Number.NaN, 20]);
    expect([...evaluateFormula("if(x > 1, x, 0)", inputs, 4).values]).toEqual([0, 2, Number.NaN, 4]);
    expect(evaluateFormula("mean(x)", inputs, 4).values[0]).toBeCloseTo(7 / 3);
    expect([...evaluateFormula("diff(y)", inputs, 4).values]).toEqual([Number.NaN, 2, 2, 2]);
    expect([...evaluateFormula("shift(y, 1)", inputs, 4).values]).toEqual([Number.NaN, 2, 4, 6]);
    expect(evaluateFormula("sqrt(x)", inputs, 4).values[2]).toBeNaN();
  });

  it("respects resource limits and reports syntax positions", () => {
    expect(() => compileFormula("x".repeat(4097))).toThrow(FormulaSyntaxError);
    expect(() => evaluateFormula("x", { x: new Float64Array(3) }, 5)).toThrow("comprimento incompatível");
    expect(() => compileFormula("x + @")).toThrowError(expect.objectContaining({ position: 4 }));
  });

  it("orders formula dependencies, skips manual/locked columns and rejects cycles", () => {
    const definitions = [
      { id: "c", expression: "b*2", unit: "K", mode: "automatic" as const },
      { id: "b", expression: "a+1", unit: "K", mode: "automatic" as const },
      { id: "manual", expression: "a*3", unit: null, mode: "manual" as const },
    ];
    expect(formulaOrder(definitions).map((item) => item.id)).toEqual(["b", "c", "manual"]);
    const result = evaluateFormulaGraph(definitions, { a: { values: new Float64Array([1, 2]), unit: "K", revision: 1 } }, 2);
    expect([...result.results.c!]).toEqual([4, 6]);
    expect(result.results.manual).toBeUndefined();
    expect(() => formulaOrder([{ id: "a", expression: "b+1", unit: null, mode: "automatic" }, { id: "b", expression: "a+1", unit: null, mode: "automatic" }])).toThrow("Ciclo");
  });

  it("warns about unlike units and accepts an explicit output unit", () => {
    const compiled = compileFormula("mass + volume");
    expect(formulaUnitWarning(compiled, { mass: "mg", volume: "mL" }, null)).toContain("Unidades incompatíveis");
    expect(formulaUnitWarning(compiled, { mass: "mg", volume: "mL" }, "custom")).toBeNull();
  });

  it("keeps neighborhood methods bounded and defines their numeric convention", () => {
    const inputs = { x: new Float64Array([0, 1, 2]), y: new Float64Array([0, 2, 4]) };
    expect([...evaluateFormula("rolling(y, 2)", inputs, 3).values]).toEqual([0, 1, 3]);
    expect([...evaluateFormula("deriv(y, x)", inputs, 3).values]).toEqual([2, 2, 2]);
    expect([...evaluateFormula("integ(y, x)", inputs, 3).values]).toEqual([0, 1, 4]);
    expect([...evaluateFormula("interp(x, y, x)", inputs, 3).values]).toEqual([0, 2, 4]);
    expect(() => evaluateFormula("rolling(y, 10001)", inputs, 3)).toThrow("Janela");
  });
});
