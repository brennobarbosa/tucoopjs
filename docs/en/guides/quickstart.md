# Quickstart

The package is not on npm yet. There are two ways to use it.

## In a page, without installing anything

The script of this site looks for the elements with `data-drawing` and makes the drawings:

```html
<script type="module" src="https://brennobarbosa.github.io/tucoopjs/javascripts/page.js"></script>

<div data-drawing="core" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>
```

## From the source code

```bash
git clone https://github.com/brennobarbosa/tucoopjs
cd tucoopjs
npm install
npm run build
```

The file `dist/browser/drawings.js` has every function in a single module, without dependencies:

```html
<div id="game"></div>
<script type="module">
  import { draw } from "./drawings.js";

  draw("#game", { v: { AB: 60, AC: 40, BC: 20, ABC: 100 } });
</script>
```

## Where to go next

- [Interactive drawings](interactive.md) presents each function and the options.
- [Games from Python](python.md) shows how to draw a game analyzed with tucoopy.
