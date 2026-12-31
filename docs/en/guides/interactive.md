# Interactive drawings

These functions draw a small game from the value of each group. `drawNegotiation` is for 2 players, and the others are for 3. They need no server and no Python.

```js
import { draw, drawIncomplete, drawNegotiation, drawNucleolus, drawShapley } from "tucoopjs";

const game = { v: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 } };

drawNegotiation("#deal", { v: { Ana: 40, Bia: 20, "Ana,Bia": 100 } });
draw("#explore", game);
drawShapley("#shapley", game);
drawNucleolus("#nucleolus", game);
drawIncomplete("#unknown", { v: { ...game.v, "Ana,Caio": null } });
```

| Function | What it shows |
|---|---|
| `drawNegotiation` | Two players: the BATNA of each one and the agreements that suit both, the ZOPA |
| `draw` | The core and a split that can be dragged, with the dissatisfaction of each group |
| `drawShapley` | The players arrive one by one, in every order, and the average is the Shapley value |
| `drawNucleolus` | The largest dissatisfaction allowed goes down, round by round, until one split is left |
| `drawIncomplete` | When some values are unknown, the splits that are stable anyway and the ones that depend on them |

## The game

`v` has the value of each group, and groups left out are worth 0. One-letter names can be written together, as in `{ AB: 60 }`. Longer names are separated by commas. To choose the order of the players, use `players: ["Ana", "Bia", "Caio"]`.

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

`data-drawing` is `core`, `negotiation`, `shapley`, `nucleolus` or `incomplete`. The options below go in `data-options`, also in JSON. The script always has the latest version. To keep a copy, run `npm run build:browser` and use `dist/browser/page.js`, or `dist/browser/drawings.js` to call the functions yourself.

## Options

| Option | Meaning | Default |
|---|---|---|
| `lang` | `"en"` or `"pt"` | language of the page |
| `theme` | `"auto"`, `"light"` or `"dark"` | `"auto"`, which follows the `color-scheme` of the page |
| `controls` | show the fields that change the game | `true` |
| `onChange` | function called when the game changes | – |
| `allocation` | initial split, in `draw` and `drawNegotiation` | Shapley value |

## Methods

All of them return an object with `game`, `setGame(game)`, `toSVG()` and `destroy()`. `draw` and `drawNegotiation` also have `allocation` and `setAllocation(x)`. `drawIncomplete` has `allocation`, `assume` and `setAssumption(name)`. The step-by-step drawings have `goTo(position)`, where 0 is the start.
