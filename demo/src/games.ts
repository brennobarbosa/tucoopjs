/** Games of the demo page. */

import type { GameInput, IncompleteGameInput } from "../../src/explorer/index.js";

export const PLAYERS = ["Ana", "Bia", "Caio"];

/** Debts of the story of the Talmud. */
const DEBTS = [100, 200, 300];
/** Seats needed to approve a law in the story about power. */
const MAJORITY = 51;

/** A game with 3 players, from a function that gives the value of a group. The function receives positions. */
function gameFrom(players: readonly string[], valueOf: (group: number[]) => number): GameInput {
  const groups = [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]];
  const entries = groups.map((group) => [group.map((i) => players[i]).join(","), valueOf(group)]);
  return { players: [...players], v: Object.fromEntries(entries) };
}

const sum = (amounts: number[]): number => amounts.reduce((a, b) => a + b, 0);

/** Two people who can open a company. Their values alone are the alternatives to the agreement. */
export const partnership: GameInput = { players: ["Ana", "Bia"], v: { Ana: 40, Bia: 20, "Ana,Bia": 100 } };

/** Three partners. */
export const company: GameInput = {
  players: PLAYERS,
  v: { "Ana,Bia": 60, "Ana,Caio": 40, "Bia,Caio": 20, "Ana,Bia,Caio": 100 },
};

/** The same partners, but only one of the pairs has worked together. */
export const companyWithUnknowns: IncompleteGameInput = {
  players: PLAYERS,
  v: { ...company.v, "Ana,Caio": null, "Bia,Caio": null },
};

/** Parliaments with three parties. A group is worth 1 if it has the majority, and 0 if not. */
export const votes = [
  [50, 49, 1],
  [45, 35, 20],
  [60, 30, 10],
].map((seats) => ({
  name: seats.join(" · "),
  seats,
  game: gameFrom(["A", "B", "C"], (group) => Number(sum(group.map((i) => seats[i])) >= MAJORITY)),
}));

/** Estates of the Talmud. Each group is worth what is left after the others are paid in full. */
export const estates = [200, 100, 300].map((estate) => ({
  name: String(estate),
  game: gameFrom(PLAYERS, (group) => Math.max(0, estate - sum(DEBTS.filter((_, i) => !group.includes(i))))),
}));

/**
 * How much the estimate of a price changes, in thousands, when a model knows only some features of a house.
 *
 * @param features Names of the size, the location and the age, in the language of the page.
 */
export function houseGame(features: readonly string[]): GameInput {
  const change: Record<string, number> = { 0: 40, 1: 30, 2: 0, "0,1": 90, "0,2": 50, "1,2": 40, "0,1,2": 100 };
  return gameFrom(features, (group) => change[group.join(",")]);
}

/** Games to start from. */
export const exampleGames = {
  water: { "Ana,Bia": 60, "Ana,Caio": 60, "Bia,Caio": 60, "Ana,Bia,Caio": 120 },
  gas: { "Ana,Bia": 70, "Ana,Caio": 50, "Bia,Caio": 30, "Ana,Bia,Caio": 100 },
  gloves: { "Ana,Bia": 1, "Ana,Caio": 1, "Ana,Bia,Caio": 1 },
  majority: { "Ana,Bia": 1, "Ana,Caio": 1, "Bia,Caio": 1, "Ana,Bia,Caio": 1 },
  talmud: estates[0].game.v,
} satisfies Record<string, GameInput["v"]>;

export type Example = keyof typeof exampleGames;
