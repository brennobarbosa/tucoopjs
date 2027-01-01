/**
 * Texts of the demo page. The pages in English and in Portuguese have the same structure.
 *
 * The texts that mention the values of a game are functions of its facts, to follow the drawing.
 */

import type { Assumption } from "../../src/index.js";
import type { CutFacts, Facts, NegotiationFacts } from "./facts.js";

/** Chooses what to say about the power of three parties: one decides alone, all are equal, or two are equal. */
const powerLesson = ([first, second]: string[], [dictator, equal, tied]: string[]): string =>
  second === "0%" ? dictator : first === second ? equal : tied;

/** The value of each group, in sentences. */
function describeEn({ everyone, total, known, unknown, alone, list }: Facts): string {
  const pairs = known.map(({ who, without, worth }, k) =>
    k === 0 ? `Without ${without}, ${who} would earn ${worth}.` : `Without ${without}, the total would be ${worth}.`
  );
  const sentences = [`${everyone} earn ${total} together.`, ...pairs];
  if (unknown.length > 0) sentences.push(`Nobody knows what ${unknown.join(", or ")} would earn.`);
  if (alone.length > 0) sentences.push(`Alone, ${list(alone.map(({ who, worth }) => `${who} would earn ${worth}`))}.`);
  return sentences.join(" ");
}

function describePt({ everyone, total, known, unknown, alone, list }: Facts): string {
  const pairs = known.map(({ who, without, worth }, k) =>
    k === 0 ? `Sem ${without}, ${who} ganhariam ${worth}.` : `Sem ${without}, o total seria ${worth}.`
  );
  const sentences = [`${everyone} ganham ${total} em conjunto.`, ...pairs];
  if (unknown.length > 0) sentences.push(`Ninguém sabe quanto ganhariam ${unknown.join(", nem ")}.`);
  if (alone.length > 0)
    sentences.push(`Por conta própria, ${list(alone.map(({ who, worth }) => `${who} ganharia ${worth}`))}.`);
  return sentences.join(" ");
}

