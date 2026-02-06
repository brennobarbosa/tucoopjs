# Especificação de animação

O contrato canônico é `AnimationSpec` (JSON) + seu JSON Schema.

## Arquivos que vêm no pacote npm

- `schema/tucoop-animation.schema.json` (spec completo)
- `schema/tucoop-game.schema.json` (somente jogo)

Num projeto que depende de `@tucoopjs/core`, eles ficam em:
- `node_modules/@tucoopjs/core/schema/`

## Exemplo mínimo (somente jogo)

`parseAnimationSpec(raw)` aceita um input “só jogo” e gera uma série estática quando `series` está ausente/vazio:

```json
{
  "schema_version": "0.1.0",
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

Para animações pré-computadas, `series[].frames[]` costuma ter `{ t, allocation }` ao longo do tempo.

