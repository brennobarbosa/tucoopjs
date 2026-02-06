# Começando (Quickstart)

## Instalação

```bash
npm i @tucoopjs/core
```

Este pacote é ESM (`"type": "module"`).

## Parse + play

```js
import { CanvasVizPlayer, parseAnimationSpec } from "@tucoopjs/core";

const raw = await fetch("/spec.json").then((r) => r.json());
const spec = parseAnimationSpec(raw);

const canvas = document.querySelector("canvas");
const viz = new CanvasVizPlayer(canvas, spec, {
  loop: true,
  enableCameraDrag: true, // Ãºtil principalmente para n=4
});
viz.play();
```

## Build para `<script>` (global)

Se você precisar de um build single-file para browser (sem imports ESM), gere o bundle IIFE global:

```bash
npm run build:umd
```

Depois carregue `dist/umd/index.global.js` e use `window.TUCoopCore`:

```html
<script src="/path/to/index.global.js"></script>
<script>
  const { CanvasVizPlayer, parseAnimationSpec } = window.TUCoopCore;
  // ...
<\/script>
```

## Opcional: validação completa por JSON Schema (só Node)

Se você quiser validação completa por JSON Schema, instale Ajv no seu app:

```bash
npm i ajv
```

Depois:

```js
import { assertAnimationSpecSchema } from "@tucoopjs/core/validate";

const raw = JSON.parse(fs.readFileSync("spec.json", "utf8"));
const spec = await assertAnimationSpecSchema(raw);
```

Notas:
- `@tucoopjs/core/validate` é **só Node** (lê os schemas do disco).
- No browser, prefira `parseAnimationSpec(raw)` (rápido, sem deps) ou valide com Ajv usando os schemas do pacote.
