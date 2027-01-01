/**
 * Bargaining set of games with 3 players (Davis and Maschler).
 *
 * A player objects to another by offering a better deal to the third one. The objection is justified
 * if the other player cannot match the offer and keep what they receive.
 */

import type { Game } from "./game.js";
import { received } from "./game.js";
import { clip, corePolygon, imputationVertices, tolerance } from "./solutions.js";

/** An objection of `player` against `against`, with the help of `partner`. */
export type Objection = {
  player: number;
  against: number;
  partner: number;
  /** What the two would receive together by leaving, beyond what they receive in the split. */
  gain: number;
  /**
   * - `none`: the two would not gain anything by leaving.
   * - `answered`: whatever the offer, the other player can match it.
   * - `alone`: the other player already receives only what they are worth alone, and has nothing to lose.
   * - `justified`: some offer has no answer.
   */
  verdict: "none" | "answered" | "alone" | "justified";
  /** What the partner is offered, or null if there is nothing to offer. */
  offer: number | null;
};

const excessOfPair = (game: Game, split: readonly number[], a: number, b: number): number => {
  const pair = (1 << a) | (1 << b);
  return game.values[pair] - received(split, pair);
};

/** The roundest number strictly between two others. */
function roundNumberBetween(low: number, high: number): number {
  const middle = (low + high) / 2;
  for (let step = 10 ** Math.ceil(Math.log10(high - low)); step > 0; step /= 10) {
    for (const unit of [step, step / 2]) {
      const candidate = Math.round(middle / unit) * unit;
      if (candidate > low && candidate < high) return Number(candidate.toPrecision(12));
    }
    if (step < 1e-6 * (high - low)) break;
  }
  return middle;
}

/** The strongest objection of a player against another in a split that gives everyone what they are worth alone. */
export function objectionOf(game: Game, split: readonly number[], player: number, against: number): Objection {
  const margin = 1e3 * tolerance(game);
  const partner = 3 - player - against;
  // What the two can gain by leaving, and what the other player could gain with the same partner.
  const gain = excessOfPair(game, split, player, partner);
  const rival = excessOfPair(game, split, against, partner);
  const objection = { player, against, partner, gain };
  if (gain <= margin) return { ...objection, verdict: "none", offer: null };

  const isJustified = gain - rival > margin && split[against] - game.values[1 << against] > margin;
  // The partner must gain, and so must the player. To be justified, the offer must also exceed what the other can pay.
  const lowest = split[partner] + (isJustified ? Math.max(0, rival) : 0);
  const offer = roundNumberBetween(lowest, split[partner] + gain);
  if (isJustified) return { ...objection, verdict: "justified", offer };
  return { ...objection, verdict: gain - rival > margin ? "alone" : "answered", offer };
}

/** The objections of every player against every other. */
export const objections = (game: Game, split: readonly number[]): Objection[] =>
  [0, 1, 2].flatMap((i) => [0, 1, 2].filter((j) => j !== i).map((j) => objectionOf(game, split, i, j)));

/** Whether a split that gives everyone what they are worth alone is in the bargaining set. */
export const isInBargainingSet = (game: Game, split: readonly number[]): boolean =>
  objections(game, split).every(({ verdict }) => verdict !== "justified");

/** Corners of the set of splits in which `player` has a justified objection against `against`. */
export function objectionZone(game: Game, player: number, against: number): number[][] {
  const partner = 3 - player - against;
  const gain = (split: number[]) => excessOfPair(game, split, player, partner);
  const rival = (split: number[]) => excessOfPair(game, split, against, partner);
  const zone = clip(imputationVertices(game), gain, 0);
  return clip(zone, (split) => gain(split) - rival(split), 0);
}

/**
 * The bargaining set, as a list of polygons, segments and points.
 *
 * If no player is at what they are worth alone, a split has no justified objection in two cases: no
 * pair gains by leaving, which is the core, or the three pairs gain the same. On the sides of the
 * triangle there can be more splits, because the player with the least amount has nothing to lose.
 */
export function bargainingSet(game: Game): number[][][] {
  const triangle = imputationVertices(game);
  if (triangle.length === 0) return [];
  const margin = tolerance(game);
  const players = [0, 1, 2];
  /** What the pair without `out` gains by leaving. */
  const gainWithout = (out: number, split: number[]) => {
    const [a, b] = players.filter((i) => i !== out);
    return excessOfPair(game, split, a, b);
  };
  /** Splits of a set in which the pairs without `a` and without `b` gain the same. */
  const balanced = (set: number[][], a: number, b: number) => {
    const gap = (split: number[]) => gainWithout(a, split) - gainWithout(b, split);
    return clip(set, gap, margin).filter((split) => Math.abs(gap(split)) <= 10 * margin);
  };

  const pieces: number[][][] = [];
  const points = [...balanced(balanced(triangle, 0, 1), 1, 2), ...triangle];
  const core = corePolygon(game);
  if (core.length > 0) pieces.push(core);
  for (const low of players) {
    const [a, b] = players.filter((i) => i !== low);
    const side = [triangle[a], triangle[b]];
    points.push(...balanced(side, a, b));
    // In the whole side the other two receive the same together, so it is enough to look at one end.
    const isInCore = gainWithout(low, side[0]) <= margin;
    if (isInCore) continue;
    const gainsNothing = [a, b].reduce((set, out) => clip(set, (x) => -gainWithout(out, x), margin), side);
    if (gainsNothing.length > 0) pieces.push(gainsNothing);
  }

  const isNear = (x: number[], y: number[]) => x.every((xi, i) => Math.abs(xi - y[i]) <= 1e3 * margin);
  const isCovered = (split: number[]) =>
    pieces.some((piece) => piece.some((corner) => isNear(corner, split))) ||
    players.every((out) => gainWithout(out, split) <= 1e3 * margin) ||
    players.some(
      (low) =>
        split[low] - game.values[1 << low] <= 1e3 * margin &&
        players.every((out) => out === low || gainWithout(out, split) <= 1e3 * margin)
    );
  for (const point of points) {
    if (!isCovered(point) && isInBargainingSet(game, point)) pieces.push([point]);
  }
  return pieces;
}
