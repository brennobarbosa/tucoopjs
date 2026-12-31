# Quickstart

## In a page, without installing anything

The script below looks for the elements with `data-drawing` and makes the drawings:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/tucoopjs@0.1/dist/browser/page.js"></script>

<div data-drawing="core" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>
```

## With npm

```bash
npm install tucoopjs
```

A bundler such as Vite or webpack finds the package by its name:

```js
import { draw } from "tucoopjs";

draw("#game", { v: { AB: 60, AC: 40, BC: 20, ABC: 100 } });
```

To import the functions without a build step, use the file that has all of them in a single module:

```html
<div id="game"></div>
<script type="module">
  import { draw } from "https://cdn.jsdelivr.net/npm/tucoopjs@0.1/dist/browser/drawings.js";

  draw("#game", { v: { AB: 60, AC: 40, BC: 20, ABC: 100 } });
</script>
```

## Where to go next

- [Interactive drawings](interactive.md) presents each function and the options.
- [Games from Python](python.md) shows how to draw a game analyzed with tucoopy.
