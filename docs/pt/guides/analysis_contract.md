# Contrato de analysis

`analysis` é opcional. Quando existe, a demo e o renderer conseguem desenhar e resumir os dados.

## Soluções (pontos)

`analysis.solutions` é um mapa de soluções pontuais:

- `{ [solutionId]: { allocation: number[], meta?: object } }`

Exemplos de IDs comuns:
- `shapley`, `banzhaf`, `nucleolus` (quando computado no Python)

## Conjuntos (geometria)

`analysis.sets` é um mapa de conjuntos usados para visualização:

- conjuntos poliedrais: `{ vertices: number[][] }`
- nuvens de pontos: `{ points: number[][] }` (ex.: amostras do kernel / pre-kernel)

## Completar no client (n pequeno)

Para `n` pequeno (especialmente `n<=4`), dá para completar o que estiver faltando sem backend:

```js
import { deriveAnalysis, parseAnimationSpec } from "@tucoopjs/core";

const spec = deriveAnalysis(parseAnimationSpec(raw));
```

Por padrão, `deriveAnalysis` não sobrescreve o que já existe em `analysis`.

