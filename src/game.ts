/**
 * Games written by hand: `{ v: { A: 1, AB: 3, ABC: 6 } }`.
 *
 * Coalitions are bitmasks internally: player `i` is bit `i`.
 */

import type { GameFile } from "./game-file.js";
import { isGameFile, readGameFile } from "./game-file.js";

/** A game written by hand. */
export type GameInput = {
  /** Player names, in order. If omitted, they are taken from the keys of `v`. */
  players?: string[];
  /**
   * Value of each coalition. With one-letter names, write the letters together ("AB").
   * With longer names, separate them with commas ("Ana,Bia"). Coalitions left out are worth 0.
   */
  v: Record<string, number>;
};

/** What the drawings accept: a game written by hand, or a JSON file of tucoopy after `JSON.parse`. */
export type GameSource = GameInput | GameFile;

export type Game = {
  readonly players: readonly string[];
  /** Value of every coalition, indexed by bitmask. The last one is the grand coalition. */
  readonly values: readonly number[];
};

/** Reads a game. Throws an error that explains the problem if it is not valid. */
export function parseGame(input: GameSource): Game {
  if (typeof input === "object" && input !== null && isGameFile(input)) return readGameFile(input);
  if (typeof input !== "object" || input === null || typeof input.v !== "object" || input.v === null) {
    throw new Error("Invalid game: expected an object like { v: { A: 1, AB: 3 } }");
  }
  const keys = Object.keys(input.v);
  const letters = input.players ? input.players.every((p) => p.length === 1) : !keys.some((k) => k.includes(","));
  const split = (key: string) =>
    (key.includes(",") || !letters ? key.split(",") : [...key]).map((s) => s.trim()).filter((s) => s !== "");

  const players = input.players ? [...input.players] : [...new Set(keys.flatMap(split))].sort();
  if (players.length < 1 || players.length > 12) {
    throw new Error(
      `Invalid game: expected 1 to 12 players, got ${players.length}. For names with more than one letter, separate them with commas ("Ana,Bia")`
    );
  }
  if (new Set(players).size !== players.length) throw new Error("Invalid game: repeated player name");

  const values = new Array<number>(2 ** players.length).fill(0);
  const given = new Map<number, string>();
  for (const key of keys) {
    let mask = 0;
    for (const name of split(key)) {
      const i = players.indexOf(name);
      if (i < 0) throw new Error(`Invalid game: unknown player "${name}" in "${key}"`);
      if (mask & (1 << i)) throw new Error(`Invalid game: player "${name}" appears twice in "${key}"`);
      mask |= 1 << i;
    }
    const value = input.v[key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`Invalid game: the value of "${key}" must be a finite number`);
    }
    if (mask === 0 && value !== 0) throw new Error("Invalid game: the empty coalition must be worth 0");
    if (given.has(mask)) throw new Error(`Invalid game: "${given.get(mask)}" and "${key}" are the same coalition`);
    given.set(mask, key);
    values[mask] = value;
  }
  return { players, values };
}

/** Players of a coalition, as positions. */
export const members = (mask: number, n: number): number[] =>
  Array.from({ length: n }, (_, i) => i).filter((i) => mask & (1 << i));

/** Every coalition except the empty and the grand one. */
export const coalitions = (game: Game): number[] =>
  Array.from({ length: Math.max(0, game.values.length - 2) }, (_, k) => k + 1);

/** Order for `sort`: small coalitions first, and then the order of the players. */
export const bySize =
  (game: Game) =>
  (a: number, b: number): number =>
    members(a, game.players.length).length - members(b, game.players.length).length || a - b;

/** What the members of a coalition receive together. */
export const received = (x: readonly number[], mask: number): number =>
  x.reduce((sum, xi, i) => (mask & (1 << i) ? sum + xi : sum), 0);

/** The same game with another value for one coalition. */
export const withValue = (game: Game, mask: number, value: number): Game => ({
  players: game.players,
  values: game.values.map((old, S) => (S === mask ? value : old)),
});

/** A game between two others: `progress` 0 is the first, and 1 is the second. */
export const interpolate = (from: Game, to: Game, progress: number): Game => ({
  players: to.players,
  values: to.values.map((value, S) => from.values[S] + progress * (value - from.values[S])),
});
