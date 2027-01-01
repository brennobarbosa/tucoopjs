# tucoopjs

Interactive drawings of cooperative games, for the browser. No dependencies.

[Demo](https://brennobarbosa.github.io/tucoopjs/demo/) · [Documentation](https://brennobarbosa.github.io/tucoopjs/) ·
[Em português](https://brennobarbosa.github.io/tucoopjs/pt/)

```bash
npm install tucoopjs
```

```js
import { draw, drawIncomplete, drawNegotiation, drawNucleolus, drawShapley } from "tucoopjs";

const game = { v: { AB: 60, AC: 40, BC: 20, ABC: 100 } };

draw("#explore", game); // drag the split and see who would rather leave
drawShapley("#shapley", game); // the average over the orders of arrival, one player at a time
drawNucleolus("#nucleolus", game); // how the nucleolus is found, round by round
drawNegotiation("#deal", { v: { A: 40, B: 20, AB: 100 } }); // two players: BATNA and ZOPA
drawIncomplete("#unknown", { v: { AB: 60, AC: null, BC: null, ABC: 100 } }); // null: nobody knows
```

`v` has the value of each group; groups left out are worth 0. Names with more than one letter are separated by commas:
`{ "Ana,Bia": 60 }`. `drawNegotiation` is for 2 players, `drawFour` is for 4, and the other drawings are for 3.

- `drawNegotiation` shows the alternative of each side without an agreement (BATNA) and the agreements that suit both
  (ZOPA).
- `draw` shows the core, the Shapley value and the equal surplus split. Changing a value updates the drawing, and
  the text says which group is dissatisfied and why.
- `drawShapley` makes the players arrive in every possible order, and averages what they add.
- `drawIncomplete` shows the splits that are stable whatever the unknown values are, and the ones that depend on them.
- `drawFour` shows the core of 4 players in 3D, and a cut of it, with the amount of one player fixed, where the split can
  be dragged.
- `drawNucleolus` lowers the largest dissatisfaction allowed until a single split is left, with bars for what is still
  possible for each group. The rounds are also
  available as data, for up to 4 players, with `nucleolusSteps(parseGame(game))`.
- `drawKernel` makes transfers between two players until their threats are balanced. The first split can be dragged.
- `drawBargaining` shows the bargaining set, and tells the objection and the answer of each player as a conversation.
- `drawModiclus` lowers the largest difference between the dissatisfactions of two groups until a single split is left.

They all accept `lang` ("en" or "pt"), `theme` ("auto", "light" or "dark"), `controls` and `onChange`, and return an object
with `setGame`, `toSVG` and `destroy`. They can be used with a mouse, a finger or the keyboard.

Pages without a build step can load it from a CDN:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/tucoopjs@0.1/dist/browser/page.js"></script>
<div data-drawing="core" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>
```

## Results computed in Python

[tucoopy](https://github.com/brennobarbosa/tucoopy) computes many more solutions and sets, and writes them to a JSON file.
The drawing functions accept that file in place of the game:

```js
const file = await (await fetch("game.json")).json();
draw("#game", file);
```

See [Games from Python](https://brennobarbosa.github.io/tucoopjs/guides/python/).

## Development

```bash
npm install
npm test
npm run format                               # Prettier
npm run typecheck                            # the demo page
npm run build:browser                        # the scripts of the documentation
mkdocs serve                                 # http://localhost:8000/tucoopjs/, with the demo
```

The results are tested against tucoopy, the nucleolus in 120 games.

To release a version, change it in `package.json` (`npm version --no-git-tag-version <version>`), merge, and push the tag
`v<version>`. The `publish` workflow tests the package and stages it on npm, where a maintainer approves it with
two-factor authentication.

## License

MIT
