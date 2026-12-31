# Interactive drawings

Three functions draw a game with 3 players from the value of each group. They need no server and no Python.

```js
import { draw, drawNucleolus, drawShapley } from "tucoopjs";

const game = { v: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 } };

draw("#explore", game);
drawShapley("#shapley", game);
drawNucleolus("#nucleolus", game);
```

| Function | What it shows |
|---|---|
| `draw` | The core and a split that can be dragged, with the dissatisfaction of each group |
| `drawShapley` | The players arrive one by one, in every order, and the average is the Shapley value |
| `drawNucleolus` | The largest dissatisfaction allowed goes down, round by round, until one split is left |

## The game

`v` has the value of each group, and groups left out are worth 0. One-letter names can be written together, as in `{ AB: 60 }`. Longer names are separated by commas. To choose the order of the players, use `players: ["Ana", "Bia", "Caio"]`.

## Options

| Option | Meaning | Default |
|---|---|---|
| `lang` | `"en"` or `"pt"` | language of the page |
| `theme` | `"auto"`, `"light"` or `"dark"` | `"auto"`, which follows the system |
| `controls` | show the fields that change the game | `true` |
| `onChange` | function called when the game changes | – |
| `allocation` | initial split, only in `draw` | Shapley value |

## Methods

All three return an object with `game`, `setGame(game)`, `toSVG()` and `destroy()`. `draw` also has `allocation` and `setAllocation(x)`. The step-by-step drawings have `goTo(position)`, where 0 is the start.
