/**
 * The triangle of a game with 3 players.
 *
 * Each point of the triangle is a split. In a corner, one player receives as much as possible
 * and the others receive what they are worth alone.
 */

import type { Game } from "./game.js";

export type Point = { x: number; y: number };

/** Size of the drawing, in its own units. */
export const WIDTH = 460;
export const HEIGHT = 420;

export const CORNERS: readonly [Point, Point, Point] = [
  { x: 230, y: 44 },
  { x: 40, y: 373 },
  { x: 420, y: 373 },
];

/** Path of the whole triangle. */
export const OUTLINE = `M${CORNERS.map((p) => `${p.x} ${p.y}`).join("L")}Z`;

/** What each player is worth alone, and what is left to divide after that. */
function base(game: Game): { alone: number[]; rest: number } {
  const alone = game.players.map((_, i) => game.values[1 << i]);
  return { alone, rest: game.values.at(-1)! - alone.reduce((a, b) => a + b, 0) };
}

/** Part of the rest that each player receives. The parts add up to 1. */
export function toWeights(game: Game, split: readonly number[]): number[] {
  const { alone, rest } = base(game);
  if (rest <= 1e-12 * Math.abs(game.values.at(-1)!)) return split.map(() => 1 / split.length);
  return split.map((amount, i) => (amount - alone[i]) / rest);
}

/** The split in which each player receives this part of the rest. */
export function fromWeights(game: Game, weights: readonly number[]): number[] {
  const { alone, rest } = base(game);
  return weights.map((weight, i) => alone[i] + Math.max(0, rest) * weight);
}

/** Position of a split in the drawing. */
export function toPoint(game: Game, split: readonly number[]): Point {
  const weights = toWeights(game, split);
  return {
    x: weights.reduce((sum, weight, i) => sum + weight * CORNERS[i].x, 0),
    y: weights.reduce((sum, weight, i) => sum + weight * CORNERS[i].y, 0),
  };
}

/** The split of the triangle that is closest to a position in the drawing. */
export function toSplit(game: Game, { x, y }: Point): number[] {
  const [a, b, c] = CORNERS;
  const area = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
  const first = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / area;
  const second = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / area;
  return fromWeights(game, closestWeights([first, second, 1 - first - second]));
}

/**
 * Closest nonnegative weights that add up to 1.
 *
 * All the positive weights are reduced by the same amount. Because the triangle is equilateral,
 * the result is also the closest point on the screen.
 */
export function closestWeights(weights: readonly number[]): number[] {
  const descending = [...weights].sort((a, b) => b - a);
  let sum = 0;
  let reduction = 0;
  descending.forEach((weight, k) => {
    sum += weight;
    const candidate = (sum - 1) / (k + 1);
    if (weight > candidate) reduction = candidate;
  });
  return weights.map((weight) => Math.max(0, weight - reduction));
}

/** Path of a polygon whose corners are splits. */
export function toPath(game: Game, polygon: readonly number[][]): string {
  const points = polygon.map((split) => toPoint(game, split));
  return `M${points.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join("L")}Z`;
}

/** Whether a position is inside the drawing. */
export const isVisible = ({ x, y }: Point): boolean => x > 0 && x < WIDTH && y > 0 && y < HEIGHT;
