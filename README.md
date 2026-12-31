# tucoopjs-js (`@tucoopjs/core`)

Pacote TypeScript/JavaScript para tocar animações pré-computadas de teoria dos jogos cooperativos (TU).

Entrada: um JSON “animation spec” gerado pelo `tucoopy` (o schema fica em `schema/tucoop-animation.schema.json`).

Objetivos:
- runtime sem dependências (fácil de embutir e fazer deploy)
- renderizar jogos TU com até 4 jogadores (n=4 via projeção)

## Instalação

No seu projeto:

```bash
npm install @tucoopjs/core
```

Este pacote é ESM (`"type": "module"`). Em bundlers modernos (Vite, Webpack 5+, etc.) funciona direto.

## Uso (Canvas 2D)

Exemplo mínimo:

```js
import { CanvasVizPlayer, parseAnimationSpec } from "@tucoopjs/core";

const raw = await (await fetch("/path/to/spec.json")).json();
const spec = parseAnimationSpec(raw); // validação em runtime (erros legíveis)

const canvas = document.querySelector("canvas");
if (!canvas) throw new Error("canvas não encontrado");

const viz = new CanvasVizPlayer(canvas, spec, {
  loop: true,
  draw: { padding: 48 },
  enableCameraDrag: true, // útil apenas para n=4
  onHover: (info) => {
    // Inclui a “coalizão bloqueadora” (baseada no excesso máximo).
    console.log(info);
  },
});

viz.play();
```

## Gerando o JSON (Python -> JS)

O `tucoopy` já tem exemplos que geram o spec:
- `tucoopy repo: examples/05_animation_spec_to_file.py`

E a doc da spec:
- `tucoopy repo: docs/{en,pt}/guides/animation_spec.md`

## Scripts (neste pacote)

Dentro de `tucoopjs/`:

- Build (gera `dist/`): `npm run build`
- Testes: `npm test`

## Demo (neste repo)

1) Build:

```bash
cd tucoopjs
npm run build
```

2) Sirva o diretório `demo/` com um servidor estático (abrir via `file://` normalmente quebra `fetch`):

```bash
cd demo
python -m http.server 5173
```

3) Abra no navegador:
- `http://localhost:5173/`

## Computar no front (quando for simples)

Ideia: o `spec.json` pode vir “cru” (só `game` + `series`) e o front preenche automaticamente
algumas coisas baratas para `n<=4` (por padrão), sem chamar backend.

Use `deriveAnalysis(spec)`:

```js
import { deriveAnalysis, parseAnimationSpec } from "@tucoopjs/core";

const raw = await (await fetch("/path/to/spec.json")).json();
const spec = deriveAnalysis(parseAnimationSpec(raw));

// Agora `spec.analysis.solutions` pode conter shapley/banzhaf
// e `spec.analysis.sets` pode conter imputation/core/weber, quando viável.
```

O comportamento padrão é “não sobrescrever”: se o Python já tiver colocado resultados em `analysis`,
o JS só completa o que estiver faltando.

Para exibir o que veio em `analysis` (tabelas/listas no UI), use:

```js
import { summarizeAnalysis, formatAnalysisSummary } from "@tucoopjs/core";

const summary = summarizeAnalysis(spec, { maxPlayersForExcess: 4 });
console.log(formatAnalysisSummary(summary));
```

### Quando chamar Python (sem backend no browser)

Para coisas que dependem de otimização/LP (ex.: least-core, nucleolus, balancedness, bargaining set)
ou algoritmos mais pesados/instáveis numericamente, a recomendação é:

- rodar no Python offline (ou em um backend quando necessário),
- gravar os resultados em `analysis` (vértices/pontos/índices/tabelas),
- e o `@tucoopjs/core` fica responsável por **desenhar** (n<=4) e **apresentar** os dados.
