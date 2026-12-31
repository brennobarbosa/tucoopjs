# Jogos do Python

O [tucoopy](https://brennobarbosa.github.io/tucoopy/pt/) calcula muitas outras soluções, para jogos bem maiores, e grava os resultados em um arquivo JSON. As funções de desenho aceitam esse arquivo no lugar do jogo.

Em Python, grave o arquivo:

```python
from pathlib import Path

from tucoopy import Game
from tucoopy.io.animation_spec import build_animation_spec
from tucoopy.solutions import nucleolus

game = Game.from_coalitions(
    n_players=3,
    values={(0, 1): 60, (0, 2): 40, (1, 2): 20, (0, 1, 2): 100},
    player_labels=["Ana", "Bia", "Caio"],
)
spec = build_animation_spec(game, series_id="nucleolus", allocations=[nucleolus(game).x], dt=1)
Path("game.json").write_text(spec.to_json(), encoding="utf-8")
```

Na página, leia o arquivo e desenhe. A alocação calculada em Python pode ser o ponto de partida:

```js
import { draw } from "tucoopjs";

const file = await (await fetch("game.json")).json();
draw("#game", file, { allocation: file.series[0].frames[0].allocation });
```

Use a função que corresponde ao número de jogadores: `drawNegotiation` para 2, `drawFour` para 4, e as outras para 3. A exceção é `drawIncomplete`, que só aceita jogos escritos à mão.

Do arquivo, os desenhos leem apenas o jogo. O núcleo, o valor de Shapley e o nucleolus são calculados de novo no navegador, porque precisam acompanhar as mudanças feitas nos campos. Os testes conferem que os resultados são iguais aos do Python.

O formato está descrito na [documentação do tucoopy](https://brennobarbosa.github.io/tucoopy/pt/guides/animation_spec/).
