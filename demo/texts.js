/** Texts and games of the demo page. The pages in English and in Portuguese have the same structure. */

const en = {
  title: "How should we split what we earn together?",
  lead: "When people work together, they earn more than apart. These drawings show the ways to split the result, and who would rather leave.",
  other: "Português",
  stories: {
    explore: [
      "Three partners and one company",
      "Ana, Bia and Caio earn 100 together. Without Caio, the other two would earn 60. Without Bia, 40. Without Ana, 20. Drag the point: a split in the green area gives no group a reason to leave.",
    ],
    shapley: [
      "What each one adds",
      "Imagine the same partners arriving at the company one at a time. Each one receives what they add to the group that is already there. The order is a matter of luck, so we take the average of all of them. It is the Shapley value.",
    ],
    nucleolus: [
      "The most dissatisfied first",
      "Someone died and left 200, but owes 100 to Ana, 200 to Bia and 300 to Caio. The Talmud says that they should receive 50, 75 and 75, and for centuries nobody knew why. The answer is the nucleolus: reduce the largest dissatisfaction, then the next one, until a single split is left.",
    ],
    unknown: [
      "And if we do not know everything?",
      "Ana and Bia have worked together, but the other pairs never existed, and nobody knows what they would be worth. If larger groups gain more, some splits are stable anyway: the ones in the darker area. The others depend on the answer. Find out the value of a pair, or assume less, and watch the areas.",
    ],
  },
  yours: "Now, your game",
  yoursText: "Start from an example and change the values. The code and the link follow the drawing.",
  start: "Example:",
  see: "Drawing:",
  views: {
    explore: "Explore splits",
    shapley: "Shapley value",
    nucleolus: "Nucleolus",
    unknown: "Unknown values",
  },
  examples: {
    water: [
      "Water pipe",
      "Three towns need water. The main pipe costs 60, and each town can build it alone or share it. The values are what each group saves by sharing.",
    ],
    gas: ["Pipeline", "Three companies share a gas pipeline. Each pair could build a smaller one."],
    gloves: ["Gloves", "Ana has a left glove, Bia and Caio have a right one each, and only pairs can be sold."],
    majority: ["Majority", "Any two players get everything, so in every split some pair gains by leaving."],
    talmud: ["Talmud", "An estate of 200 has to pay debts of 100, 200 and 300."],
  },
  use: "Use it in your page",
  useText: "This code draws the game that is on the screen.",
  share: "Copy a link to this game",
  copied: "Link copied.",
  failed: "Copy the address of this page.",
  player: "Player for results computed with tucoopy",
};

/** @type {typeof en} */
const pt = {
  title: "Como dividir o que ganhamos juntos?",
  lead: "Quem trabalha em conjunto ganha mais do que separado. Estes desenhos mostram as formas de dividir o resultado e quem prefere sair.",
  other: "English",
  stories: {
    explore: [
      "Três sócios e uma empresa",
      "Ana, Bia e Caio ganham 100 juntos. Sem Caio, as outras duas ganhariam 60. Sem Bia, seriam 40. Sem Ana, 20. Arraste o ponto: uma divisão na área verde não dá a nenhum grupo motivo para sair.",
    ],
    shapley: [
      "O que cada um acrescenta",
      "Imagine os mesmos sócios chegando à empresa um de cada vez. Cada um recebe o que acrescenta ao grupo que já está lá. Como a ordem depende da sorte, tiramos a média de todas. O resultado é o valor de Shapley.",
    ],
    nucleolus: [
      "Primeiro, os mais insatisfeitos",
      "Alguém morreu e deixou 200, mas devia 100 a Ana, 200 a Bia e 300 a Caio. O Talmude manda pagar 50, 75 e 75, e por séculos ninguém soube explicar por quê. A resposta é o nucleolus: reduzir a maior insatisfação, depois a seguinte, até sobrar uma única divisão.",
    ],
    unknown: [
      "E se não soubermos tudo?",
      "Ana e Bia já trabalharam juntas, mas as outras duplas nunca existiram, e ninguém sabe quanto valeriam. Se grupos maiores ganham mais, algumas divisões são estáveis mesmo assim: as da área mais escura. As outras dependem da resposta. Descubra o valor de uma dupla ou suponha menos e veja as áreas mudarem.",
    ],
  },
  yours: "Agora, o seu jogo",
  yoursText: "Comece por um exemplo e mude os valores. O código e o link acompanham o desenho.",
  start: "Exemplo:",
  see: "Desenho:",
  views: {
    explore: "Explorar divisões",
    shapley: "Valor de Shapley",
    nucleolus: "Nucleolus",
    unknown: "Valores desconhecidos",
  },
  examples: {
    water: [
      "Rede de água",
      "Três cidades precisam de água. A tubulação principal custa 60, e cada cidade pode construir a sua ou dividir com as outras. Os valores são o que cada grupo economiza ao dividir.",
    ],
    gas: ["Gasoduto", "Três empresas dividem um gasoduto. Cada dupla poderia construir um menor."],
    gloves: ["Luvas", "Ana tem uma luva esquerda, Bia e Caio têm uma direita cada, e só dá para vender o par."],
    majority: [
      "Maioria",
      "Quaisquer dois jogadores ficam com tudo, e por isso em toda divisão alguma dupla ganha saindo.",
    ],
    talmud: ["Talmude", "Um patrimônio de 200 precisa pagar dívidas de 100, 200 e 300."],
  },
  use: "Use na sua página",
  useText: "Este código desenha o jogo que está na tela.",
  share: "Copiar link deste jogo",
  copied: "Link copiado.",
  failed: "Copie o endereço desta página.",
  player: "Player para resultados calculados com o tucoopy",
};

export const texts = { en, pt };

export const PLAYERS = ["Ana", "Bia", "Caio"];

/** Games of the stories, one for each drawing. `null` is a value that is not known. */
export const storyGames = {
  explore: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 },
  shapley: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 },
  nucleolus: { "Bia,Caio": 100, "Ana,Bia,Caio": 200 },
  unknown: { "Ana,Bia": 60, "Ana,Caio": null, "Bia,Caio": null, "Ana,Bia,Caio": 100 },
};

/** Games to start from. */
export const exampleGames = {
  water: { "Ana,Bia": 60, "Ana,Caio": 60, "Bia,Caio": 60, "Ana,Bia,Caio": 120 },
  gas: { "Ana,Bia": 70, "Ana,Caio": 50, "Bia,Caio": 30, "Ana,Bia,Caio": 100 },
  gloves: { "Ana,Bia": 1, "Ana,Caio": 1, "Ana,Bia,Caio": 1 },
  majority: { "Ana,Bia": 1, "Ana,Caio": 1, "Bia,Caio": 1, "Ana,Bia,Caio": 1 },
  talmud: { "Bia,Caio": 100, "Ana,Bia,Caio": 200 },
};
