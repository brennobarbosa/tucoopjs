/** Texts of the interface, in English and Portuguese. */

/** Texts of the drawings that lower a limit round by round. */
export type RoundsText = {
  /** What the limit is about. */
  allowed: string;
  ranges: string;
  rangesHint: string;
  start: string;
  lowering: (isFirst: boolean) => string;
  stuck: (level: string, isFirst: boolean) => string;
  only: string;
  /** When there is a single split from the start. */
  already: string;
  result: string;
};

const en = {
  and: "and",
  values: "What each group is worth",
  split: "The split",
  yours: "Your split",
  core: "Core",
  shapley: "Shapley value",
  equalSurplus: "Equal surplus",
  receives: "receives",
  worth: "is worth",
  dissatisfaction: "dissatisfaction",
  atMost: (x: string) => `at most ${x}`,
  stable: "No group gains by leaving. This split is in the core.",
  unhappy: (who: string, one: boolean, worth: string, gets: string) =>
    `${who} would rather leave: ${one ? "alone they are" : "together they are"} worth ${worth}, but here they receive ${gets}.`,
  zone: (who: string) => `${who} would leave`,
  emptyCore: "The core is empty: whatever the split, some group gains by leaving.",
  noSplit: "Working together is worth less than staying apart, so no split satisfies every player.",
  drag: "Drag the point, or focus it and use the arrow keys.",
  reset: "Reset",
  previous: "Back",
  next: "Next",
  play: "Play",
  pause: "Pause",
  progress: "Progress",
  steps: "Rounds",
  tied: "Several splits are still tied, so there is another round.",
  round: (k: number) => `Round ${k}`,
  between: (low: string, high: string) => `${low} to ${high}`,
  limit: (level: string) => `limit ${level}`,
  gets: (who: string, one: boolean, x: string) => `${who} receive${one ? "s" : ""} ${x}`,
  nucleolus: {
    allowed: "Largest dissatisfaction allowed",
    ranges: "Dissatisfaction of each group",
    rangesHint: "Each bar covers the values that are still possible. The line is the limit.",
    start:
      "To begin, every split that gives each player at least what they are worth alone. The dissatisfaction of a group is what it is worth minus what it receives. Below zero, the group receives more than it is worth.",
    lowering: (isFirst) =>
      isFirst
        ? "We lower the largest dissatisfaction allowed, and splits that break the limit are left out."
        : "The settled groups stay as they are. We lower the limit for the others.",
    stuck: (level, isFirst) =>
      `Below ${level}, no split would suit ${isFirst ? "every group" : "every group still open"}.`,
    only: "A single split is left: the nucleolus.",
    already: "Only one split gives each player at least what they are worth alone. It is the nucleolus.",
    result: "Nucleolus",
  } satisfies RoundsText as RoundsText,
  modiclus: {
    allowed: "Largest difference allowed",
    ranges: "Differences that decide the round",
    rangesHint:
      "Dissatisfaction of the first group minus that of the second. Nobody is the empty group, whose dissatisfaction is zero. Each bar covers the values that are still possible, and the line is the limit.",
    start:
      "To begin, every split that gives each player at least what they are worth alone. In each one, we compare the dissatisfaction of every two groups: what the group is worth minus what it receives.",
    lowering: (isFirst) =>
      isFirst
        ? "We lower the largest difference allowed between two groups, and splits that break the limit are left out."
        : "The settled differences stay as they are. We lower the limit for the others.",
    stuck: (level, isFirst) =>
      `Below ${level}, every split would break the limit in some ${isFirst ? "comparison" : "comparison still open"}.`,
    only: "A single split is left: the modiclus.",
    already: "Only one split gives each player at least what they are worth alone. It is the modiclus.",
    result: "Modiclus",
  } satisfies RoundsText as RoundsText,
  nobody: "nobody",
  against: (who: string, other: string) => `${who} against ${other}`,
  outside: (split: string) =>
    `The modiclus of this game gives some player less than they are worth alone, so it is outside the triangle: ${split}.`,
  kernel: "Kernel",
  firstSplit: "First split",
  dragStart: "Drag the ring to start from another split, or focus it and use the arrow keys.",
  imbalance: "Largest imbalance between two threats",
  threats: "Threats",
  threatsHint:
    "The threat of a player against another is the largest dissatisfaction among the groups that have the first and not the second.",
  equals: (a: string, b: string) => `${a} = ${b}`,
  transfers: "Transfers",
  step: (k: number) => `Step ${k}`,
  passes: (from: string, to: string, x: string) => `${from} gives ${x} to ${to}`,
  andSoOn: "And so on",
  smaller: "Smaller and smaller transfers",
  kernelStart:
    "Each player threatens the others with the groups they can form without them. On each line, the threats of two players are equal. Every step makes the largest transfer needed, which takes a pair to its line.",
  threatens: (who: string, other: string, larger: string, smaller: string) =>
    `${who} threatens ${other} with ${larger}, and ${other} can only answer with ${smaller}.`,
  pays: (from: string, to: string, x: string) => `To balance them, ${from} gives ${x} to ${to}.`,
  paysAll: (from: string, to: string, x: string) =>
    `${from} gives ${x} to ${to}, and keeps only what they are worth alone.`,
  goesOn: "One transfer undoes part of the other, so they go on, smaller and smaller, towards this split.",
  balanced: "The threats of every pair are equal: this split is in the kernel.",
  settled:
    "This split is in the kernel. Some threats are still larger than others, but those who are under them already receive only what they are worth alone.",
  sameEnd: "With three players, every start leads to the same split.",
  bargaining: "Bargaining set",
  bargainingCore: "Core, which is part of the bargaining set",
  who: "Who objects to whom",
  verdicts: { none: "nothing to offer", answered: "answered", alone: "nothing to lose", justified: "no answer" },
  toBargaining: "Go to the bargaining set",
  inBargaining: "Every objection has an answer. This split is in the bargaining set.",
  alsoCore: "Nobody even has an objection. This split is in the core, and so in the bargaining set.",
  unanswered: (who: string, other: string) => `${who} has an objection, and ${other} has no answer to it.`,
  objectionZone: (who: string, other: string) => `${who} objects to ${other}`,
  says: (who: string, words: string) => `${who}: “${words}”`,
  noObjection: (partner: string, worth: string, gets: string) =>
    `${partner} and I are worth ${worth}, and we already receive ${gets}. I have nothing better to offer.`,
  objects: (other: string, partner: string, worth: string, keeps: string, offer: string) =>
    `${other}, without you, ${partner} and I are worth ${worth}. I keep ${keeps} and ${partner} takes ${offer}, more than each of us receives now.`,
  answers: (partner: string, offer: string, rest: string, now: string) =>
    `I can pay ${partner} the same ${offer} and keep ${rest}, and I receive ${now} now.`,
  nothingToLose: (now: string) => `I receive ${now}, which is what I am worth alone. I have nothing to lose.`,
  cannotAnswer: (partner: string, offer: string, now: string, needed: string, worth: string) =>
    `To pay ${offer} to ${partner} and keep my ${now}, I would need ${needed}, but ${partner} and I are worth ${worth}.`,
  orders: "Orders of arrival",
  order: "order",
  average: "average",
  averageSoFar: "Average so far",
  oneOrder: "Result of one order",
  arrivalStart:
    "The players arrive one at a time. Each one receives what they add to the group that is already there. The Shapley value is the average over all the orders.",
  arrivesFirst: (who: string, adds: string) => `${who} arrives first and is worth ${adds} alone.`,
  arrives: (who: string, adds: string, before: string, after: string, now: string) =>
    `${who} arrives and adds ${adds}: ${now} are worth ${after}, and before that it was ${before}.`,
  orderDone: (k: number, total: number) => `Order ${k} of ${total} is complete.`,
  arrivalEnd: "All the orders have the same weight. Their average is the Shapley value.",
  assumption: "What we assume",
  superadditive: "Joining never hurts",
  superadditiveHint: "Two groups are worth at least as much together as apart.",
  convex: "Larger groups gain more",
  convexHint: "The larger the group, the more a new player adds to it.",
  reveal: "Find out",
  hide: "Hide",
  revealed: (who: string) => `Find out what ${who} are worth`,
  hidden: (who: string) => `Hide what ${who} are worth`,
  always: "Always stable",
  possible: "Depends on what is missing",
  alwaysStable: "No group gains by leaving, whatever the missing values are.",
  depends: (conditions: string[]) => `We cannot tell yet. This split is stable if ${conditions.join(", and if ")}.`,
  condition: (who: string, most: string) => `${who} are worth at most ${most}`,
  contradiction: "These values contradict what we assume. Change a value or the assumption.",
  zopa: "ZOPA, the zone of possible agreement",
  batna: (who: string, worth: string) => `${who}'s BATNA: ${worth}`,
  batnaHint: "What each one is worth alone is their BATNA, the best alternative if there is no agreement.",
  halfGain: "Gain divided equally",
  gain: "gain",
  getsAll: (who: string) => `${who} gets everything`,
  inZopa: "Neither does better alone. This agreement is in the ZOPA.",
  noZopa: (together: string, apart: string) =>
    `There is no ZOPA: together they are worth ${together}, less than the ${apart} of the two alternatives.`,
  everySplit: "Every split among the four",
  solid: "Solid with every split. Use the left and right arrow keys to turn it.",
  turn: "Drag to the sides to turn it.",
  fix: "Fix the amount of",
  cut: "The cut",
  cutAt: (who: string, x: string) => `The cut where ${who} receives ${x}`,
  leaves: (who: string, x: string, rest: string, others: string) =>
    `${who} receives ${x}, which leaves ${rest} for ${others}.`,
  amountOf: (who: string) => `What ${who} receives`,
  reach: "The green strip marks the amounts whose cut passes through the core.",
};