const en = {
  describe: describeEn,
  stories: {
    negotiation: {
      title: "Two people and one agreement",
      text: ({ players: [a, b], total, batnas, apart, zone }: NegotiationFacts) =>
        `${a} and ${b} can open a company and earn ${total} together. Without an agreement, ${a} earns ${batnas[0]} in another job and ${b} earns ${batnas[1]}. That alternative is the BATNA of each one, and nobody accepts less. ` +
        (zone
          ? `So the agreement works if ${a} receives from ${zone[0]} to ${zone[1]}: that is the ZOPA, the zone of possible agreement. Drag the point to negotiate.`
          : `The two alternatives add up to ${apart}, more than the company would earn, so there is no zone of possible agreement.`),
    },
    explore: {
      title: "Three partners and one company",
      text: (game: Facts) =>
        `Now there are three, and pairs have alternatives too. ${describeEn(game)} ` +
        (game.isStable
          ? "The green area plays the part of the ZOPA and is called the core: a split inside it gives no group a reason to leave."
          : "With these values there is no green area: whatever the split, some group has a reason to leave."),
    },
    shapley: {
      title: "What each one adds",
      text: ({ players: [a, b, c], added }: Facts) =>
        "Imagine the same partners arriving at the company one at a time. Each one receives what they add to the group that is already there. " +
        `If ${a} arrives first, then ${b}, and ${c} is the last, ${a} receives ${added[0]}, ${b} receives ${added[1]} and ${c} receives ${added[2]}. ` +
        "The order is a matter of luck, so we take the average of all of them. It is the Shapley value.",
    },
    power: {
      title: "Votes are not power",
      text: ({ players: [a, b, c], shares }: Facts, seats: number[]) =>
        `A parliament has 100 seats, and a law needs 51 votes. Party ${a} has ${seats[0]} seats, party ${b} has ${seats[1]} and party ${c} has ${seats[2]}. ` +
        "Now the parties support a law one at a time, and the one that completes the majority scores. The average is the Shapley–Shubik power index: " +
        `${shares[0]} for ${a}, ${shares[1]} for ${b} and ${shares[2]} for ${c}. ` +
        powerLesson(shares, [
          `${a} decides alone, and the others have no power at all.`,
          "The parties have different sizes, but any two of them have the majority, so the power is the same.",
          `${b} and ${c} have the same power, because either of them is enough to complete the majority of ${a}.`,
        ]),
      choose: "Seats:",
    },
    model: {
      title: "Why did the model say that?",
      features: ["Size", "Location", "Age"],
      text: ({ players: [a, b, c], everyone, total, average, first }: Facts) =>
        `A model estimates the price of houses. Its average answer is 300 thousand, and for this house the answer differs by ${total} thousand. How much of that comes from each feature? ` +
        `Here the players are the features: ${everyone}. A group is worth the change in the estimate when the model knows only those features. With ${a} alone, for example, it is ${first} thousand. ` +
        `The Shapley value divides the difference: ${average[0]} for ${a}, ${average[1]} for ${b} and ${average[2]} for ${c}. This is the idea of SHAP, a popular method to explain machine learning models.`,
    },
    nucleolus: {
      title: "The most dissatisfied first",
      text: ({ players: [a, b, c], total, nucleolusAmounts, list }: Facts, isTalmud: boolean) =>
        isTalmud && nucleolusAmounts
          ? `Someone died and left ${total}, but owes 100 to ${a}, 200 to ${b} and 300 to ${c}. The Talmud says that they should receive ${list(nucleolusAmounts)}, and for centuries nobody knew why. The answer is the nucleolus: reduce the largest dissatisfaction, then the next one, until a single split is left.`
          : "With these values, the game is no longer the estate of the Talmud, but the idea is the same: reduce the largest dissatisfaction, then the next one, until a single split is left." +
            (nucleolusAmounts ? ` Here, they receive ${list(nucleolusAmounts)}.` : ""),
      choose: "Estate:",
    },
    four: {
      title: "When a fourth partner arrives",
      text: ({ newcomer, everyone, total, fixed, amount, others, rest }: CutFacts) =>
        `${newcomer} joins the company, and now ${everyone} earn ${total} together. With four partners, the splits no longer fit in a triangle: they fill a solid, and the core is a smaller solid inside it. ` +
        `To see inside, fix the amount of one of them. If ${fixed} receives ${amount}, ${others} share ${rest}, and we are back to a triangle.`,
    },
    unknown: {
      title: "And if we do not know everything?",
      text: (game: Facts, assume: Assumption) =>
        `${describeEn(game)} ` +
        (game.unknown.length > 0
          ? `${assume === "convex" ? "If larger groups gain more" : "If all we assume is that joining never hurts"}, the splits in the darker area, when there is one, are stable anyway. The ones in the light area depend on the answer. Find out the value of a pair, or change what we assume, and watch the areas.`
          : "Now every value is known, and there is nothing left to doubt. Hide the value of a pair to see what changes."),
    },
  },
  yours: "Now, your game",
  yoursText: "Start from an example and change the values. The code and the link follow the drawing.",
  start: "Example:",
  see: "Drawing:",
  views: {
    explore: "Explore splits",
    shapley: "Shapley value",
    nucleolus: "Nucleolus",
    kernel: "Kernel",
    bargaining: "Bargaining set",
    modiclus: "Modiclus",
    unknown: "Unknown values",
  },
  examples: {
    water: {
      players: ["Northam", "Easton", "Weston"],
      name: "Water pipe",
      about:
        "The towns of Northam, Easton and Weston need water. The main pipe costs 60, and each town can build it alone or share it. The values are what each group saves by sharing.",
    },
    gas: {
      players: ["Alpha", "Beta", "Gamma"],
      name: "Pipeline",
      about: "The companies Alpha, Beta and Gamma share a gas pipeline. Each pair could build a smaller one.",
    },
    gloves: {
      players: ["Ana", "Bia", "Caio"],
      name: "Gloves",
      about: "Ana has a left glove, Bia and Caio have a right one each, and only pairs can be sold.",
    },
    majority: {
      players: ["A", "B", "C"],
      name: "Majority",
      about: "Any two of the parties A, B and C get everything, so in every split some pair gains by leaving.",
    },
    talmud: {
      players: ["Ana", "Bia", "Caio"],
      name: "Talmud",
      about: "An estate of 200 has to pay 100 to Ana, 200 to Bia and 300 to Caio.",
    },
  },
  use: "Use it in your page",
  useText: "This code draws the game that is on the screen.",
  share: "Copy a link to this game",
  copied: "Link copied.",
  failed: "Copy the address of this page.",
};

