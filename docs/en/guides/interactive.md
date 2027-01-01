# Interactive drawings

These functions draw a small game from the value of each group. `drawNegotiation` is for 2 players, `drawFour` is for 4, and the others are for 3. They need no server and no Python.

```js
import {
  draw,
  drawBargaining,
  drawFour,
  drawIncomplete,
  drawKernel,
  drawModiclus,
  drawNegotiation,
  drawNucleolus,
  drawShapley,
} from "tucoopjs";

const game = { v: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 } };

drawNegotiation("#deal", { v: { Ana: 40, Bia: 20, "Ana,Bia": 100 } });
draw("#explore", game);
drawShapley("#shapley", game);
drawNucleolus("#nucleolus", game);
drawKernel("#kernel", game);
drawBargaining("#bargaining", game);
drawModiclus("#modiclus", game);
drawIncomplete("#unknown", { v: { ...game.v, "Ana,Caio": null } });
drawFour("#four", { v: { ...game.v, "Ana,Davi": 30, "Ana,Bia,Davi": 90, "Ana,Bia,Caio,Davi": 140 } });
```

| Function | What it shows |
|---|---|
| `drawNegotiation` | Two players: the BATNA of each one and the agreements that suit both, the ZOPA |
| `draw` | The core and a split that can be dragged, with the dissatisfaction of each group |
| `drawShapley` | The players arrive one by one, in every order, and the average is the Shapley value |
| `drawNucleolus` | The largest dissatisfaction allowed goes down, round by round, until one split is left |
| `drawKernel` | In each step, two players balance their threats, until the split is in the kernel. The first split can be dragged |
| `drawBargaining` | The bargaining set and a split that can be dragged, with the objections and the answers of each player |
| `drawModiclus` | The largest difference allowed between the dissatisfactions of two groups goes down, until one split is left |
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

`data-drawing` is `core`, `negotiation`, `shapley`, `nucleolus`, `kernel`, `bargaining`, `modiclus`, `incomplete` or `four`. The options below go in `data-options`, also in JSON. The script always has the latest version. To keep a copy, run `npm run build:browser` and use `dist/browser/page.js`, or `dist/browser/drawings.js` to call the functions yourself.

## Python examples that run in the page

The same script can make the Python examples of a page editable and runnable, with [Pyodide](https://pyodide.org). It happens in pages that have an element with `data-python`:

```html
<div data-python data-packages="highspy" data-archive="/tucoopy/python/tucoopy.zip"></div>

<div data-drawing="nucleolus" data-python-game="g" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>
```

- `data-packages`: packages that Pyodide provides, separated by spaces.
- `data-archive`: address of a zip file with one more package, written only in Python.
- `data-python-game`, in a drawing: name of a variable. After each run, the drawing shows the game of tucoopy that is in this variable.

The examples are the blocks of code with the class `language-python` or `language-py`. They share their variables, and running one of them starts from the first one that is missing or was changed. Python is downloaded only when the reader runs the first example, and runs in a worker, so the page does not freeze. The [page about the nucleolus](https://brennobarbosa.github.io/tucoopy/theory/nucleolus/) uses all of this.

To keep a copy of the script, put `python-worker.js` in the same folder as `page.js`.

## Options

| Option | Meaning | Default |
|---|---|---|
| `lang` | `"en"` or `"pt"` | language of the page |
| `theme` | `"auto"`, `"light"` or `"dark"` | `"auto"`, which follows the `color-scheme` of the page |
| `controls` | show the fields that change the game | `true` |
| `onChange` | function called when the game changes | – |
| `allocation` | initial split, in `draw`, `drawFour`, `drawNegotiation`, `drawKernel` and `drawBargaining` | Shapley value; equal surplus in the last two |
| `fixed` | player whose amount starts fixed, in `drawFour` | the last one |

## Methods

All of them return an object with `game`, `setGame(game)`, `toSVG()` and `destroy()`. `draw`, `drawFour`, `drawNegotiation`, `drawKernel` and `drawBargaining` also have `allocation` and `setAllocation(x)`. `drawFour` has `fixed` and `setFixed(name)` too. `drawIncomplete` has `allocation`, `assume` and `setAssumption(name)`. The step-by-step drawings have `goTo(position)`, where 0 is the start.
