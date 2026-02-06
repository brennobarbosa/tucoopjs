# Quickstart

## Install

```bash
npm i @tucoopjs/core
```

This package is ESM (`"type": "module"`).

## Parse + play

```js
import { CanvasVizPlayer, parseAnimationSpec } from "@tucoopjs/core";

const raw = await fetch("/spec.json").then((r) => r.json());
const spec = parseAnimationSpec(raw);

const canvas = document.querySelector("canvas");
const viz = new CanvasVizPlayer(canvas, spec, {
  loop: true,
  enableCameraDrag: true, // useful mainly for n=4
});
viz.play();
```

## Script tag build (global)

If you need a single-file browser build (no ESM imports), build the IIFE global bundle:

```bash
npm run build:umd
```

Then load `dist/umd/index.global.js` and use `window.TUCoopCore`:

```html
<script src="/path/to/index.global.js"></script>
<script>
  const { CanvasVizPlayer, parseAnimationSpec } = window.TUCoopCore;
  // ...
<\/script>
```

## Optional: full JSON Schema validation (Node-only)

If you want full JSON Schema validation, install Ajv in your app:

```bash
npm i ajv
```

Then:

```js
import { assertAnimationSpecSchema } from "@tucoopjs/core/validate";

const raw = JSON.parse(fs.readFileSync("spec.json", "utf8"));
const spec = await assertAnimationSpecSchema(raw);
```

Notes:
- `@tucoopjs/core/validate` is **Node-only** (it reads schema files from disk).
- In the browser, prefer `parseAnimationSpec(raw)` (fast, dependency-free), or validate with Ajv using the shipped schemas.
