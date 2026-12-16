# `@plotfast/fit`

Host-agnostic TypeScript contract and model metadata for PlotFast fitting.
This package does not open project files, call Tauri, or execute an engine yet.

## Public API

- `FitRequest` and `FitResult` describe a fitting operation and its result.
- `FitError` carries a stable error code and optional field/index detail.
- `FIT_MODELS`, `FIT_MODEL_IDS` and `getFitModel` expose versioned metadata for
  the initial `linear`, `gaussian` and `exponential` models.

Model parameters use the units of the input arrays: `x` for positions or time,
`y` for signal values, and `y/x` for a linear slope. Gaussian `sigma` and
exponential `tau` must be positive. The first contract version represents one
independent data block per request. Array validation and engine execution are
implemented in later F1-3 tasks.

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
