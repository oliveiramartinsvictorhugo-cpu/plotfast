import { describe, expect, it } from "vitest";
import { prepareFitRequest, encodeNativeFitRequest } from "@plotfast/fit";
import { TauriHost, type TauriBridge } from "./tauri-host.js";

describe("TauriHost fit transport", () => {
  it("sends PFF2 binary payload and decodes PFR2 output", async () => {
    const request = prepareFitRequest({ model: { id: "linear", version: "1.0.0" },
      blocks: [{ dataset: "d", x: new Float64Array([0, 1, 2]), y: new Float64Array([1, 3, 5]), include: new Uint8Array([1, 1, 1]) }],
      params: [{ name: "intercept", value: 0 }, { name: "slope", value: 1 }], weights: "none", engine: "native",
      options: { maxIterations: 500, functionTol: 1e-12, gradientTol: 1e-10, parameterTol: 1e-12 } });
    let sawBinaryRequest = false;
    const output = [0, 0, 3, 2, 1, 0, 0, 0, 1, 2, 0, 0, 0, Number.NaN, Number.NaN, Number.NaN, Number.NaN];
    const response = new Uint8Array(12 + output.length * 8); response.set([0x50, 0x46, 0x52, 0x32]);
    const view = new DataView(response.buffer); view.setUint32(4, 1, true); view.setUint32(8, output.length, true);
    output.forEach((value, index) => view.setFloat64(12 + index * 8, value, true));
    const bridge: TauriBridge = {
      invoke: async () => { throw new Error("unexpected command"); }, readChunk: async () => new ArrayBuffer(0),
      exportPng: async () => new Uint8Array(), invokeRaw: async () => undefined,
      executeFit: async (payload) => { sawBinaryRequest = payload[0] === 0x50 && payload[1] === 0x46 && payload[2] === 0x46 && payload[3] === 0x32; return response; },
    };
    const result = await new TauriHost(bridge).executeFit(request);
    expect(sawBinaryRequest).toBe(true);
    expect(encodeNativeFitRequest(request).byteLength).toBeGreaterThan(56);
    expect(result.result.engine.name).toBe("PlotFast Ceres");
    expect(result.fitted).toEqual(new Float64Array([1, 3, 5]));
  });
});
