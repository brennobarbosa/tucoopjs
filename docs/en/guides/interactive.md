# Interactive drawings

These functions draw a small game from the value of each group. `drawNegotiation` is for 2 players, `drawFour` is for 4, and the others are for 3. They need no server and no Python.

```js
import { draw, drawFour, drawIncomplete, drawNegotiation, drawNucleolus, drawShapley } from "tucoopjs";

const game = { v: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 } };

drawNegotiation("#deal", { v: { Ana: 40, Bia: 20, "Ana,Bia": 100 } });
draw("#explore", game);
drawShapley("#shapley", game);
drawNucleolus("#nucleolus", game);
drawIncomplete("#unknown", { v: { ...game.v, "Ana,Caio": null } });
drawFour("#four", { v: { ...game.v, "Ana,Davi": 30, "Ana,Bia,Davi": 90, "Ana,Bia,Caio,Davi": 140 } });
```

| Function | What it shows |
|---|---|
| `drawNegotiation` | Two players: the BATNA of each one and the agreements that suit both, the ZOPA |
| `draw` | The core and a split that can be dragged, with the dissatisfaction of each group |
| `drawShapley` | The players arrive one by one, in every order, and the average is the Shapley value |
| `drawNucleolus` | The largest dissatisfaction allowed goes down, round by round, until one split is left |
| `drawIncomplete` | When some values are unknown, the splits that are stable anyway and the ones that depend on them |
| `drawFour` | Four players: the core in 3D, and a cut of it where the point can be dragged |

## The game

`v` has the value of each group, and groups left out are worth 0. One-letter names can be written together, as in `{ AB: 60 }`. Longer names are separated by commas. To choose the order of the players, use `players: ["Ana", "Bia", "Caio"]`.

## Four players

With four players, the splits fill a tetrahedron, and the core is a solid inside it. In `drawFour`, the amount of one player is fixed, and that cuts the tetrahedron. In the cut, which is a triangle, the other three share what is left.

<div data-drawing="four" data-game='{ "v": { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Davi": 30, "Bia,Davi": 20, "Caio,Davi": 10, "Ana,Bia,Caio": 100, "Ana,Bia,Davi": 90, "Ana,Caio,Davi": 70, "Bia,Caio,Davi": 50, "Ana,Bia,Caio,Davi": 140 } }' data-options='{ "controls": false }'></div>

The slider changes the fixed amount, and the buttons choose whose it is: the solid turns until that player is at the top. The option `fixed` says who starts there.

When the split is in the core, the green part of the cut is a core too: the one of the reduced game of Davis and Maschler. There, each group of the three can call the fourth player, as long as it pays them the amount already agreed.

## Unknown values

In `drawIncomplete`, `null` stands for a value that is not known. Only pairs can be unknown. The option `assume` says what is assumed about them:

- `"superadditive"`, the default: two groups are worth at least as much together as apart;
- `"convex"`: the larger the group, the more a new player adds to it.

The buttons reveal or hide the value of each pair. For more players, and for the theory, see [Incomplete games](https://brennobarbosa.github.io/tucoopy/theory/incomplete_games/) in tucoopy.

## In a page without a build step

The script of this site makes the drawings that are described in the HTML of a page:

```html
<script type="module" src="https://brennobarbosa.github.io/tucoopjs/javascripts/page.js"></script>

<div data-drawing="nucleolus" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>
```

<div data-drawing="nucleolus" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>

`data-drawing` is `core`, `negotiation`, `shapley`, `nucleolus`, `incomplete` or `four`. The options below go in `data-options`, also in JSON. The script always has the latest version. To keep a copy, run `npm run build:browser` and use `dist/browser/page.js`, or `dist/browser/drawings.js` to call the functions yourself.

## Options

| Option | Meaning | Default |
|---|---|---|
| `lang` | `"en"` or `"pt"` | language of the page |
| `theme` | `"auto"`, `"light"` or `"dark"` | `"auto"`, which follows the `color-scheme` of the page |
| `controls` | show the fields that change the game | `true` |
| `onChange` | function called when the game changes | – |
| `allocation` | initial split, in `draw`, `drawFour` and `drawNegotiation` | Shapley value |
| `fixed` | player whose amount starts fixed, in `drawFour` | the last one |

## Methods

All of them return an object with `game`, `setGame(game)`, `toSVG()` and `destroy()`. `draw`, `drawFour` and `drawNegotiation` also have `allocation` and `setAllocation(x)`. `drawFour` has `fixed` and `setFixed(name)` too. `drawIncomplete` has `allocation`, `assume` and `setAssumption(name)`. The step-by-step drawings have `goTo(position)`, where 0 is the start.
