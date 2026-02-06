# tucoopjs

`@tucoopjs/core` is a small visualization/player for cooperative TU games (contract-first).

What you get:

- A stable JSON contract (schemas ship in `schema/`)
- TypeScript types mirroring the schema
- A dependency-free runtime parser (`parseAnimationSpec`) with readable errors
- Canvas-based visualization for up to `n=4` (with projection)

## Install

```bash
npm i @tucoopjs/core
```

## Quickstart

```js
import { CanvasVizPlayer, parseAnimationSpec } from "@tucoopjs/core";

const raw = await fetch("/spec.json").then((r) => r.json());
const spec = parseAnimationSpec(raw);

const canvas = document.querySelector("canvas");
if (!canvas) throw new Error("Missing canvas");

const viz = new CanvasVizPlayer(canvas, spec, { loop: true });
viz.play();
```

## Docs

- Guides: see the sidebar
- JSON contract: `guides/contract.md`
- Demo: `guides/demo.md`
- API (generated): `api/` (run `npm run docs`)
- Site (MkDocs): `npm run docs:site` (EN) and `npm run docs:site:pt` (PT)
