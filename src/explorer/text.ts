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
  atMost: (x: string) => `at most ${x}`,
  stable: "No group gains by leaving. This split is in the core.",
  unhappy: (who: string, one: boolean, worth: string, gets: string) =>
    `${who} would rather leave: ${one ? "alone they are" : "together they are"} worth ${worth}, but here they receive ${gets}.`,
  zone: (who: string) => `${who} would leave`,
  emptyCore: "The core is empty: whatever the split, some group gains by leaving.",
  noSplit: "Working together is worth less than staying apart, so no split satisfies every player.",
  drag: "Drag the point, or focus it and use the arrow keys.",
  reset: "Reset",
  outside: "outside the triangle",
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
  atMost: (x) => `no máximo ${x}`,
  stable: "Nenhum grupo ganha saindo. Esta divisão está no núcleo.",
  unhappy: (who, one, worth, gets) =>
    one ? `${who} prefere sair: vale ${worth} por conta própria, mas aqui recebe ${gets}.` : `${who} preferem sair: valem ${worth} por conta própria, mas aqui recebem ${gets}.`,
  zone: (who) => `${who} sairia${who.includes(" e ") ? "m" : ""}`,
  emptyCore: "O núcleo é vazio: em qualquer divisão, algum grupo ganha saindo.",
  noSplit: "Trabalhar em conjunto vale menos que cada um por si, e nenhuma divisão satisfaz todos os jogadores.",
  drag: "Arraste o ponto ou selecione-o e use as setas do teclado.",
  reset: "Restaurar",
  outside: "fora do triângulo",
};

export type Text = typeof en;
export type Lang = "en" | "pt";
export const texts: Record<Lang, Text> = { en, pt };
export const joinNames = (t: Text, names: string[]) => list(names, t.and);
