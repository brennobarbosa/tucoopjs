# Analysis contract

`analysis` is optional. When present, the demo and renderer can draw and summarize it.

## Solutions (points)

`analysis.solutions` is a map of named point solutions:

- `{ [solutionId]: { allocation: number[], meta?: object } }`

Examples of common IDs:
- `shapley`, `banzhaf`, `nucleolus` (when computed in Python)

## Sets (geometry)

`analysis.sets` is a map of named sets used for visualization:

- polyhedral sets: `{ vertices: number[][] }`
- point clouds: `{ points: number[][] }` (e.g. kernel / pre-kernel samples)

## Client-side completion (small n)

For small `n` (especially `n<=4`), you can fill missing pieces without a backend:

```js
import { deriveAnalysis, parseAnimationSpec } from "@tucoopjs/core";

const spec = deriveAnalysis(parseAnimationSpec(raw));
```

By default, `deriveAnalysis` does not overwrite what already exists in `analysis`.

