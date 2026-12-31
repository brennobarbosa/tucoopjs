# Começando

O pacote ainda não está no npm. Há duas formas de usá-lo.

## Em uma página, sem instalar nada

O script deste site procura os elementos que têm `data-drawing` e faz os desenhos:

```html
<script type="module" src="https://brennobarbosa.github.io/tucoopjs/javascripts/page.js"></script>

<div data-drawing="core" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>
```

## A partir do código-fonte

```bash
git clone https://github.com/brennobarbosa/tucoopjs
cd tucoopjs
npm install
npm run build
```

O arquivo `dist/browser/drawings.js` tem todas as funções em um só módulo, sem dependências:

```html
<div id="game"></div>
<script type="module">
  import { draw } from "./drawings.js";

  draw("#game", { v: { AB: 60, AC: 40, BC: 20, ABC: 100 } });
</script>
```

## Por onde continuar

- [Desenhos interativos](interactive.md) apresenta cada função e as opções.
- [Jogos do Python](python.md) mostra como desenhar um jogo analisado com o tucoopy.
