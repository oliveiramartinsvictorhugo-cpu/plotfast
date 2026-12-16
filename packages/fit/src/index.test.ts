import { describe, expect, it } from "vitest";
import {
  FIT_DEFAULT_OPTIONS,
  FIT_MODEL_IDS,
  FIT_MODELS,
  FitError,
  getFitModel,
} from "./index.js";

describe("@plotfast/fit public contract metadata", () => {
  it("exports versioned descriptors in stable parameter order", () => {
    expect(FIT_MODEL_IDS).toEqual(["linear", "gaussian", "exponential"]);
    expect(FIT_MODELS.linear.parameters.map(({ name }) => name)).toEqual([
      "intercept",
      "slope",
    ]);
    expect(FIT_MODELS.gaussian.parameters.map(({ name }) => name)).toEqual([
      "baseline",
      "amplitude",
      "center",
      "sigma",
    ]);
    expect(FIT_MODELS.exponential.parameters.map(({ name }) => name)).toEqual([
      "offset",
      "amplitude",
      "tau",
    ]);
    expect(getFitModel("gaussian").version).toBe("1.0.0");
  });

  it("marks positive model parameters and input-relative units", () => {
    expect(getFitModel("gaussian").parameters.at(-1)).toMatchObject({
      name: "sigma",
      unit: "x",
      domain: "positive",
    });
    expect(getFitModel("exponential").parameters.at(-1)).toMatchObject({
      name: "tau",
      unit: "x",
      domain: "positive",
    });
    expect(getFitModel("linear").parameters[1]).toMatchObject({
      name: "slope",
      unit: "y/x",
    });
  });

  it("provides a typed error shape for contract consumers", () => {
    const error = new FitError("invalid-request", "Invalid fit request", {
      field: "blocks",
    });
    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe("invalid-request");
    expect(error.detail).toEqual({ field: "blocks" });
  });

  it("exports explicit solver defaults from the documented ABI settings", () => {
    expect(FIT_DEFAULT_OPTIONS).toEqual({
      maxIterations: 500,
      functionTol: 1e-12,
      gradientTol: 1e-10,
      parameterTol: 1e-12,
    });
  });
});
