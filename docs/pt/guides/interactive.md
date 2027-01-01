# Desenhos interativos

Estas funções desenham um jogo pequeno a partir do valor de cada grupo. `drawNegotiation` é para 2 jogadores, `drawFour` é para 4, e as outras são para 3. Elas não precisam de servidor nem de Python.

```js
import {
  draw,
  drawBargaining,
  drawFour,
  drawIncomplete,
  drawKernel,
  drawModiclus,
  drawNegotiation,
  drawNucleolus,
  drawShapley,
} from "tucoopjs";

const game = { v: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 } };

drawNegotiation("#deal", { v: { Ana: 40, Bia: 20, "Ana,Bia": 100 } });
draw("#explore", game);
drawShapley("#shapley", game);
drawNucleolus("#nucleolus", game);
drawKernel("#kernel", game);
drawBargaining("#bargaining", game);
drawModiclus("#modiclus", game);
drawIncomplete("#unknown", { v: { ...game.v, "Ana,Caio": null } });
drawFour("#four", { v: { ...game.v, "Ana,Davi": 30, "Ana,Bia,Davi": 90, "Ana,Bia,Caio,Davi": 140 } });
```

| Função | O que mostra |
|---|---|
| `drawNegotiation` | Dois jogadores: a BATNA de cada um e os acordos que servem aos dois, a ZOPA |
| `draw` | O núcleo e uma divisão que pode ser arrastada, com a insatisfação de cada grupo |
| `drawShapley` | Os jogadores chegam um a um, em todas as ordens, e a média é o valor de Shapley |
| `drawNucleolus` | A maior insatisfação permitida diminui, rodada a rodada, até sobrar uma única divisão |
| `drawKernel` | A cada passo, dois jogadores equilibram suas ameaças, até chegar ao kernel. A divisão inicial pode ser arrastada |
| `drawBargaining` | O conjunto de barganha e uma divisão que pode ser arrastada, com as objeções e as respostas de cada jogador |
| `drawModiclus` | A maior diferença permitida entre a insatisfação de dois grupos diminui, até sobrar uma única divisão |
| `drawIncomplete` | Quando faltam valores, as divisões que são estáveis mesmo assim e as que dependem deles |
| `drawFour` | Quatro jogadores: o núcleo em 3D e um corte dele, em que o ponto pode ser arrastado |

## O jogo

O campo `v` traz o valor de cada grupo, e os grupos omitidos valem 0. Nomes de uma letra podem ser escritos juntos, como em `{ AB: 60 }`. Nomes mais longos são separados por vírgulas. Para escolher a ordem dos jogadores, use `players: ["Ana", "Bia", "Caio"]`.

## Quatro jogadores

Com quatro jogadores, as divisões preenchem um tetraedro, e o núcleo é um sólido dentro dele. Em `drawFour`, a parte de um jogador fica fixa, e isso corta o tetraedro. No corte, que é um triângulo, os outros três dividem o que sobra.

<div data-drawing="four" data-game='{ "v": { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Davi": 30, "Bia,Davi": 20, "Caio,Davi": 10, "Ana,Bia,Caio": 100, "Ana,Bia,Davi": 90, "Ana,Caio,Davi": 70, "Bia,Caio,Davi": 50, "Ana,Bia,Caio,Davi": 140 } }' data-options='{ "controls": false }'></div>

A barra muda a parte fixa, e os botões escolhem de quem ela é: o sólido gira até que esse jogador fique no topo. A opção `fixed` diz quem começa no topo.

Quando a divisão está no núcleo, a parte verde do corte também é um núcleo: o do jogo reduzido de Davis e Maschler. Nele, cada grupo dos três pode chamar o quarto jogador, desde que lhe pague a parte que já foi combinada.

## Valores desconhecidos

Em `drawIncomplete`, `null` indica um valor que não se conhece. Só as duplas podem ser desconhecidas. A opção `assume` diz o que se supõe sobre elas:

- `"superadditive"`, o padrão: dois grupos valem, juntos, pelo menos a soma do que valem separados;
- `"convex"`: quanto maior o grupo, mais um novo jogador acrescenta a ele.

Os botões revelam ou escondem o valor de cada dupla. Para mais jogadores, e para a teoria, veja [Jogos incompletos](https://brennobarbosa.github.io/tucoopy/pt/theory/incomplete_games/) no tucoopy.

## Em uma página sem etapa de build

O script deste site faz os desenhos que estão descritos no HTML de uma página:

```html
<script type="module" src="https://brennobarbosa.github.io/tucoopjs/javascripts/page.js"></script>

<div data-drawing="nucleolus" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>
```

<div data-drawing="nucleolus" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>

`data-drawing` pode ser `core`, `negotiation`, `shapley`, `nucleolus`, `kernel`, `bargaining`, `modiclus`, `incomplete` ou `four`. As opções abaixo vão em `data-options`, também em JSON. O script está sempre na versão mais recente. Para guardar uma cópia, execute `npm run build:browser` e use `dist/browser/page.js`, ou `dist/browser/drawings.js` para chamar as funções por conta própria.

## Exemplos em Python que rodam na página

O mesmo script permite editar e executar os exemplos em Python de uma página, com o [Pyodide](https://pyodide.org). Isso acontece nas páginas que têm um elemento com `data-python`:

```html
<div data-python data-packages="highspy" data-archive="/tucoopy/pt/python/tucoopy.zip"></div>

<div data-drawing="nucleolus" data-python-game="g" data-game='{ "v": { "AB": 60, "AC": 40, "BC": 20, "ABC": 100 } }'></div>
```

- `data-packages`: pacotes que o Pyodide oferece, separados por espaços.
- `data-archive`: endereço de um arquivo zip com mais um pacote, escrito só em Python.
- `data-python-game`, em um desenho: nome de uma variável. Depois de cada execução, o desenho mostra o jogo do tucoopy que está nessa variável.

Os exemplos são os blocos de código com a classe `language-python` ou `language-py`. Eles compartilham as variáveis, e a execução de um deles começa pelo primeiro que ainda falta ou foi alterado. O Python só é baixado quando o leitor executa o primeiro exemplo, e roda em um worker, para que a página não trave. A [página do nucleolus](https://brennobarbosa.github.io/tucoopy/pt/theory/nucleolus/) usa tudo isso.

Para guardar uma cópia do script, coloque `python-worker.js` na mesma pasta de `page.js`.

## Opções

| Opção | Significado | Padrão |
|---|---|---|
| `lang` | `"en"` ou `"pt"` | idioma da página |
| `theme` | `"auto"`, `"light"` ou `"dark"` | `"auto"`, que segue o `color-scheme` da página |
| `controls` | mostra os campos que alteram o jogo | `true` |
| `onChange` | função chamada quando o jogo muda | – |
| `allocation` | divisão inicial, em `draw`, `drawFour`, `drawNegotiation`, `drawKernel` e `drawBargaining` | valor de Shapley; nos dois últimos, excedente igual |
| `fixed` | jogador cuja parte começa fixa, em `drawFour` | o último |

## Métodos

Todas devolvem um objeto com `game`, `setGame(game)`, `toSVG()` e `destroy()`. Os de `draw`, `drawFour`, `drawNegotiation`, `drawKernel` e `drawBargaining` também têm `allocation` e `setAllocation(x)`. O de `drawFour` tem ainda `fixed` e `setFixed(name)`. O de `drawIncomplete` tem `allocation`, `assume` e `setAssumption(name)`. Os desenhos passo a passo têm `goTo(position)`, em que 0 é o início.
