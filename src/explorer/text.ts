/** Texts of the interface, in English and Portuguese. */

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
  ranges: "Dissatisfaction of each group",
  rangesHint: "Each bar covers the values that are still possible. The line is the limit.",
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
  allowed: "Largest dissatisfaction allowed",
  start:
    "To begin, every split that gives each player at least what they are worth alone. The dissatisfaction of a group is what it is worth minus what it receives. Below zero, the group receives more than it is worth.",
  lowering: (first: boolean): string =>
    first
      ? "We lower the largest dissatisfaction allowed, and splits that break the limit are left out."
      : "The settled groups stay as they are. We lower the limit for the others.",
  stuck: (level: string, first: boolean) =>
    `Below ${level}, no split would suit ${first ? "every group" : "every group still open"}.`,
  tied: "Several splits are still tied, so there is another round.",
  only: "A single split is left: the nucleolus.",
  round: (k: number) => `Round ${k}`,
  between: (low: string, high: string) => `${low} to ${high}`,
  limit: (level: string) => `limit ${level}`,
  gets: (who: string, one: boolean, x: string) => `${who} receive${one ? "s" : ""} ${x}`,
  result: "Nucleolus",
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
  already: "Only one split gives each player at least what they are worth alone. It is the nucleolus.",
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
  ranges: "Insatisfação de cada grupo",
  rangesHint: "A barra cobre os valores ainda possíveis. A linha é o limite.",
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
  allowed: "Maior insatisfação permitida",
  start:
    "No início, valem todas as divisões em que cada jogador recebe pelo menos o que vale por conta própria. A insatisfação de um grupo é o que ele vale menos o que recebe. Abaixo de zero, o grupo recebe mais do que vale.",
  lowering: (first) =>
    first
      ? "Baixamos a maior insatisfação permitida, e as divisões que passam do limite são descartadas."
      : "Os grupos já definidos ficam como estão. Baixamos o limite para os outros.",
  stuck: (level, first) =>
    `Abaixo de ${level}, nenhuma divisão atenderia ${first ? "todos os grupos" : "todos os grupos em aberto"}.`,
  tied: "Ainda há várias divisões empatadas, por isso fazemos outra rodada.",
  only: "Sobrou uma única divisão: o nucleolus.",
  round: (k) => `Rodada ${k}`,
  between: (low, high) => `${low} a ${high}`,
  limit: (level) => `limite ${level}`,
  gets: (who, one, x) => `${who} recebe${one ? "" : "m"} ${x}`,
  result: "Nucleolus",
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
  already: "Só uma divisão dá a cada jogador pelo menos o que ele vale por conta própria. Ela é o nucleolus.",
};

export type Text = typeof en;
export type Lang = "en" | "pt";
export const texts: Record<Lang, Text> = { en, pt };
/** "Ana, Bia and Caio". */
export const joinNames = (text: Text, names: string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${text.and} ${names.at(-1)}`;
