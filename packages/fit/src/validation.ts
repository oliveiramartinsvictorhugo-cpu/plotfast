import {
  FitError,
  type FitDataBlock,
  type FitModelId,
  type FitParameterRequest,
  type FitRequest,
} from "./contract.js";
import { FIT_MODELS } from "./models.js";

export interface PreparedFitParameter {
  readonly name: string;
  readonly initial: number;
  readonly fixed: boolean;
  /** Unbounded sides are represented as infinities for the native adapter. */
  readonly lower: number;
  readonly upper: number;
}

/**
 * Owned, compacted numeric payload for a native adapter. The `include` mask is
 * applied here, so native x/y/weights contain only explicitly included points.
 * This is an in-memory typed-array structure, never JSON serialization.
 */
export interface PreparedFitRequest {
  readonly model: FitModelId;
  readonly nativeModelId: 1 | 2 | 3;
  readonly modelVersion: string;
  readonly dataset: string;
  readonly x: Float64Array;
  readonly y: Float64Array;
  /** C ABI `w`: ones for unweighted fits, 1/sigma for sigma-weighted fits. */
  readonly weights: Float64Array;
  readonly weightMode: FitRequest["weights"];
  /** pf_fit_weight_mode: none=0, sigma=1, common-scale=2. */
  readonly nativeWeightMode: 0 | 1 | 2;
  readonly params: readonly PreparedFitParameter[];
  readonly options: FitRequest["options"];
}

const MAX_ITERATIONS = 100_000;
const SUPPORTED_ENGINES = new Set(["auto", "native", "wasm", "ts"]);
const SUPPORTED_WEIGHTS = new Set(["none", "sigma", "common-scale"]);

function fail(
  code: "unsupported-model" | "unsupported-version" | "invalid-request" | "invalid-data" | "invalid-parameters" | "insufficient-data",
  message: string,
  field?: string,
  index?: number,
): never {
  throw new FitError(code, message, { ...(field ? { field } : {}), ...(index === undefined ? {} : { index }) });
}

function isFloat64Array(value: unknown): value is Float64Array {
  return value instanceof Float64Array;
}

function assertPositiveFinite(value: number, field: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    fail("invalid-request", `${field} must be finite and greater than zero`, field);
  }
}

function validateBlock(block: FitDataBlock, sigmaWeighted: boolean): number[] {
  if (!block || typeof block !== "object") {
    fail("invalid-request", "A data block is required", "blocks");
  }
  if (typeof block.dataset !== "string" || block.dataset.trim().length === 0) {
    fail("invalid-request", "dataset must be a non-empty identifier", "blocks[0].dataset");
  }
  if (!isFloat64Array(block.x) || !isFloat64Array(block.y)) {
    fail("invalid-data", "x and y must be Float64Array values", "blocks[0]");
  }
  if (!(block.include instanceof Uint8Array)) {
    fail("invalid-data", "include must be a Uint8Array mask", "blocks[0].include");
  }
  const n = block.x.length;
  if (n === 0 || block.y.length !== n || block.include.length !== n) {
    fail("invalid-data", "x, y and include must have the same non-zero length", "blocks[0]");
  }
  if (sigmaWeighted) {
    if (!isFloat64Array(block.sigma) || block.sigma.length !== n) {
      fail("invalid-data", "sigma weighting requires a complete Float64Array", "blocks[0].sigma");
    }
  } else if (block.sigma !== undefined) {
    fail("invalid-request", "sigma may only be supplied when weights is 'sigma'", "blocks[0].sigma");
  }

  const included: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const flag = block.include[i];
    if (flag !== 0 && flag !== 1) {
      fail("invalid-data", "include entries must be 0 or 1", "blocks[0].include", i);
    }
    if (flag === 0) continue;
    if (!Number.isFinite(block.x[i]) || !Number.isFinite(block.y[i])) {
      fail("invalid-data", "Included x and y values must be finite", "blocks[0]", i);
    }
    if (sigmaWeighted) {
      const sigma = block.sigma![i]!;
      if (!Number.isFinite(sigma) || sigma <= 0) {
        fail("invalid-data", "Included sigma values must be finite and positive", "blocks[0].sigma", i);
      }
    }
    included.push(i);
  }
  if (included.length === 0) {
    fail("insufficient-data", "At least one point must be explicitly included", "blocks[0].include");
  }
  return included;
}

