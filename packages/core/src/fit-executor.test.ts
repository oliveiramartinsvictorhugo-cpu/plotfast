import { describe, expect, it } from "vitest";
import { prepareFitRequest } from "@plotfast/fit";
import { BrowserHost } from "./browser-host.js";

const request = prepareFitRequest({
  model: { id: "linear", version: "1.0.0" },
  blocks: [{ dataset: "fixture", x: new Float64Array([0, 1, 2]), y: new Float64Array([2, 5, 8]), include: new Uint8Array([1, 1, 1]) }],
  params: [{ name: "intercept", value: 0 }, { name: "slope", value: 1 }], weights: "none", engine: "auto",
  options: { maxIterations: 500, functionTol: 1e-12, gradientTol: 1e-10, parameterTol: 1e-12 },
});

describe("BrowserHost fit mock", () => {
  it("returns a clearly identified mock fit with fitted and residual buffers", async () => {
    const result = await new BrowserHost().executeFit(request);
    expect(result.result.engine.name).toBe("browser-mock");
    expect(result.result.params.map((parameter) => parameter.value)).toEqual([2, 3]);
    expect(result.fitted).toEqual(new Float64Array([2, 5, 8]));
    expect(result.residuals).toEqual(new Float64Array([0, 0, 0]));
  });

  it("honors cancellation before starting mock calculation", async () => {
    const controller = new AbortController(); controller.abort();
    await expect(new BrowserHost().executeFit(request, { signal: controller.signal })).rejects.toThrow("cancelled");
  });
});