const pt: typeof en = {
  and: "e",
  values: "Quanto vale cada grupo",
  split: "A divisão",
  yours: "Sua divisão",
  core: "Núcleo",
  shapley: "Valor de Shapley",
  equalSurplus: "Excedente igual",
  receives: "recebe",
  worth: "vale",
  dissatisfaction: "insatisfação",
  atMost: (x) => `no máximo ${x}`,
  stable: "Nenhum grupo ganha saindo. Esta divisão está no núcleo.",
  unhappy: (who, one, worth, gets) =>
    one
      ? `${who} prefere sair: vale ${worth} por conta própria, mas aqui recebe ${gets}.`
      : `${who} preferem sair: valem ${worth} por conta própria, mas aqui recebem ${gets}.`,
  zone: (who) => `${who} sairia${who.includes(" e ") ? "m" : ""}`,
  emptyCore: "O núcleo é vazio: em qualquer divisão, algum grupo ganha saindo.",
  noSplit: "Trabalhar em conjunto vale menos que cada um por si, e nenhuma divisão satisfaz todos os jogadores.",
  drag: "Arraste o ponto ou selecione-o e use as setas do teclado.",
  reset: "Restaurar",
  previous: "Voltar",
  next: "Avançar",
  play: "Assistir",
  pause: "Pausar",
  progress: "Andamento",
  steps: "Rodadas",
  tied: "Ainda há várias divisões empatadas, por isso fazemos outra rodada.",
  round: (k) => `Rodada ${k}`,
  between: (low, high) => `${low} a ${high}`,
  limit: (level) => `limite ${level}`,
  gets: (who, one, x) => `${who} recebe${one ? "" : "m"} ${x}`,
  nucleolus: {
    allowed: "Maior insatisfação permitida",
    ranges: "Insatisfação de cada grupo",
    rangesHint: "A barra cobre os valores ainda possíveis. A linha é o limite.",
    start:
      "No início, valem todas as divisões em que cada jogador recebe pelo menos o que vale por conta própria. A insatisfação de um grupo é o que ele vale menos o que recebe. Abaixo de zero, o grupo recebe mais do que vale.",
    lowering: (isFirst) =>
      isFirst
        ? "Baixamos a maior insatisfação permitida, e as divisões que passam do limite são descartadas."
        : "Os grupos já definidos ficam como estão. Baixamos o limite para os outros.",
    stuck: (level, isFirst) =>
      `Abaixo de ${level}, nenhuma divisão atenderia ${isFirst ? "todos os grupos" : "todos os grupos em aberto"}.`,
    only: "Sobrou uma única divisão: o nucleolus.",
    already: "Só uma divisão dá a cada jogador pelo menos o que ele vale por conta própria. Ela é o nucleolus.",
    result: "Nucleolus",
  },
  modiclus: {
    allowed: "Maior diferença permitida",
    ranges: "Diferenças que decidem a rodada",
    rangesHint:
      "Insatisfação do primeiro grupo menos a do segundo. Ninguém é o grupo vazio, com insatisfação zero. A barra cobre os valores ainda possíveis, e a linha é o limite.",
    start:
      "No início, valem todas as divisões em que cada jogador recebe pelo menos o que vale por conta própria. Em cada uma, comparamos os grupos dois a dois pela insatisfação: o que o grupo vale menos o que recebe.",
    lowering: (isFirst) =>
      isFirst
        ? "Baixamos a maior diferença permitida entre dois grupos, e as divisões que passam do limite são descartadas."
        : "As diferenças já definidas ficam como estão. Baixamos o limite para as outras.",
    stuck: (level, isFirst) =>
      `Abaixo de ${level}, toda divisão passaria do limite em alguma comparação${isFirst ? "" : " em aberto"}.`,
    only: "Sobrou uma única divisão: o modiclus.",
    already: "Só uma divisão dá a cada jogador pelo menos o que ele vale por conta própria. Ela é o modiclus.",
    result: "Modiclus",
  },
  nobody: "ninguém",
  against: (who, other) => `${who} contra ${other}`,
  outside: (split) =>
    `Neste jogo, o modiclus dá a algum jogador menos do que ele vale por conta própria, e por isso fica fora do triângulo: ${split}.`,
  kernel: "Kernel",
  firstSplit: "Primeira divisão",
  dragStart: "Arraste o anel para começar de outra divisão, ou selecione-o e use as setas do teclado.",
  imbalance: "Maior desequilíbrio entre duas ameaças",
  threats: "Ameaças",
  threatsHint:
    "A ameaça de um jogador contra outro é a maior insatisfação entre os grupos que têm o primeiro e não têm o segundo.",
  equals: (a, b) => `${a} = ${b}`,
  transfers: "Transferências",
  step: (k) => `Passo ${k}`,
  passes: (from, to, x) => `${from} passa ${x} para ${to}`,
  andSoOn: "E assim por diante",
  smaller: "Transferências cada vez menores",
  kernelStart:
    "Cada jogador ameaça os outros com os grupos que pode formar sem eles. Em cada linha, as ameaças entre dois jogadores são iguais. Cada passo faz a maior transferência necessária, que leva um par à sua linha.",
  threatens: (who, other, larger, smaller) =>
    `${who} ameaça ${other} com ${larger}, e ${other} só pode responder com ${smaller}.`,
  pays: (from, to, x) => `Para equilibrar, ${from} passa ${x} para ${to}.`,
  paysAll: (from, to, x) => `${from} passa ${x} para ${to} e fica só com o que vale por conta própria.`,
  goesOn:
    "Uma transferência desfaz parte da outra, e por isso elas continuam, cada vez menores, em direção a esta divisão.",
  balanced: "As ameaças de todos os pares são iguais: esta divisão está no kernel.",
  settled:
    "Esta divisão está no kernel. Ainda há ameaças maiores que outras, mas quem está sob elas já recebe só o que vale por conta própria.",
  sameEnd: "Com três jogadores, qualquer início leva à mesma divisão.",
  bargaining: "Conjunto de barganha",
  bargainingCore: "Núcleo, que faz parte do conjunto de barganha",
  who: "Quem tem objeção contra quem",
  verdicts: {
    none: "nada a oferecer",
    answered: "respondida",
    alone: "nada a perder",
    justified: "sem resposta",
  },
  toBargaining: "Ir para o conjunto de barganha",
  inBargaining: "Toda objeção tem resposta. Esta divisão está no conjunto de barganha.",
  alsoCore: "Ninguém tem objeção. Esta divisão está no núcleo e, portanto, no conjunto de barganha.",
  unanswered: (who, other) => `${who} tem uma objeção contra ${other}, que não tem como responder.`,
  objectionZone: (who, other) => `${who} contra ${other}`,
  says: (who, words) => `${who}: “${words}”`,
  noObjection: (partner, worth, gets) =>
    `${partner} e eu valemos ${worth}, e já recebemos ${gets}. Não tenho nada melhor a oferecer.`,
  objects: (other, partner, worth, keeps, offer) =>
    `${other}, sem você, ${partner} e eu valemos ${worth}. Fico com ${keeps} e ${partner} com ${offer}, mais do que cada um recebe agora.`,
  answers: (partner, offer, rest, now) =>
    `Pago os mesmos ${offer} a ${partner} e fico com ${rest}. Hoje recebo ${now}.`,
  nothingToLose: (now) => `Recebo ${now}, que é o que valho por conta própria. Não tenho nada a perder.`,
  cannotAnswer: (partner, offer, now, needed, worth) =>
    `Para pagar ${offer} a ${partner} e manter os meus ${now}, eu precisaria de ${needed}, mas ${partner} e eu valemos ${worth}.`,
  orders: "Ordens de chegada",
  order: "ordem",
  average: "média",
  averageSoFar: "Média até aqui",
  oneOrder: "Resultado de uma ordem",
  arrivalStart:
    "Os jogadores chegam um de cada vez. Cada um recebe o que acrescenta ao grupo que já está lá. O valor de Shapley é a média de todas as ordens.",
  arrivesFirst: (who, adds) => `${who} chega primeiro e vale ${adds} por conta própria.`,
  arrives: (who, adds, before, after, now) =>
    `${who} chega e acrescenta ${adds}: ${now} valem ${after}, e antes o valor era ${before}.`,
  orderDone: (k, total) => `Fim da ordem ${k} de ${total}.`,
  arrivalEnd: "Todas as ordens têm o mesmo peso. A média delas é o valor de Shapley.",
  assumption: "O que supomos",
  superadditive: "Juntar-se nunca atrapalha",
  superadditiveHint: "Dois grupos valem, juntos, pelo menos a soma do que valem separados.",
  convex: "Grupos maiores ganham mais",
  convexHint: "Quanto maior o grupo, mais um novo jogador acrescenta a ele.",
  reveal: "Descobrir",
  hide: "Esconder",
  revealed: (who) => `Descobrir quanto valem ${who}`,
  hidden: (who) => `Esconder quanto valem ${who}`,
  always: "Sempre estável",
  possible: "Depende do que falta saber",
  alwaysStable: "Nenhum grupo ganha saindo, quaisquer que sejam os valores que faltam.",
  depends: (conditions) => `Ainda não dá para saber. Esta divisão é estável se ${conditions.join(", e se ")}.`,
  condition: (who, most) => `${who} valerem no máximo ${most}`,
  contradiction: "Estes valores contradizem o que supomos. Mude um valor ou a suposição.",
  zopa: "ZOPA, a zona de acordo possível",
  batna: (who, worth) => `BATNA de ${who}: ${worth}`,
  batnaHint: "O que cada pessoa vale sozinha é a sua BATNA, a melhor alternativa se não houver acordo.",
  halfGain: "Ganho dividido ao meio",
  gain: "ganho",
  getsAll: (who) => `${who} fica com tudo`,
  inZopa: "Ninguém ganharia mais sozinho. Este acordo está na ZOPA.",
  noZopa: (together, apart) =>
    `Não há ZOPA: em conjunto valem ${together}, menos que os ${apart} das duas alternativas somadas.`,
  everySplit: "Todas as divisões entre os quatro",
  solid: "Sólido com todas as divisões. Use as setas para a esquerda e para a direita para girar.",
  turn: "Arraste para os lados para girar.",
  fix: "Fixar a parte de",
  cut: "O corte",
  cutAt: (who, x) => `O corte em que ${who} recebe ${x}`,
  leaves: (who, x, rest, others) => `${who} recebe ${x}, e sobram ${rest} para ${others}.`,
  amountOf: (who) => `Quanto ${who} recebe`,
  reach: "A faixa verde marca os valores cujo corte passa pelo núcleo.",
};

export type Text = typeof en;
export type Lang = "en" | "pt";
export const texts: Record<Lang, Text> = { en, pt };
/** "Ana, Bia and Caio". */
export const joinNames = (text: Text, names: string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${text.and} ${names.at(-1)}`;
