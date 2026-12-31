# Desenhos interativos

Estas funções desenham um jogo pequeno a partir do valor de cada grupo. `drawNegotiation` é para 2 jogadores, e as outras são para 3. Elas não precisam de servidor nem de Python.

```js
import { draw, drawIncomplete, drawNegotiation, drawNucleolus, drawShapley } from "tucoopjs";

const game = { v: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 } };

drawNegotiation("#deal", { v: { Ana: 40, Bia: 20, "Ana,Bia": 100 } });
draw("#explore", game);
drawShapley("#shapley", game);
drawNucleolus("#nucleolus", game);
drawIncomplete("#unknown", { v: { ...game.v, "Ana,Caio": null } });
```

| Função | O que mostra |
|---|---|
| `drawNegotiation` | Dois jogadores: a BATNA de cada um e os acordos que servem aos dois, a ZOPA |
| `draw` | O núcleo e uma divisão que pode ser arrastada, com a insatisfação de cada grupo |
| `drawShapley` | Os jogadores chegam um a um, em todas as ordens, e a média é o valor de Shapley |
| `drawNucleolus` | A maior insatisfação permitida diminui, rodada a rodada, até sobrar uma única divisão |
| `drawIncomplete` | Quando faltam valores, as divisões que são estáveis mesmo assim e as que dependem deles |

## O jogo

O campo `v` traz o valor de cada grupo, e os grupos omitidos valem 0. Nomes de uma letra podem ser escritos juntos, como em `{ AB: 60 }`. Nomes mais longos são separados por vírgulas. Para escolher a ordem dos jogadores, use `players: ["Ana", "Bia", "Caio"]`.

## Valores desconhecidos

Em `drawIncomplete`, `null` indica um valor que não se conhece. Só as duplas podem ser desconhecidas. A opção `assume` diz o que se supõe sobre elas:

- `"superadditive"`, o padrão: dois grupos valem, juntos, pelo menos a soma do que valem separados;
- `"convex"`: quanto maior o grupo, mais um novo jogador acrescenta a ele.

Os botões revelam ou escondem o valor de cada dupla. Para mais jogadores, e para a teoria, veja [Jogos incompletos](https://brennobarbosa.github.io/tucoopy/pt/theory/incomplete_games/) no tucoopy.

## Em uma página sem etapa de build

`npm run build:browser` gera `dist/browser/drawings.js`, um único arquivo com estes desenhos:

```html
<div id="game"></div>
<script type="module">
  import { draw } from "./drawings.js";
  draw("#game", { v: { AB: 60, AC: 40, BC: 20, ABC: 100 } });
</script>
```

## Opções

| Opção | Significado | Padrão |
|---|---|---|
| `lang` | `"en"` ou `"pt"` | idioma da página |
| `theme` | `"auto"`, `"light"` ou `"dark"` | `"auto"`, que segue o `color-scheme` da página |
| `controls` | mostra os campos que alteram o jogo | `true` |
| `onChange` | função chamada quando o jogo muda | – |
| `allocation` | divisão inicial, em `draw` e `drawNegotiation` | valor de Shapley |

## Métodos

Todas devolvem um objeto com `game`, `setGame(game)`, `toSVG()` e `destroy()`. Os de `draw` e `drawNegotiation` também têm `allocation` e `setAllocation(x)`. O de `drawIncomplete` tem `allocation`, `assume` e `setAssumption(name)`. Os desenhos passo a passo têm `goTo(position)`, em que 0 é o início.
