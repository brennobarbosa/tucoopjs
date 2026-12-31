/** Games with 3 players in which the value of some pairs is not known. */

import type { Game, GameInput } from "./game.js";
import { members, parseGame } from "./game.js";
import { tolerance } from "./solutions.js";

/** Like `GameInput`, but `null` stands for a value that is not known: `{ v: { AB: 60, AC: null, ABC: 100 } }`. */
export type IncompleteGameInput = Omit<GameInput, "v"> & { v: Record<string, number | null> };

export type IncompleteGame = {
  readonly players: readonly string[];
  /** Value of every coalition, indexed by bitmask. `null` if it is not known. */
  readonly values: readonly (number | null)[];
};

/**
 * What is assumed about the values that are not known:
 *
 * - `"superadditive"`: two separate groups are worth at least as much together as apart;
 * - `"convex"`: the larger the group, the more a new player adds to it.
 */
export type Assumption = "superadditive" | "convex";

/** The games with the smallest and with the largest value that each coalition can have. */
export type Limits = { lower: Game; upper: Game };

export const PAIRS: readonly number[] = [0b011, 0b101, 0b110];
const ALL = 0b111;

/** Reads a game in which some pairs are `null`. Throws an error that explains the problem if it is not valid. */
export function parseIncompleteGame(input: IncompleteGameInput): IncompleteGame {
  const entries = Object.entries(input?.v ?? {});
  // Each unknown value is read as a number, to find its coalition: 1 where it is unknown, 0 elsewhere.
  const flags = Object.fromEntries(entries.map(([key, value]) => [key, value === null ? 1 : 0]));
  const known = Object.fromEntries(entries.map(([key, value]) => [key, value ?? 0]));
  const game = parseGame({ ...input, v: known });
  const isUnknown = parseGame({ ...input, v: flags }).values;

  if (game.players.length !== 3) {
    throw new Error(`Only games with 3 players can be drawn for now (got ${game.players.length})`);
  }
  const wrong = isUnknown.findIndex((flag, S) => flag === 1 && !PAIRS.includes(S));
  if (wrong >= 0) {
    const names = members(wrong, 3).map((i) => game.players[i]);
    throw new Error(`Invalid game: the value of "${names.join(",")}" must be known. Only pairs can be null`);
  }
  return { players: game.players, values: game.values.map((value, S) => (isUnknown[S] ? null : value)) };
}

/** The same game with another value for one coalition. `null` makes it unknown. */
export const withKnowledge = (game: IncompleteGame, mask: number, value: number | null): IncompleteGame => ({
  players: game.players,
  values: game.values.map((old, S) => (S === mask ? value : old)),
});

/**
 * Smallest and largest value of each pair among all complete games that satisfy the assumption, or `null` if the
 * known values contradict it.
 *
 * With 3 players there is no need for a linear program. A pair is worth at least the sum of its players, and leaves
 * at least the value of the third player. In a convex game, two pairs that share player `i` also satisfy
 * `v(ij) + v(ik) <= v(ijk) + v(i)`.
 */
export function limits(game: IncompleteGame, assumption: Assumption): Limits | null {
  const known = (S: number) => game.values[S]!; // single players and the whole group are always known
  const margin = tolerance({ players: game.players, values: game.values.map((value) => value ?? 0) });
  const lower = game.values.map((value) => value ?? 0);
  const upper = [...lower];

  for (const pair of PAIRS) {
    const [i, j] = members(pair, 3).map((player) => 1 << player);
    const smallest = known(i) + known(j);
    let largest = known(ALL) - known(ALL & ~pair);
    if (assumption === "convex") {
      for (const shared of [i, j]) {
        const other = game.values[ALL & ~(pair & ~shared)];
        if (other !== null) largest = Math.min(largest, known(ALL) + known(shared) - other);
      }
    }
    const value = game.values[pair];
    if (smallest > largest + margin) return null;
    if (value !== null && (value < smallest - margin || value > largest + margin)) return null;
    lower[pair] = value ?? smallest;
    upper[pair] = value ?? largest;
  }
  return { lower: { players: game.players, values: lower }, upper: { players: game.players, values: upper } };
}