function validateParameters(
  params: readonly FitParameterRequest[],
  model: FitModelId,
): PreparedFitParameter[] {
  const descriptor = FIT_MODELS[model];
  if (!Array.isArray(params) || params.length !== descriptor.parameters.length) {
    fail("invalid-parameters", `Model '${model}' requires ${descriptor.parameters.length} parameters`, "params");
  }
  return descriptor.parameters.map((definition, index) => {
    const parameter = params[index];
    if (!parameter || parameter.name !== definition.name) {
      fail("invalid-parameters", `Expected parameter '${definition.name}' at position ${index}`, "params", index);
    }
    if (!Number.isFinite(parameter.value)) {
      fail("invalid-parameters", "Parameter initial values must be finite", "params.value", index);
    }
    if (parameter.lower !== undefined && !Number.isFinite(parameter.lower)) {
      fail("invalid-parameters", "Lower bounds must be finite when provided", "params.lower", index);
    }
    if (parameter.upper !== undefined && !Number.isFinite(parameter.upper)) {
      fail("invalid-parameters", "Upper bounds must be finite when provided", "params.upper", index);
    }
    let lower = parameter.lower ?? Number.NEGATIVE_INFINITY;
    const upper = parameter.upper ?? Number.POSITIVE_INFINITY;
    if (definition.domain === "positive") {
      if ((parameter.lower !== undefined && parameter.lower <= 0) || upper <= 0) {
        fail("invalid-parameters", `${definition.name} bounds must remain positive`, "params", index);
      }
      // The native adapter will translate this natural domain to a Ceres bound.
      if (parameter.lower === undefined) lower = Number.MIN_VALUE;
    }
    if (!(lower < upper)) {
      fail("invalid-parameters", "Lower bound must be less than upper bound", "params", index);
    }
    if (parameter.value < lower || parameter.value > upper) {
      fail("invalid-parameters", "Initial value must be within its bounds", "params.value", index);
    }
    if (definition.domain === "positive" && parameter.value <= 0) {
      fail("invalid-parameters", `${definition.name} must be positive`, "params.value", index);
    }
    if (parameter.fixed !== undefined && typeof parameter.fixed !== "boolean") {
      fail("invalid-parameters", "fixed must be boolean when provided", "params.fixed", index);
    }
    return {
      name: definition.name,
      initial: parameter.value,
      fixed: parameter.fixed ?? false,
      lower,
      upper,
    };
  });
}

/** Validate a public request and create owned, compact typed arrays for FFI. */
export function prepareFitRequest(request: FitRequest): PreparedFitRequest {
  if (!request || typeof request !== "object") {
    fail("invalid-request", "A fit request is required");
  }
  if (
    !request.model ||
    typeof request.model !== "object" ||
    typeof request.model.id !== "string" ||
    !Object.hasOwn(FIT_MODELS, request.model.id)
  ) {
    fail("unsupported-model", "The requested fit model is not supported", "model.id");
  }
  const modelId = request.model.id as FitModelId;
  const model = FIT_MODELS[modelId];
  if (request.model.version !== model.version) {
    fail("unsupported-version", `Model '${modelId}' version '${request.model.version}' is not supported`, "model.version");
  }
  if (!Array.isArray(request.blocks) || request.blocks.length !== 1) {
    fail("invalid-request", "Exactly one independent data block is supported", "blocks");
  }
  if (!SUPPORTED_ENGINES.has(request.engine)) {
    fail("invalid-request", "Unknown engine selector", "engine");
  }
  if (!SUPPORTED_WEIGHTS.has(request.weights)) {
    fail("invalid-request", "Unknown weight policy", "weights");
  }
  const block = request.blocks[0];
  const included = validateBlock(block, request.weights === "sigma");
  const params = validateParameters(request.params, modelId);
  const freeParameters = params.filter(({ fixed }) => !fixed).length;
  if (included.length < freeParameters) {
    fail("insufficient-data", "Included points cannot be fewer than free parameters", "blocks[0].include");
  }
  if (!request.options || typeof request.options !== "object") {
    fail("invalid-request", "Solver options are required", "options");
  }
  if (!Number.isInteger(request.options.maxIterations) || request.options.maxIterations < 1 || request.options.maxIterations > MAX_ITERATIONS) {
    fail("invalid-request", `maxIterations must be an integer from 1 to ${MAX_ITERATIONS}`, "options.maxIterations");
  }
  assertPositiveFinite(request.options.functionTol, "options.functionTol");
  assertPositiveFinite(request.options.gradientTol, "options.gradientTol");
  assertPositiveFinite(request.options.parameterTol, "options.parameterTol");

  const x = new Float64Array(included.length);
  const y = new Float64Array(included.length);
  const weights = new Float64Array(included.length);
  for (let target = 0; target < included.length; target += 1) {
    const source = included[target]!;
    x[target] = block.x[source]!;
    y[target] = block.y[source]!;
    weights[target] = request.weights === "sigma" ? 1 / block.sigma![source]! : 1;
  }

  return {
    model: modelId,
    nativeModelId: model.nativeId,
    modelVersion: model.version,
    dataset: block.dataset,
    x,
    y,
    weights,
    weightMode: request.weights,
    nativeWeightMode:
      request.weights === "none" ? 0 : request.weights === "sigma" ? 1 : 2,
    params,
    options: { ...request.options },
  };
}
