import { FitError, type FitExecutionResult } from "./contract.js";
import type { PreparedFitRequest } from "./validation.js";

const REQUEST_HEADER_BYTES = 56;
const RESULT_HEADER_BYTES = 12;

/** PFF2 transport: scalar controls followed by packed little-endian binary64 arrays. */
export function encodeNativeFitRequest(request: PreparedFitRequest): Uint8Array {
  const n = request.x.length, k = request.params.length;
  const size = REQUEST_HEADER_BYTES + (3 * n + 3 * k) * 8 + k;
  const bytes = new Uint8Array(size); bytes.set([0x50, 0x46, 0x46, 0x32]);
  const view = new DataView(bytes.buffer);
  view.setUint32(4, 1, true); view.setUint32(8, request.nativeModelId, true);
  view.setUint32(12, n, true); view.setUint32(16, k, true);
  view.setUint32(20, request.nativeWeightMode, true); view.setUint32(24, request.options.maxIterations, true);
  view.setFloat64(28, request.options.functionTol, true); view.setFloat64(36, request.options.gradientTol, true);
  view.setFloat64(44, request.options.parameterTol, true);
  let offset = REQUEST_HEADER_BYTES;
  for (const values of [request.x, request.y, request.weights,
    Float64Array.from(request.params, (parameter) => parameter.lower),
    Float64Array.from(request.params, (parameter) => parameter.upper),
    Float64Array.from(request.params, (parameter) => parameter.initial)]) {
    for (const value of values) { view.setFloat64(offset, value, true); offset += 8; }
  }
  for (const parameter of request.params) bytes[offset++] = parameter.fixed ? 1 : 0;
  return bytes;
}

/** Decode PFR2 ABI output and retain arrays in the included observation order. */
export function decodeNativeFitResult(bytes: Uint8Array, request: PreparedFitRequest): FitExecutionResult {
  if (bytes.byteLength < RESULT_HEADER_BYTES || bytes[0] !== 0x50 || bytes[1] !== 0x46 || bytes[2] !== 0x52 || bytes[3] !== 0x32) {
    throw new FitError("engine-failed", "Resposta binária do sidecar inválida.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint32(4, true), count = view.getUint32(8, true);
  const n = request.x.length, k = request.params.length, expectedCount = 8 + k + n + k * k;
  if (version !== 1 || count !== expectedCount || bytes.byteLength !== RESULT_HEADER_BYTES + count * 8) {
    throw new FitError("engine-failed", "Versão ou tamanho incompatível na resposta do sidecar.");
  }
  const values = new Float64Array(count);
  for (let index = 0; index < count; index++) values[index] = view.getFloat64(RESULT_HEADER_BYTES + index * 8, true);
  const status = values[1] === 0 ? "converged" : "no-convergence";
  const hasCovariance = values[5] === 1;
  const parameters = request.params.map((parameter, index) => {
    const variance = hasCovariance && !parameter.fixed ? values[8 + k + n + index * k + index]! : Number.NaN;
    const se = Number.isFinite(variance) && variance >= 0 ? Math.sqrt(variance) : undefined;
    const value = values[8 + index]!;
    const atBound = Math.abs(value - parameter.lower) <= 1e-10 * Math.max(1, Math.abs(value)) ? "lower"
      : Math.abs(value - parameter.upper) <= 1e-10 * Math.max(1, Math.abs(value)) ? "upper" : undefined;
    return { name: parameter.name, value, fixed: parameter.fixed, ...(se === undefined ? {} : { se, ci95: [value - 1.96 * se, value + 1.96 * se] as const }), ...(atBound === undefined ? {} : { atBound: atBound as "lower" | "upper" }) };
  });
  const residuals = values.slice(8 + k, 8 + k + n);
  let rss = 0; for (const residual of residuals) rss += residual * residual;
  const warnings: FitExecutionResult["result"]["warnings"][number][] = [];
  if (status !== "converged") warnings.push({ code: "no-convergence", message: "O solver atingiu o limite sem convergir." });
  if (!hasCovariance) warnings.push({ code: "uncertainty-unavailable", message: "A matriz de covariância não está disponível." });
  if (values[3]! < request.params.filter((parameter) => !parameter.fixed).length) warnings.push({ code: "rank-deficient", message: "O ajuste não identificou todos os parâmetros livres." });
  const fitted = Float64Array.from(request.x, (x) => {
    const p = parameters.map(({ value }) => value);
    return request.model === "linear" ? p[0]! + p[1]! * x
      : request.model === "gaussian" ? p[0]! + p[1]! * Math.exp(-0.5 * ((x - p[2]!) / p[3]!) ** 2)
        : p[0]! + p[1]! * Math.exp(-x / p[2]!);
  });
  return {
    x: request.x.slice(), fitted, residuals, progress: 1,
    result: {
      status, engine: { name: "PlotFast Ceres", version: "2.1.0 / ABI v2" },
      cost: values[0]!, rss, weightedRss: values[0]! * 2,
      diagnostics: { iterations: values[2], rank: Number.isFinite(values[3]) ? values[3] : undefined, condition: Number.isFinite(values[4]) ? values[4] : undefined, dof: n - request.params.filter((parameter) => !parameter.fixed).length },
      params: parameters, ...(hasCovariance ? { covariance: values.slice(8 + k + n) } : {}), warnings,
    },
  };
}
