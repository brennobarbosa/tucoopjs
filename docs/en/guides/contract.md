# JSON contract

The renderer consumes an `AnimationSpec` JSON document.

## Where to look

- JSON Schema:
  - `schema/tucoop-animation.schema.json`
  - `schema/tucoop-game.schema.json`
- TypeScript types:
  - `src/types.ts`
- Fast runtime validation:
  - `@tucoopjs/core` (`parseAnimationSpec`)
- Full JSON Schema validation (Node-only):
  - `@tucoopjs/core/validate`

## `analysis` conventions

`analysis` is typically produced by Python (`tucoopy`) or computed client-side for small games.

- `analysis.solutions` is a map of named point solutions:
  - `{ [solutionId]: { allocation: number[], meta?: object } }`
- `analysis.sets` is a map of named sets used for visualization:
  - vertex sets: `{ vertices: number[][] }`
  - point clouds: `{ points: number[][] }`

Kernel / pre-kernel are not polyhedral in general, so they are represented as sampled points:
- `analysis.sets.prekernel_set.points`
- `analysis.sets.kernel_set.points`

