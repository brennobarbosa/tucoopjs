/**
 * Modiclus of games with up to 3 players, keeping what happens in every round.
 *
 * It is found as the nucleolus, but what goes down is the largest difference between the
 * dissatisfactions of two groups. The empty and the grand coalition, whose dissatisfaction is always
 * zero, take part in the comparison.
 */

import type { Game } from "./game.js";
import { received } from "./game.js";
import type { Affine, Steps } from "./rounds.js";
import { indicator, lowerInRounds, scaleOf } from "./rounds.js";
import { imputationVertices } from "./solutions.js";

/** Two coalitions whose dissatisfactions are compared: `more` minus `less`. */
export type Comparison = { readonly more: number; readonly less: number };

/** The modiclus and its rounds, in which each item is a comparison of two coalitions. */
export type ModiclusSteps = Steps<Comparison>;

/** How much more dissatisfied the first coalition is than the second one. */
export const differenceOf = (game: Game, { more, less }: Comparison, split: readonly number[]): number =>
  game.values[more] - received(split, more) - (game.values[less] - received(split, less));

/** Every split has a modiclus, even if some player receives less than they are worth alone. */
export function modiclusSteps(game: Game): ModiclusSteps {
  const n = game.players.length;
  if (n > 3) throw new Error(`modiclusSteps: at most 3 players (got ${n})`);
  const scale = scaleOf(game);
  const values = game.values.map((value) => value / scale);
  const total = values.at(-1)!;

  const triangle = imputationVertices({ players: game.players, values });
  const isWide = triangle.length > 1 && triangle[0].some((amount, i) => Math.abs(amount - triangle[1][i]) > 1e-6);
  // The rounds only need splits in every direction. Without imputations, any others will do.
  const anySplits = game.players.map((_, i) => game.players.map((_, j) => total / n + Number(i === j) - 1 / n));
  return lowerInRounds(comparisons(values, n), {
    total,
    least: null,
    start: isWide ? triangle : anySplits,
    scale,
  });
}

/**
 * The comparisons that matter, with the difference of each one.
 *
 * Players that are in both coalitions cancel out. Several comparisons then depend on the split in the
 * same way, and only the largest of them can decide a round.
 */
function comparisons(values: readonly number[], n: number): Map<Comparison, Affine> {
  const largest = new Map<string, [Comparison, Affine]>();
  for (let more = 0; more < values.length; more++) {
    for (let less = 0; less < values.length; less++) {
      if (more === less) continue;
      const outside = indicator(less, n);
      const row = indicator(more, n).map((inside, i) => inside - outside[i]);
      const constant = values[more] - values[less];
      const known = largest.get(row.join());
      if (!known || constant > known[1].constant)
        largest.set(row.join(), [
          { more, less },
          { row, constant },
        ]);
    }
  }
  return new Map(largest.values());
}
