/** Interface texts. */

const list = (names: string[], and: string) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}`;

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
  start: "To begin, every split that gives each player at least what they are worth alone. The dissatisfaction of a group is what it is worth minus what it receives. Below zero, the group receives more than it is worth.",
  lowering: (first: boolean): string =>
    first ? "We lower the largest dissatisfaction allowed, and splits that break the limit are left out." : "The settled groups stay as they are. We lower the limit for the others.",
  stuck: (level: string, first: boolean) => `Below ${level}, no split would suit ${first ? "every group" : "every group still open"}.`,
  tied: "Several splits are still tied, so there is another round.",
  only: "A single split is left: the nucleolus.",
  round: (k: number) => `Round ${k}`,
  between: (low: string, high: string) => `${low} to ${high}`,
  limit: (level: string) => `limit ${level}`,
  gets: (who: string, one: boolean, x: string) => `${who} receive${one ? "s" : ""} ${x}`,
  result: "Nucleolus",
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
    one ? `${who} prefere sair: vale ${worth} por conta própria, mas aqui recebe ${gets}.` : `${who} preferem sair: valem ${worth} por conta própria, mas aqui recebem ${gets}.`,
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
  start: "No início, valem todas as divisões em que cada jogador recebe pelo menos o que vale por conta própria. A insatisfação de um grupo é o que ele vale menos o que recebe. Abaixo de zero, o grupo recebe mais do que vale.",
  lowering: (first) =>
    first ? "Baixamos a maior insatisfação permitida, e as divisões que passam do limite são descartadas." : "Os grupos já definidos ficam como estão. Baixamos o limite para os outros.",
  stuck: (level, first) => `Abaixo de ${level}, nenhuma divisão atenderia ${first ? "todos os grupos" : "todos os grupos em aberto"}.`,
  tied: "Ainda há várias divisões empatadas, por isso fazemos outra rodada.",
  only: "Sobrou uma única divisão: o nucleolus.",
  round: (k) => `Rodada ${k}`,
  between: (low, high) => `${low} a ${high}`,
  limit: (level) => `limite ${level}`,
  gets: (who, one, x) => `${who} recebe${one ? "" : "m"} ${x}`,
  result: "Nucleolus",
  already: "Só uma divisão dá a cada jogador pelo menos o que ele vale por conta própria. Ela é o nucleolus.",
};

export type Text = typeof en;
export type Lang = "en" | "pt";
export const texts: Record<Lang, Text> = { en, pt };
export const joinNames = (t: Text, names: string[]) => list(names, t.and);
