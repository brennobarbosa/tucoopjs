/** Solutions and sets for small games, computed in the browser. */

import type { Game } from "./game.js";
import { members, received } from "./game.js";

const grand = (game: Game) => game.values.length - 1;

export function shapley(game: Game): number[] {
  const n = game.players.length;
  const factorial = [1];
  for (let k = 1; k <= n; k++) factorial.push(factorial[k - 1]! * k);
  return game.players.map((_, i) => {
    let sum = 0;
    for (let S = 0; S <= grand(game); S++) {
      if (S & (1 << i)) continue;
      const size = members(S, n).length;
      const weight = (factorial[size]! * factorial[n - size - 1]!) / factorial[n]!;
      sum += weight * (game.values[S | (1 << i)]! - game.values[S]!);
    }
    return sum;
  });
}

/** Everyone receives what they are worth alone, plus an equal share of the rest. */
export function equalSurplus(game: Game): number[] {
  const alone = game.players.map((_, i) => game.values[1 << i]!);
  const rest = game.values[grand(game)]! - alone.reduce((a, b) => a + b, 0);
  return alone.map((v) => v + rest / alone.length);
}

/** Largest number involved, to tell rounding errors from real differences. */
const tolerance = (game: Game) => 1e-9 * Math.max(1e-9, ...game.values.map(Math.abs));

/** Corners of the set of splits in which everyone gets at least what they are worth alone. */
export function imputationVertices(game: Game): number[][] {
  const alone = game.players.map((_, i) => game.values[1 << i]!);
  const rest = game.values[grand(game)]! - alone.reduce((a, b) => a + b, 0);
  if (rest < -tolerance(game)) return [];
  return alone.map((_, i) => alone.map((v, j) => (i === j ? v + Math.max(0, rest) : v)));
}

/** Part of a convex polygon in which `inside(x) >= 0`. `inside` must be affine. */
export function clip(polygon: number[][], inside: (x: number[]) => number, tol: number): number[][] {
  const out: number[][] = [];
  polygon.forEach((p, k) => {
    const q = polygon[(k + 1) % polygon.length]!;
    const [a, b] = [inside(p), inside(q)];
    if (a >= -tol) out.push(p);
    if ((a > tol && b < -tol) || (a < -tol && b > tol)) {
      const t = a / (a - b);
      out.push(p.map((pi, i) => pi + t * (q[i]! - pi)));
    }
  });
  return out.filter((p, k) => !out.slice(0, k).some((q) => q.every((qi, i) => Math.abs(qi - p[i]!) <= 2 * tol)));
}

/** Core of a game with 3 players, as a polygon. */
export function corePolygon(game: Game): number[][] {
  const tol = tolerance(game);
  let polygon = imputationVertices(game);
  for (const S of [0b011, 0b101, 0b110]) {
    polygon = clip(polygon, (x) => received(x, S) - game.values[S]!, tol);
  }
  return polygon;
}

export type Complaint = { mask: number; worth: number; receives: number; excess: number };

/** Every coalition except the empty and the grand one, the most dissatisfied first. */
export function complaints(game: Game, x: readonly number[]): Complaint[] {
  const out: Complaint[] = [];
  for (let mask = 1; mask < grand(game); mask++) {
    const [worth, receives] = [game.values[mask]!, received(x, mask)];
    out.push({ mask, worth, receives, excess: worth - receives });
  }
  return out.sort((a, b) => b.excess - a.excess || a.mask - b.mask);
}

export const isUnhappy = (game: Game, c: Complaint) => c.excess > 1e3 * tolerance(game);
