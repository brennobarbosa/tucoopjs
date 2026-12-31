/** Solutions and sets for small games, computed in the browser. */

import type { Game } from "./game.js";
import { coalitions, received } from "./game.js";

const grand = (game: Game) => game.values.length - 1;

/** One order in which the players can arrive, and what each of them adds. */
export type Arrival = {
  /** Players, as positions, from the first to the last to arrive. */
  order: number[];
  /** What each player adds to those who were already there, in the order of `game.players`. */
  added: number[];
};

function permutations(items: number[]): number[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((first) =>
    permutations(items.filter((item) => item !== first)).map((others) => [first, ...others])
  );
}

/** What each player adds in every order of arrival. The number of orders is n!, so use it for few players. */
export function arrivals(game: Game): Arrival[] {
  return permutations(game.players.map((_, i) => i)).map((order) => {
    const added = game.players.map(() => 0);
    let present = 0;
    for (const player of order) {
      const after = present | (1 << player);
      added[player] = game.values[after] - game.values[present];
      present = after;
    }
    return { order, added };
  });
}

/** Average of several splits. */
export const average = (splits: readonly (readonly number[])[]): number[] =>
  splits[0].map((_, i) => splits.reduce((sum, split) => sum + split[i], 0) / splits.length);

/** Average of what each player adds, over all the orders of arrival. */
export const shapley = (game: Game): number[] => average(arrivals(game).map(({ added }) => added));

/** Everyone receives what they are worth alone, plus an equal share of the rest. */
export function equalSurplus(game: Game): number[] {
  const alone = game.players.map((_, i) => game.values[1 << i]);
  const rest = game.values[grand(game)] - alone.reduce((a, b) => a + b, 0);
  return alone.map((v) => v + rest / alone.length);
}

/** Largest number involved, to tell rounding errors from real differences. */
export const tolerance = (game: Game) => 1e-9 * Math.max(1e-9, ...game.values.map(Math.abs));

/** Corners of the set of splits in which everyone gets at least what they are worth alone. */
export function imputationVertices(game: Game): number[][] {
  const alone = game.players.map((_, i) => game.values[1 << i]);
  const rest = game.values[grand(game)] - alone.reduce((a, b) => a + b, 0);
  if (rest < -tolerance(game)) return [];
  return alone.map((_, i) => alone.map((v, j) => (i === j ? v + Math.max(0, rest) : v)));
}

/** Part of a convex polygon in which `inside(x) >= 0`. `inside` must be affine. */
export function clip(polygon: number[][], inside: (x: number[]) => number, tol: number): number[][] {
  const out: number[][] = [];
  polygon.forEach((p, k) => {
    const q = polygon[(k + 1) % polygon.length];
    const [a, b] = [inside(p), inside(q)];
    if (a >= -tol) out.push(p);
    if ((a > tol && b < -tol) || (a < -tol && b > tol)) {
      const t = a / (a - b);
      out.push(p.map((pi, i) => pi + t * (q[i] - pi)));
    }
  });
  return out.filter((p, k) => !out.slice(0, k).some((q) => q.every((qi, i) => Math.abs(qi - p[i]) <= 2 * tol)));
}

/** Core of a game with 3 players, as a polygon. */
export function corePolygon(game: Game): number[][] {
  const tol = tolerance(game);
  let polygon = imputationVertices(game);
  for (const S of [0b011, 0b101, 0b110]) {
    polygon = clip(polygon, (x) => received(x, S) - game.values[S], tol);
  }
  return polygon;
}

export type Complaint = {
  mask: number;
  worth: number;
  receives: number;
  /** Dissatisfaction: what the coalition is worth minus what it receives. */
  excess: number;
};

/** The dissatisfaction of every coalition except the empty and the grand one, the largest first. */
export function complaints(game: Game, x: readonly number[]): Complaint[] {
  return coalitions(game)
    .map((mask) => {
      const [worth, receives] = [game.values[mask], received(x, mask)];
      return { mask, worth, receives, excess: worth - receives };
    })
    .sort((a, b) => b.excess - a.excess || a.mask - b.mask);
}

/** Whether a coalition gains by leaving, beyond rounding errors. */
export const isUnhappy = (game: Game, { excess }: Complaint): boolean => excess > 1e3 * tolerance(game);
