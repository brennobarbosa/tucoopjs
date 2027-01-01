/**
 * Nucleolus of small games, keeping what happens in every round.
 *
 * The dissatisfaction (excess) of a coalition is what it is worth minus what it receives.
 * Each round lowers the largest dissatisfaction as far as possible.
 */

import type { Game } from "./game.js";
import { coalitions } from "./game.js";
import type { Steps } from "./rounds.js";
import { indicator, lowerInRounds, scaleOf } from "./rounds.js";
import { imputationVertices } from "./solutions.js";

/** The nucleolus and its rounds, in which each item is a coalition. */
export type NucleolusSteps = Steps;

/** Returns null if no split gives every player what they are worth alone. */
export function nucleolusSteps(game: Game): NucleolusSteps | null {
  const n = game.players.length;
  if (n > 4) throw new Error(`nucleolusSteps: at most 4 players (got ${n})`);
  const scale = scaleOf(game);
  const values = game.values.map((value) => value / scale);
  const start = imputationVertices({ players: game.players, values });
  if (!start.length) return null;
  const items = new Map(coalitions(game).map((S) => [S, { row: indicator(S, n), constant: values[S] }]));
  const least = game.players.map((_, i) => values[1 << i]);
  return lowerInRounds(items, { total: values.at(-1)!, least, start, scale });
}
