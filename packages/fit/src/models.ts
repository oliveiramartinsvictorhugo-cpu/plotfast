import type { FitModelId } from "./contract.js";

export type FitParameterUnit = "y" | "x" | "y/x" | "dimensionless";

export interface FitModelParameterDescriptor {
  readonly name: string;
  readonly unit: FitParameterUnit;
  readonly domain: "finite" | "positive";
}

export interface FitModelDescriptor {
  readonly id: FitModelId;
  readonly version: "1.0.0";
  readonly equation: string;
  readonly parameters: readonly FitModelParameterDescriptor[];
}

/**
 * Versioned first-release model metadata. Parameter units are relative to the
 * request arrays: x has the input x unit, y has the input y unit.
 */
export const FIT_MODELS = {
  linear: {
    id: "linear",
    version: "1.0.0",
    equation: "y = intercept + slope*x",
    parameters: [
      { name: "intercept", unit: "y", domain: "finite" },
      { name: "slope", unit: "y/x", domain: "finite" },
    ],
  },
  gaussian: {
    id: "gaussian",
    version: "1.0.0",
    equation: "y = baseline + amplitude*exp(-0.5*((x-center)/sigma)^2)",
    parameters: [
      { name: "baseline", unit: "y", domain: "finite" },
      { name: "amplitude", unit: "y", domain: "finite" },
      { name: "center", unit: "x", domain: "finite" },
      { name: "sigma", unit: "x", domain: "positive" },
    ],
  },
  exponential: {
    id: "exponential",
    version: "1.0.0",
    equation: "y = offset + amplitude*exp(-x/tau)",
    parameters: [
      { name: "offset", unit: "y", domain: "finite" },
      { name: "amplitude", unit: "y", domain: "finite" },
      { name: "tau", unit: "x", domain: "positive" },
    ],
  },
} as const satisfies Record<FitModelId, FitModelDescriptor>;

export const FIT_MODEL_IDS = Object.freeze(
  Object.keys(FIT_MODELS) as FitModelId[],
);

export function getFitModel(id: FitModelId): FitModelDescriptor {
  return FIT_MODELS[id];
}
