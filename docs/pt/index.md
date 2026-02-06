# tucoopjs

`@tucoopjs/core` é um player/visualização leve para jogos cooperativos TU (contract-first).

O que você ganha:

- Um contrato JSON estável (schemas em `schema/`)
- Tipos TypeScript espelhando o schema
- Um parser sem dependências (`parseAnimationSpec`) com erros legíveis
- Visualização em Canvas para até `n=4` (com projeção)

## Instalação

```bash
npm i @tucoopjs/core
```

## Começando

```js
import { CanvasVizPlayer, parseAnimationSpec } from "@tucoopjs/core";

const raw = await fetch("/spec.json").then((r) => r.json());
const spec = parseAnimationSpec(raw);

const canvas = document.querySelector("canvas");
if (!canvas) throw new Error("canvas não encontrado");

const viz = new CanvasVizPlayer(canvas, spec, { loop: true });
viz.play();
```

## Docs

- Guias: veja a sidebar
- Contrato JSON: `guides/contract.md`
- Demo: `guides/demo.md`
- API (gerada, em inglês): `../api/` (rode `npm run docs`)
- Site (MkDocs): `npm run docs:site` (EN) e `npm run docs:site:pt` (PT)
