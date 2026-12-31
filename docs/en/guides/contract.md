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
- Full JSON Schema validation (needs `ajv`):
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

The format is defined in the [tucoopy](https://github.com/brennobarbosa/tucoopy) repository. The schemas and the example specs in `test/specs` are copies: run `npm run sync:format` to update them. CI fails if they are out of date.

## Version

Every spec has a `schema_version`. The current version is `0.2.0`, available as `SCHEMA_VERSION`. A reader accepts a spec with the same major version and a minor version that is not newer than its own, and rejects any other with an error message.

- New optional fields increase the patch version. Readers ignore fields they do not know.
- Changes that older readers would not understand increase the minor version, while the format is in the `0.x` series, or the major version after that.

What changed in `0.2.0`:

- `analysis.core` no longer exists. Use `analysis.sets.core`.
- `analysis.meta.contract_version` no longer exists. The only version is `schema_version`.
- `schema_version`, repeated coalitions and the value of the empty coalition are now checked when a spec is read.

## Rules that the schema does not express

- Player `i` corresponds to bit `i` of `coalition_mask`: the coalition of the first and third players has mask 5.
- Each coalition appears at most once. The ones left out have value 0, and the empty coalition must have value 0.
- `player_labels` and every allocation have one entry per player.
- Frames are in ascending order of `t`, in seconds.
- In `analysis.sets`, an empty list means that the set is empty. A missing key means that it was not computed.
