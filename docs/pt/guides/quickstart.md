# Começando

## Em uma página, sem instalar nada

O script abaixo procura os elementos que têm `data-drawing` e faz os desenhos:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/tucoopjs@0.1/dist/browser/page.js"></script>

<div data-drawing="core" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>
```

## Com o npm

```bash
npm install tucoopjs
```

Ferramentas de build como o Vite e o webpack encontram o pacote pelo nome:

```js
import { draw } from "tucoopjs";

draw("#game", { v: { AB: 60, AC: 40, BC: 20, ABC: 100 } });
```

Para importar as funções sem uma etapa de build, use o arquivo que reúne todas em um só módulo:

```html
<div id="game"></div>
<script type="module">
  import { draw } from "https://cdn.jsdelivr.net/npm/tucoopjs@0.1/dist/browser/drawings.js";

  draw("#game", { v: { AB: 60, AC: 40, BC: 20, ABC: 100 } });
</script>
```

## Por onde continuar

- [Desenhos interativos](interactive.md) apresenta cada função e as opções.
- [Jogos do Python](python.md) mostra como desenhar um jogo analisado com o tucoopy.
