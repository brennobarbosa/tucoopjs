/** Games of the demo page. */

export const PLAYERS = ["Ana", "Bia", "Caio"];

/** Debts of the story of the Talmud. */
const DEBTS = [100, 200, 300];
/** Seats needed to approve a law in the story about power. */
const MAJORITY = 51;

/** A game with 3 players, from a function that gives the value of a group. The function receives positions. */
function gameFrom(players, valueOf) {
  const groups = [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]];
  const entries = groups.map((group) => [group.map((i) => players[i]).join(","), valueOf(group)]);
  return { players, v: Object.fromEntries(entries) };
}

const sum = (amounts) => amounts.reduce((a, b) => a + b, 0);

/** Each group is worth what is left of the estate after the others are paid in full. */
const estateGame = (estate) =>
  gameFrom(PLAYERS, (group) => Math.max(0, estate - sum(DEBTS.filter((_, i) => !group.includes(i)))));

/** A group is worth 1 if it has the majority, and 0 if not. */
const votingGame = (seats) => gameFrom(["A", "B", "C"], (group) => Number(sum(group.map((i) => seats[i])) >= MAJORITY));

/** Versions of a story that the person can choose. The first one is shown at the start. */
export const variants = {
  power: [
    [50, 49, 1],
    [45, 35, 20],
    [60, 30, 10],
  ].map((seats) => ({ name: seats.join(" · "), seats, game: votingGame(seats) })),
  nucleolus: [200, 100, 300].map((estate) => ({ name: String(estate), game: estateGame(estate) })),
};

const company = { players: PLAYERS, v: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 } };

/**
 * How much the estimate of a price changes, in thousands, when a model knows only some features of a house.
 *
 * @param features Names of the size, the location and the age, in the language of the page.
 */
const modelGame = (features) => {
  const change = { 0: 40, 1: 30, 2: 0, "0,1": 90, "0,2": 50, "1,2": 40, "0,1,2": 100 };
  return gameFrom(features, (group) => change[group.join(",")]);
};

/** First game of each story. `null` is a value that is not known. */
export const storyGames = {
  negotiation: { players: ["Ana", "Bia"], v: { Ana: 40, Bia: 20, "Ana,Bia": 100 } },
  explore: company,
  shapley: company,
  power: variants.power[0].game,
  model: { en: modelGame(["Size", "Location", "Age"]), pt: modelGame(["Área", "Bairro", "Idade"]) },
  nucleolus: variants.nucleolus[0].game,
  unknown: { players: PLAYERS, v: { ...company.v, "Ana,Caio": null, "Bia,Caio": null } },
};

/** Games to start from. */
export const exampleGames = {
  water: { "Ana,Bia": 60, "Ana,Caio": 60, "Bia,Caio": 60, "Ana,Bia,Caio": 120 },
  gas: { "Ana,Bia": 70, "Ana,Caio": 50, "Bia,Caio": 30, "Ana,Bia,Caio": 100 },
  gloves: { "Ana,Bia": 1, "Ana,Caio": 1, "Ana,Bia,Caio": 1 },
  majority: { "Ana,Bia": 1, "Ana,Caio": 1, "Bia,Caio": 1, "Ana,Bia,Caio": 1 },
  talmud: estateGame(200).v,
};
