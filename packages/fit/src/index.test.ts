import { describe, expect, it } from "vitest";
import {
  FIT_DEFAULT_OPTIONS,
  FIT_MODEL_IDS,
  FIT_MODELS,
  FitError,
  getFitModel,
  prepareFitRequest,
  type FitRequest,
} from "./index.js";

describe("@plotfast/fit public contract metadata", () => {
  it("exports versioned descriptors in stable parameter order", () => {
    expect(FIT_MODEL_IDS).toEqual(["linear", "gaussian", "exponential"]);
    expect(FIT_MODELS.linear.nativeId).toBe(1);
    expect(FIT_MODELS.gaussian.nativeId).toBe(2);
    expect(FIT_MODELS.exponential.nativeId).toBe(3);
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

  it("compacts explicitly included points into owned native arrays", () => {
    const x = new Float64Array([0, 1, Number.NaN, 3]);
    const y = new Float64Array([1, 2, Number.NaN, 4]);
    const include = new Uint8Array([1, 1, 0, 1]);
    const prepared = prepareFitRequest(makeRequest({ x, y, include }));

    expect(prepared.nativeModelId).toBe(1);
    expect(prepared.x).toEqual(new Float64Array([0, 1, 3]));
    expect(prepared.y).toEqual(new Float64Array([1, 2, 4]));
    expect(prepared.weights).toEqual(new Float64Array([1, 1, 1]));
    expect(prepared.nativeWeightMode).toBe(0);
    expect(prepared.x).not.toBe(x);
    expect(x[2]).toBeNaN();
    expect(include).toEqual(new Uint8Array([1, 1, 0, 1]));
  });

  it("maps sigma weighting to inverse sigma and marks it absolute", () => {
    const prepared = prepareFitRequest(
      makeRequest({
        weights: "sigma",
        x: new Float64Array([0, 1, 2]),
        y: new Float64Array([1, 2, 3]),
        sigma: new Float64Array([2, 4, 8]),
      }),
    );
    expect(prepared.weights[0]).toBe(0.5);
    expect(prepared.weights[1]).toBe(0.25);
    expect(prepared.weights[2]).toBe(0.125);
    expect(prepared.nativeWeightMode).toBe(1);
  });

  it("packs ordered parameter flags and bounds without mutating source arrays", () => {
    const x = new Float64Array([0, 1, 2]);
    const y = new Float64Array([1, 3, 5]);
    const include = new Uint8Array([1, 1, 1]);
    const sigma = new Float64Array([2, 4, 8]);
    const before = {
      x: x.slice(),
      y: y.slice(),
      include: include.slice(),
      sigma: sigma.slice(),
    };
    const request = makeRequest({
      x,
      y,
      include,
      sigma,
      weights: "sigma",
      params: [
        { name: "intercept", value: 1, fixed: true, lower: 0, upper: 2 },
        { name: "slope", value: 2, lower: 1, upper: 3 },
      ],
    });

    const prepared = prepareFitRequest(request);

    expect(prepared.nativeModelId).toBe(1);
    expect(prepared.params).toEqual([
      { name: "intercept", initial: 1, fixed: true, lower: 0, upper: 2 },
      { name: "slope", initial: 2, fixed: false, lower: 1, upper: 3 },
    ]);
    expect(prepared.x).not.toBe(x);
    expect(prepared.y).not.toBe(y);
    expect(prepared.weights).toEqual(new Float64Array([0.5, 0.25, 0.125]));
    expect(x).toEqual(before.x);
    expect(y).toEqual(before.y);
    expect(include).toEqual(before.include);
    expect(sigma).toEqual(before.sigma);
  });

  it("uses unit weights for none/common-scale and distinguishes scale policy", () => {
    const request = makeRequest({ weights: "common-scale" });
    const prepared = prepareFitRequest(request);
    expect(prepared.weights).toEqual(new Float64Array([1, 1, 1]));
    expect(prepared.nativeWeightMode).toBe(2);
    expect(prepared.weightMode).toBe("common-scale");
  });

  it("rejects mismatched arrays and malformed inclusion masks with typed details", () => {
    expectFitError(
      () => prepareFitRequest(makeRequest({ y: new Float64Array([1]) })),
      "invalid-data",
      "blocks[0]",
    );
    expectFitError(
      () => prepareFitRequest(makeRequest({ include: new Uint8Array([1, 2, 1]) })),
      "invalid-data",
      "blocks[0].include",
    );
    expectFitError(
      () => prepareFitRequest(makeRequest({ include: new Uint8Array([0, 0, 0]) })),
      "insufficient-data",
    );
  });

  it("checks only included coordinates and rejects included non-finite values", () => {
    expect(() =>
      prepareFitRequest(
        makeRequest({
          x: new Float64Array([0, Number.NaN, 2]),
          y: new Float64Array([1, Number.NaN, 3]),
          include: new Uint8Array([1, 0, 1]),
        }),
      ),
    ).not.toThrow();
    expectFitError(
      () =>
        prepareFitRequest(
          makeRequest({
            x: new Float64Array([0, Number.NaN, 2]),
            include: new Uint8Array([1, 1, 1]),
          }),
        ),
      "invalid-data",
      "blocks[0]",
    );
  });

  it("requires complete positive sigma only for sigma weighting", () => {
    expectFitError(
      () => prepareFitRequest(makeRequest({ weights: "sigma" })),
      "invalid-data",
      "blocks[0].sigma",
    );
    expectFitError(
      () =>
        prepareFitRequest(
          makeRequest({
            weights: "sigma",
            sigma: new Float64Array([1, 0, 1]),
          }),
        ),
      "invalid-data",
      "blocks[0].sigma",
    );
    expectFitError(
      () => prepareFitRequest(makeRequest({ sigma: new Float64Array([1, 1, 1]) })),
      "invalid-request",
      "blocks[0].sigma",
    );
  });

  it("validates model version, one-block scope, parameter order and bounds", () => {
    expectFitError(
      () => prepareFitRequest(makeRequest({ model: { id: "gaussian", version: "1.0.0" } })),
      "invalid-parameters",
      "params",
    );
    expectFitError(
      () => prepareFitRequest(makeRequest({ model: { id: "linear", version: "2.0.0" } })),
      "unsupported-version",
      "model.version",
    );
    expectFitError(
      () => prepareFitRequest(makeRequest({ blocks: [] as unknown as FitRequest["blocks"] })),
      "invalid-request",
      "blocks",
    );
    expectFitError(
      () =>
        prepareFitRequest(
          makeRequest({ params: [{ name: "slope", value: 1 }, { name: "intercept", value: 0 }] }),
        ),
      "invalid-parameters",
      "params",
    );
    expectFitError(
      () =>
        prepareFitRequest(
          makeRequest({ params: [{ name: "intercept", value: 0, lower: 2 }, { name: "slope", value: 1 }] }),
        ),
      "invalid-parameters",
      "params.value",
    );
  });

  it("requires positive gaussian/exponential scales and enough included points", () => {
    const gaussian = makeRequest({
      model: { id: "gaussian", version: "1.0.0" },
      params: [
        { name: "baseline", value: 0 },
        { name: "amplitude", value: 1 },
        { name: "center", value: 0 },
        { name: "sigma", value: 0 },
      ],
    });
    expectFitError(() => prepareFitRequest(gaussian), "invalid-parameters", "params.value");
    expectFitError(
      () =>
        prepareFitRequest(
          makeRequest({
            model: { id: "gaussian", version: "1.0.0" },
            params: [
              { name: "baseline", value: 0 },
              { name: "amplitude", value: 1 },
              { name: "center", value: 0 },
              { name: "sigma", value: 1, lower: 0 },
            ],
          }),
        ),
      "invalid-parameters",
      "params",
    );
    expectFitError(
      () => prepareFitRequest(makeRequest({ include: new Uint8Array([1, 0, 0]) })),
      "insufficient-data",
      "blocks[0].include",
    );
  });

  it("rejects invalid solver options and engine/weight selectors", () => {
    expectFitError(
      () =>
        prepareFitRequest(
          makeRequest({ options: { ...FIT_DEFAULT_OPTIONS, maxIterations: 0 } }),
        ),
      "invalid-request",
      "options.maxIterations",
    );
    expectFitError(
      () =>
        prepareFitRequest(
          makeRequest({ options: { ...FIT_DEFAULT_OPTIONS, gradientTol: Number.NaN } }),
        ),
      "invalid-request",
      "options.gradientTol",
    );
    expectFitError(
      () => prepareFitRequest(makeRequest({ engine: "silent" as FitRequest["engine"] })),
      "invalid-request",
      "engine",
    );
  });
});

type RequestOverrides = Partial<Omit<FitRequest, "model" | "blocks" | "params">> & {
  model?: FitRequest["model"];
  blocks?: FitRequest["blocks"];
  params?: FitRequest["params"];
  x?: Float64Array;
  y?: Float64Array;
  include?: Uint8Array;
  sigma?: Float64Array;
};

function makeRequest(overrides: RequestOverrides = {}): FitRequest {
  const {
    model = { id: "linear", version: "1.0.0" },
    blocks,
    params = [
      { name: "intercept", value: 0 },
      { name: "slope", value: 1 },
    ],
    x = new Float64Array([0, 1, 2]),
    y = new Float64Array([1, 2, 3]),
    include = new Uint8Array([1, 1, 1]),
    sigma,
    options = FIT_DEFAULT_OPTIONS,
    ...rest
  } = overrides;
  return {
    model,
    blocks: blocks ?? [{ dataset: "sample-1", x, y, include, ...(sigma ? { sigma } : {}) }],
    params,
    options,
    weights: "none",
    engine: "native",
    ...rest,
  };
}

function expectFitError(
  run: () => unknown,
  code: FitError["code"],
  field?: string,
): void {
  try {
    run();
    expect.fail("Expected FitError");
  } catch (error) {
    expect(error).toBeInstanceOf(FitError);
    expect((error as FitError).code).toBe(code);
    if (field !== undefined) expect((error as FitError).detail?.field).toBe(field);
  }
}
