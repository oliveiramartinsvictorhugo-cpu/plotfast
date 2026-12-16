# `@plotfast/fit`

Host-agnostic TypeScript contract, request validation and model metadata for
PlotFast fitting. This package does not open project files, call Tauri or own
the native process lifecycle; it prepares a typed in-memory payload for an
adapter to `pf_fit`.

## Public API

- `FitRequest` and `FitResult` describe a fitting operation and its result.
- `FitError` carries a stable error code and optional field/index detail.
- `FIT_MODELS`, `FIT_MODEL_IDS` and `getFitModel` expose versioned metadata for
  the initial `linear`, `gaussian` and `exponential` models.

Model parameters use the units of the input arrays: `x` for positions or time,
`y` for signal values, and `y/x` for a linear slope. Gaussian `sigma` and
exponential `tau` must be positive. The first contract version represents one
independent data block per request and one solver start. Global fits,
multistart, robust losses, profile likelihood and bootstrap are outside this
contract version.

`prepareFitRequest(request)` validates the request and returns owned typed
arrays compacted to points whose `include` flag is 1. For `weights: "sigma"`,
the native residual multiplier is `1/sigma`; `none` and `common-scale` pass unit
weights. The ABI preserves the three policies separately so the engine can omit
uncertainty for `none`, use absolute sigma for `sigma`, or estimate a common
residual scale for `common-scale`. A `sigma` array supplied with another policy
is rejected instead of silently ignored.
This prepared object is an in-memory FFI payload, not JSON. Its `nativeModelId`
values are stable mappings to the C ABI model IDs (1 linear, 2 gaussian,
3 exponential). Solver options require positive finite tolerances and an integer
`maxIterations` from 1 through 100,000. ABI weight modes are `none=0`, `sigma=1`
and `common-scale=2`.

```ts
import type { FitRequest } from "@plotfast/fit";
import { FIT_DEFAULT_OPTIONS, getFitModel } from "@plotfast/fit";

const model = getFitModel("linear");
const request: FitRequest = {
  model: { id: model.id, version: model.version },
  blocks: [{ dataset: "sample-1", x, y, include }],
  params: [
    { name: "intercept", value: 0 },
    { name: "slope", value: 1 },
  ],
  weights: "none",
  engine: "native",
  options: FIT_DEFAULT_OPTIONS,
};
```

Result uncertainty fields are optional. Missing uncertainty is not represented
as zero. `cost` follows Ceres' half-sum-of-squares convention; `rss` is the
unweighted residual sum of squares in the input `y` units.

The descriptors are version `1.0.0` for `linear`, `gaussian` and `exponential`.
Their parameter order and equations are listed in `models.ts`; Gaussian `sigma`
and exponential `tau` have positive domains. The adapter rejects a request with
fewer included observations than free parameters. Solver non-convergence and
uncertainty availability are represented by `FitResult`; unavailable
uncertainty is omitted/unknown, never encoded as zero.

## Verification

From the workspace root, run `pnpm --filter @plotfast/fit run typecheck` and
`pnpm --filter @plotfast/fit test`; `pnpm run typecheck` and `pnpm test` run the
workspace checks. Current tests verify descriptors, invalid input,
weight/mask preparation, stable parameter order and source-array immutability.
Native numerical behavior and ABI layout are tested in `native/` with
CMake/CTest, against Ceres 2.1.0 and Eigen 3.4.0.
