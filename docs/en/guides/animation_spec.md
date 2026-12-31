# Animation spec

The canonical contract is `AnimationSpec` (JSON) + its JSON Schema.

## Files shipped in the npm package

- `schema/tucoop-animation.schema.json` (full spec)
- `schema/tucoop-game.schema.json` (game-only)

In a project that depends on `@tucoopjs/core`, these live under:
- `node_modules/@tucoopjs/core/schema/`

## Minimal example (game-only)

`parseAnimationSpec(raw)` accepts a “game-only” input and synthesizes a single static series when `series` is missing/empty:

```json
{
  "schema_version": "0.2.0",
  "game": {
    "n_players": 3,
    "player_labels": ["A", "B", "C"],
    "characteristic_function": [
      { "coalition_mask": 0, "value": 0.0 },
      { "coalition_mask": 1, "value": 0.0 },
      { "coalition_mask": 2, "value": 0.0 },
      { "coalition_mask": 4, "value": 0.0 },
      { "coalition_mask": 7, "value": 1.0 }
    ]
  },
  "series": []
}
```

For precomputed animations, `series[].frames[]` typically contains `{ t, allocation }` along time.

