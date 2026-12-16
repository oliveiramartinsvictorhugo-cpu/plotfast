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