const pt: typeof en = {
  describe: describePt,
  stories: {
    negotiation: {
      title: "Duas pessoas e um acordo",
      text: ({ players: [a, b], total, batnas, apart, zone }) =>
        `${a} e ${b} podem abrir uma empresa e ganhar ${total} em conjunto. Sem acordo, ${a} ganha ${batnas[0]} em outro emprego e ${b} ganha ${batnas[1]}. Essa alternativa é a BATNA de cada pessoa, e ninguém aceita menos do que ela. ` +
        (zone
          ? `Por isso, o acordo funciona se ${a} receber de ${zone[0]} a ${zone[1]}: é a ZOPA, a zona de acordo possível. Arraste o ponto para negociar.`
          : `As duas alternativas somam ${apart}, mais do que a empresa ganharia, e por isso não há zona de acordo possível.`),
    },
    explore: {
      title: "Três sócios e uma empresa",
      text: (game) =>
        `Agora são três, e as duplas também têm alternativas. ${describePt(game)} ` +
        (game.isStable
          ? "A área verde faz o papel da ZOPA e se chama núcleo: uma divisão dentro dela não dá a nenhum grupo motivo para sair."
          : "Com estes valores não há área verde: em qualquer divisão, algum grupo tem motivo para sair."),
    },
    shapley: {
      title: "O que cada um acrescenta",
      text: ({ players: [a, b, c], added }) =>
        "Imagine os mesmos sócios chegando à empresa um de cada vez. Cada um recebe o que acrescenta ao grupo que já está lá. " +
        `Se ${a} chegar primeiro, ${b} depois e ${c} por último, ${a} recebe ${added[0]}, ${b} recebe ${added[1]} e ${c} recebe ${added[2]}. ` +
        "Como a ordem depende da sorte, tiramos a média de todas. O resultado é o valor de Shapley.",
    },
    power: {
      title: "Ter votos não é ter poder",
      text: ({ players: [a, b, c], shares }, seats) =>
        `Um parlamento tem 100 cadeiras, e uma lei precisa de 51 votos. O partido ${a} tem ${seats[0]} cadeiras, o ${b} tem ${seats[1]} e o ${c} tem ${seats[2]}. ` +
        "Agora os partidos apoiam uma lei um de cada vez, e quem completa a maioria marca um ponto. A média é o índice de poder de Shapley–Shubik: " +
        `${shares[0]} para ${a}, ${shares[1]} para ${b} e ${shares[2]} para ${c}. ` +
        powerLesson(shares, [
          `${a} decide sem ninguém, e os outros não têm poder algum.`,
          "Os partidos têm tamanhos diferentes, mas quaisquer dois formam maioria, e por isso o poder é igual.",
          `${b} e ${c} têm o mesmo poder, porque qualquer um dos dois basta para ${a} completar a maioria.`,
        ]),
      choose: "Cadeiras:",
    },
    model: {
      title: "Por que o modelo respondeu isso?",
      features: ["Área", "Bairro", "Idade"],
      text: ({ players: [a, b, c], everyone, total, average, first }) =>
        `Um modelo de aprendizado de máquina estima o preço de casas. A resposta média é 300 mil, e para esta casa a diferença foi de ${total} mil. Quanto disso vem de cada característica? ` +
        `Aqui os jogadores são as características: ${everyone}. Um grupo vale o quanto a estimativa muda quando o modelo conhece apenas essas características. Só com ${a}, por exemplo, são ${first} mil. ` +
        `O valor de Shapley reparte a diferença: ${average[0]} para ${a}, ${average[1]} para ${b} e ${average[2]} para ${c}. É a ideia do SHAP, um método muito usado para explicar modelos.`,
    },
    nucleolus: {
      title: "Primeiro, os mais insatisfeitos",
      text: ({ players: [a, b, c], total, nucleolusAmounts, list }, isTalmud) =>
        isTalmud && nucleolusAmounts
          ? `Alguém morreu e deixou ${total}, mas devia 100 a ${a}, 200 a ${b} e 300 a ${c}. O Talmude manda pagar ${list(nucleolusAmounts)}, e por séculos ninguém soube explicar por quê. A resposta é o nucleolus: reduzir a maior insatisfação, depois a seguinte, até sobrar uma única divisão.`
          : "Com estes valores, o jogo deixou de ser a herança do Talmude, mas a ideia é a mesma: reduzir a maior insatisfação, depois a seguinte, até sobrar uma única divisão." +
            (nucleolusAmounts ? ` Aqui, eles recebem ${list(nucleolusAmounts)}.` : ""),
      choose: "Patrimônio:",
    },
    four: {
      title: "Quando chega um quarto sócio",
      text: ({ newcomer, everyone, total, fixed, amount, others, rest }) =>
        `${newcomer} entra na empresa, e agora ${everyone} ganham ${total} em conjunto. Com quatro sócios, as divisões não cabem mais em um triângulo: elas preenchem um sólido, e o núcleo é um sólido menor dentro dele. ` +
        `Para ver por dentro, fixe a parte de um deles. Se ${fixed} recebe ${amount}, ${others} dividem ${rest}, e voltamos a ter um triângulo.`,
    },
    unknown: {
      title: "E se não soubermos tudo?",
      text: (game, assume) =>
        `${describePt(game)} ` +
        (game.unknown.length > 0
          ? `${assume === "convex" ? "Se grupos maiores ganham mais" : "Se supomos apenas que juntar-se nunca atrapalha"}, as divisões da área mais escura, quando ela existe, são estáveis mesmo assim. As da área clara dependem da resposta. Descubra o valor de uma dupla ou mude a suposição e veja as áreas mudarem.`
          : "Agora todos os valores são conhecidos, e não resta dúvida. Esconda o valor de uma dupla para ver o que muda."),
    },
  },
  yours: "Agora, o seu jogo",
  yoursText: "Comece por um exemplo e mude os valores. O código e o link acompanham o desenho.",
  start: "Exemplo:",
  see: "Desenho:",
  views: {
    explore: "Explorar divisões",
    shapley: "Valor de Shapley",
    nucleolus: "Nucleolus",
    kernel: "Kernel",
    bargaining: "Conjunto de barganha",
    modiclus: "Modiclus",
    unknown: "Valores desconhecidos",
  },
  examples: {
    water: {
      players: ["Serra", "Vale", "Praia"],
      name: "Rede de água",
      about:
        "As cidades de Serra, Vale e Praia precisam de água. A tubulação principal custa 60, e cada cidade pode construir a sua ou dividir com as outras. Os valores são o que cada grupo economiza ao dividir.",
    },
    gas: {
      players: ["Alfa", "Beta", "Gama"],
      name: "Gasoduto",
      about: "As empresas Alfa, Beta e Gama dividem um gasoduto. Cada dupla poderia construir um menor.",
    },
    gloves: {
      players: ["Ana", "Bia", "Caio"],
      name: "Luvas",
      about: "Ana tem uma luva esquerda, Bia e Caio têm uma direita cada, e só dá para vender o par.",
    },
    majority: {
      players: ["A", "B", "C"],
      name: "Maioria",
      about:
        "Quaisquer dois dos partidos A, B e C ficam com tudo, e por isso em toda divisão alguma dupla ganha saindo.",
    },
    talmud: {
      players: ["Ana", "Bia", "Caio"],
      name: "Talmude",
      about: "Um patrimônio de 200 precisa pagar 100 a Ana, 200 a Bia e 300 a Caio.",
    },
  },
  use: "Use na sua página",
  useText: "Este código desenha o jogo que está na tela.",
  share: "Copiar link deste jogo",
  copied: "Link copiado.",
  failed: "Copie o endereço desta página.",
};

export type Lang = "en" | "pt";
export const texts: Record<Lang, typeof en> = { en, pt };
