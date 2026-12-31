# Games from Python

[tucoopy](https://brennobarbosa.github.io/tucoopy/) computes many more solutions, for much larger games, and writes the results to a JSON file. The drawing functions accept that file in place of the game.

In Python, write the file:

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

In the page, read the file and draw it. The allocation computed in Python can be the starting point:

```js
import { draw } from "tucoopjs";

const file = await (await fetch("game.json")).json();
draw("#game", file, { allocation: file.series[0].frames[0].allocation });
```

Use the function for the number of players: `drawNegotiation` for 2, `drawFour` for 4, and the others for 3. The exception is `drawIncomplete`, which only accepts games written by hand.

The drawings read only the game from the file. The core, the Shapley value and the nucleolus are computed again in the browser, because they have to follow the changes made in the fields. The tests check that the results are the same as in Python.

The format is described in the [documentation of tucoopy](https://brennobarbosa.github.io/tucoopy/guides/animation_spec/).
