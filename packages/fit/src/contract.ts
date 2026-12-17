/** Public request/result contract for curve fitting. */

export type FitModelId = "linear" | "gaussian" | "exponential";
export type FitEngine = "auto" | "native" | "wasm" | "ts";
export type FitWeights = "none" | "sigma" | "common-scale";
export type FitStatus = "converged" | "no-convergence" | "failed";
export type FitWarningCode =
  | "parameter-at-bound"
  | "uncertainty-unavailable"
  | "rank-deficient"
  | "condition-limit"
  | "no-convergence";

/** All units are the units of the corresponding input x or y arrays. */
export interface FitParameterRequest {
  readonly name: string;
  readonly value: number;
  readonly fixed?: boolean;
  readonly lower?: number;
  readonly upper?: number;
}

export interface FitDataBlock {
  /** Stable dataset identifier supplied by the host; no data lookup occurs here. */
  readonly dataset: string;
  readonly x: Float64Array;
  readonly y: Float64Array;
  /** Optional standard deviations, in the same units as y. */
  readonly sigma?: Float64Array;
  /** 1 includes a point; 0 excludes it by explicit user choice. */
  readonly include: Uint8Array;
}

export interface FitSolverOptions {
  readonly maxIterations: number;
  readonly functionTol: number;
  readonly gradientTol: number;
  readonly parameterTol: number;
}

/** Defaults matching the legacy Ceres configuration documented by the ABI. */
export const FIT_DEFAULT_OPTIONS: Readonly<FitSolverOptions> = Object.freeze({
  maxIterations: 500,
  functionTol: 1e-12,
  gradientTol: 1e-10,
  parameterTol: 1e-12,
});

export interface FitRequest {
  readonly model: { readonly id: FitModelId; readonly version: string };
  /** F1-3 initially accepts exactly one independent block per request. */
  readonly blocks: readonly [FitDataBlock];
  readonly params: readonly FitParameterRequest[];
  readonly weights: FitWeights;
  readonly engine: FitEngine;
  readonly options: FitSolverOptions;
}

export interface FitEngineIdentity {
  readonly name: string;
  readonly version: string;
  /** SHA-256 of the engine artifact when the host can provide it. */
  readonly sha256?: string;
}

export interface FitParameterResult {
  readonly name: string;
  readonly value: number;
  readonly fixed: boolean;
  readonly se?: number;
  readonly ci95?: readonly [number, number];
  readonly atBound?: "lower" | "upper";
}

export interface FitDiagnostics {
  readonly iterations?: number;
  readonly dof?: number;
  readonly rank?: number;
  readonly condition?: number;
}

export interface FitWarning {
  readonly code: FitWarningCode;
  readonly message: string;
  readonly parameter?: string;
}

/** Fields that could not be computed are omitted; unknown error is never zero. */
export interface FitResult {
  readonly status: FitStatus;
  readonly engine: FitEngineIdentity;
  /** Ceres convention: one half of the objective sum of squares. */
  readonly cost?: number;
  /** Unweighted residual sum of squares in the input y units. */
  readonly rss?: number;
  readonly weightedRss?: number;
  readonly diagnostics: FitDiagnostics;
  readonly params: readonly FitParameterResult[];
  /** Row-major covariance over free parameters, when valid and available. */
  readonly covariance?: Float64Array;
  readonly warnings: readonly FitWarning[];
}

/** Compact solver output returned by a host; arrays follow included-point order. */
export interface FitExecutionResult {
  readonly result: FitResult;
  readonly x: Float64Array;
  readonly fitted: Float64Array;
  readonly residuals: Float64Array;
  readonly progress: number;
}

export type FitErrorCode =
  | "unsupported-model"
  | "unsupported-version"
  | "invalid-request"
  | "invalid-data"
  | "invalid-parameters"
  | "insufficient-data"
  | "engine-unavailable"
  | "engine-failed"
  | "cancelled";

export interface FitErrorDetail {
  readonly field?: string;
  readonly index?: number;
}

/** Typed error shape shared by request validation and engine adapters. */
export class FitError extends Error {
  readonly code: FitErrorCode;
  readonly detail?: FitErrorDetail;

  constructor(code: FitErrorCode, message: string, detail?: FitErrorDetail) {
    super(message);
    this.name = "FitError";
    this.code = code;
    this.detail = detail;
  }
}
