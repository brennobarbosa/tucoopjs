/** Games of the demo page. */

import type { GameInput, IncompleteGameInput } from "../../src/explorer/index.js";

const PLAYERS = ["Ana", "Bia", "Caio"];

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

/** The same partners, with one more. */
export const largerCompany: GameInput = {
  players: [...PLAYERS, "Davi"],
  v: {
    ...company.v,
    "Ana,Davi": 30,
    "Bia,Davi": 20,
    "Caio,Davi": 10,
    "Ana,Bia,Davi": 90,
    "Ana,Caio,Davi": 70,
    "Bia,Caio,Davi": 50,
    "Ana,Bia,Caio,Davi": 140,
  },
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

/** Values of the games to start from, by the positions of the players. Groups left out are worth 0. */
const examples = {
  water: { "0,1": 60, "0,2": 60, "1,2": 60, "0,1,2": 120 },
  gas: { "0,1": 70, "0,2": 50, "1,2": 30, "0,1,2": 100 },
  gloves: { "0,1": 1, "0,2": 1, "0,1,2": 1 },
  majority: { "0,1": 1, "0,2": 1, "1,2": 1, "0,1,2": 1 },
  talmud: { "1,2": 100, "0,1,2": 200 },
} satisfies Record<string, Record<string, number>>;

export type Example = keyof typeof examples;
export const exampleIds = Object.keys(examples) as Example[];

/** One of the games to start from, with the names of its players in the language of the page. */
export function exampleGame(example: Example, players: readonly string[]): GameInput {
  const values: Record<string, number> = examples[example];
  return gameFrom(players, (group) => values[group.join(",")] ?? 0);
}
