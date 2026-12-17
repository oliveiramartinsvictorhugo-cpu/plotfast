import { describe, expect, it } from "vitest";
import { decodeNativeFitResult, encodeNativeFitRequest, prepareFitRequest, type FitRequest } from "./index.js";

function request(): ReturnType<typeof prepareFitRequest> {
  const value: FitRequest = {
    model: { id: "linear", version: "1.0.0" },
    blocks: [{ dataset: "d1", x: new Float64Array([0, 1, 2]), y: new Float64Array([1, 3, 5]), include: new Uint8Array([1, 1, 1]) }],
    params: [{ name: "intercept", value: 0 }, { name: "slope", value: 1 }],
    weights: "none", engine: "native", options: { maxIterations: 500, functionTol: 1e-12, gradientTol: 1e-10, parameterTol: 1e-12 },
  };
  return prepareFitRequest(value);
}

describe("native fit binary protocol", () => {
  it("encodes PFF2 controls and scientific arrays as binary64", () => {
    const bytes = encodeNativeFitRequest(request());
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x46, 0x46, 0x32]);
    expect(view.getUint32(4, true)).toBe(1);
    expect(view.getUint32(12, true)).toBe(3);
    expect(view.getFloat64(56, true)).toBe(0);
    expect(view.getFloat64(80, true)).toBe(1);
    expect(view.getFloat64(96, true)).toBe(5);
  });

  it("decodes ABI v2 fit parameters, covariance and residual arrays", () => {
    const prepared = request();
    const out = [0, 0, 3, 2, 1, 1, 0, 0, 1, 2, 0, 0, 0, 1, 0, 0, 1];
    const bytes = new Uint8Array(12 + out.length * 8);
    bytes.set([0x50, 0x46, 0x52, 0x32]);
    const view = new DataView(bytes.buffer);
    view.setUint32(4, 1, true); view.setUint32(8, out.length, true);
    out.forEach((value, index) => view.setFloat64(12 + index * 8, value, true));
    const result = decodeNativeFitResult(bytes, prepared);
    expect(result.result.status).toBe("converged");
    expect(result.result.params.map((parameter) => parameter.value)).toEqual([1, 2]);
    expect(result.fitted).toEqual(new Float64Array([1, 3, 5]));
    expect(result.residuals).toEqual(new Float64Array([0, 0, 0]));
    expect(result.result.params[0]?.se).toBe(1);
  });
});
