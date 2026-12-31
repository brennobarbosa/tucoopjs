# Desenhos interativos

Três funções desenham um jogo com 3 jogadores a partir do valor de cada grupo. Elas não precisam de servidor nem de Python.

```js
import { draw, drawNucleolus, drawShapley } from "tucoopjs";

const game = { v: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 } };

draw("#explore", game);
drawShapley("#shapley", game);
drawNucleolus("#nucleolus", game);
```

| Função | O que mostra |
|---|---|
| `draw` | O núcleo e uma divisão que pode ser arrastada, com a insatisfação de cada grupo |
| `drawShapley` | Os jogadores chegam um a um, em todas as ordens, e a média é o valor de Shapley |
| `drawNucleolus` | A maior insatisfação permitida diminui, rodada a rodada, até sobrar uma única divisão |

## O jogo

O campo `v` traz o valor de cada grupo, e os grupos omitidos valem 0. Nomes de uma letra podem ser escritos juntos, como em `{ AB: 60 }`. Nomes mais longos são separados por vírgulas. Para escolher a ordem dos jogadores, use `players: ["Ana", "Bia", "Caio"]`.

## Opções

| Opção | Significado | Padrão |
|---|---|---|
| `lang` | `"en"` ou `"pt"` | idioma da página |
| `theme` | `"auto"`, `"light"` ou `"dark"` | `"auto"`, que segue o sistema |
| `controls` | mostra os campos que alteram o jogo | `true` |
| `onChange` | função chamada quando o jogo muda | – |
| `allocation` | divisão inicial, apenas em `draw` | valor de Shapley |

## Métodos

As três funções devolvem um objeto com `game`, `setGame(game)`, `toSVG()` e `destroy()`. O de `draw` também tem `allocation` e `setAllocation(x)`. Os desenhos passo a passo têm `goTo(position)`, em que 0 é o início.
