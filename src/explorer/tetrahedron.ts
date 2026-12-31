/**
 * The tetrahedron of a game with 4 players, and its cuts.
 *
 * Each point of the tetrahedron is a split. When the amount of one player is fixed, what is left
 * is a triangle: the splits of a game with the other 3 players.
 */

import type { Game } from "./game.js";
import { coalitions, received } from "./game.js";
import type { Point } from "./simplex.js";
import { HEIGHT, WIDTH, toWeights } from "./simplex.js";
import { clip, imputationVertices, tolerance } from "./solutions.js";

// ---- position in space ----

/** x goes to the right, y goes up and z comes towards the person. */
export type Vector = readonly [x: number, y: number, z: number];

/** Where each player's corner is, at distance 1 from the center. Turning the solid changes only this. */
export type Pose = readonly Vector[];

/** The solid is seen slightly from above. */
const TILT = 0.5;
const TOWARDS_VIEWER: Vector = [0, Math.sin(TILT), Math.cos(TILT)];
const CENTER: Point = { x: WIDTH / 2, y: HEIGHT / 2 + 2 };
/** Distance from the center to a corner, in the units of the drawing. */
const RADIUS = 184;

/**
 * Directions of the corners of the base, in the order of the corners of the triangle: the first one is at the
 * back, the second at the left and the third at the right. Seen from above, the base looks like the triangle.
 */
const BASE_ANGLES = [-Math.PI / 2, (5 * Math.PI) / 6, Math.PI / 6];

const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The solid at rest: the fixed player at the top, and the base in the same position as the triangle of the cut. */
export function uprightPose({ top, others }: Cut): Pose {
  const pose: Vector[] = [];
  const radius = Math.sqrt(8) / 3;
  pose[top] = [0, 1, 0];
  others.forEach((player, i) => {
    pose[player] = [radius * Math.cos(BASE_ANGLES[i]), -1 / 3, radius * Math.sin(BASE_ANGLES[i])];
  });
  return pose;
}

/** Turns the solid around the vertical axis. A positive angle brings the front to the left. */
export const spin = (pose: Pose, angle: number): Pose => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return pose.map(([x, y, z]): Vector => [x * cos - z * sin, y, x * sin + z * cos]);
};

/**
 * The movement from one pose to another, as a function of the progress from 0 to 1.
 *
 * It is a single rotation of the whole solid, by the shortest way. The poses cannot be mirror images.
 */
export function turnTo(from: Pose, to: Pose): (progress: number) => Pose {
  // The corners c of a regular tetrahedron satisfy sum(c c') = 4/3 I, so this matrix takes `from` to `to`.
  const axes = [0, 1, 2];
  const matrix = axes.map((row) =>
    axes.map((column) => 0.75 * to.reduce((sum, corner, i) => sum + corner[row] * from[i][column], 0))
  );
  const cos = (matrix[0][0] + matrix[1][1] + matrix[2][2] - 1) / 2;
  const angle = Math.acos(Math.max(-1, Math.min(1, cos)));
  if (angle < 1e-6) return () => to;

  let axis: number[] = [matrix[2][1] - matrix[1][2], matrix[0][2] - matrix[2][0], matrix[1][0] - matrix[0][1]];
  if (Math.PI - angle < 1e-6) {
    // In half a turn the difference above is zero, but every column of M + I is parallel to the axis.
    const columns = axes.map((column) => axes.map((row) => matrix[row][column] + Number(row === column)));
    axis = columns.reduce((a, b) => (Math.hypot(...b) > Math.hypot(...a) ? b : a));
  }
  const length = Math.hypot(...axis);
  const [x, y, z] = axis.map((part) => part / length);

  return (progress) => {
    if (progress === 1) return to; // without rounding errors
    const [c, s] = [Math.cos(progress * angle), Math.sin(progress * angle)];
    return from.map((corner): Vector => {
      const along = (1 - c) * dot([x, y, z], corner);
      const [a, b, d] = corner;
      return [
        c * a + s * (y * d - z * b) + along * x,
        c * b + s * (z * a - x * d) + along * y,
        c * d + s * (x * b - y * a) + along * z,
      ];
    });
  };
}

/** Position of a split in the drawing of the solid. */
export function project(game: Game, pose: Pose, split: readonly number[]): Point {
  const weights = toWeights(game, split);
  const [x, y, z] = [0, 1, 2].map((axis) => pose.reduce((sum, corner, i) => sum + weights[i] * corner[axis], 0));
  return {
    x: CENTER.x + RADIUS * x,
    y: CENTER.y - RADIUS * (y * Math.cos(TILT) - z * Math.sin(TILT)),
  };
}

/** Place for the name of a corner: a little further from the center. */
export function besideCorner({ x, y }: Point, distance: number): Point {
  const [dx, dy] = [x - CENTER.x, y - CENTER.y];
  const length = Math.hypot(dx, dy) || 1;
  return { x: x + (distance * dx) / length, y: y + (distance * dy) / length };
}

/**
 * How much the face in which a coalition receives the least faces the person: 1 is straight at
 * them, and below 0 it is behind the solid.
 */
export function facing(pose: Pose, mask: number): number {
  // A coalition receives more in the direction of the corners of its members, so the face looks the other way.
  const inwards = [0, 1, 2].map((axis) =>
    pose.reduce((sum, corner, i) => (mask & (1 << i) ? sum + corner[axis] : sum), 0)
  ) as unknown as Vector;
  return -dot(inwards, TOWARDS_VIEWER) / Math.hypot(...inwards);
}

// ---- core and cuts ----

/** A face of the core: the splits in which a coalition receives exactly what it is worth. */
export type Face = { mask: number; polygon: number[][] };

const surplus = (game: Game, mask: number) => (split: readonly number[]) => received(split, mask) - game.values[mask];

/** The part of a tetrahedron where an affine function is zero, with the corners in order. */
function section(corners: number[][], f: (split: number[]) => number, margin: number): number[][] {
  const height = corners.map(f);
  const on = corners.filter((_, i) => Math.abs(height[i]) <= margin);
  const above = corners.map((_, i) => i).filter((i) => height[i] > margin);
  const below = corners.map((_, i) => i).filter((i) => height[i] < -margin);
  const crossings = above.flatMap((i) =>
    below.map((j) => {
      const t = height[i] / (height[i] - height[j]);
      return corners[i].map((amount, k) => amount + t * (corners[j][k] - amount));
    })
  );
  // With 2 corners on each side, neighbors must share a corner: 00, 01, 11, 10.
  if (crossings.length === 4) crossings.push(...crossings.splice(2).reverse());
  return [...on, ...crossings];
}

/** The part of a polygon that is in the core. */
function clipToCore(game: Game, polygon: number[][], except?: number): number[][] {
  const margin = tolerance(game);
  return coalitions(game)
    .filter((mask) => mask !== except)
    .reduce((left, mask) => clip(left, surplus(game, mask), margin), polygon);
}

/**
 * The faces of the core of a game with 4 players.
 *
 * If the core is only a segment or a point, it is the single "face", with 2 corners or 1.
 */
export function coreFaces(game: Game): Face[] {
  const corners = imputationVertices(game);
  if (corners.length === 0) return [];
  const faces = coalitions(game).map((mask) => ({
    mask,
    polygon: clipToCore(game, section(corners, surplus(game, mask), tolerance(game)), mask),
  }));
  const flat = faces.filter(({ polygon }) => polygon.length > 2);
  if (flat.length > 0) return flat;
  const [largest] = faces.sort((a, b) => b.polygon.length - a.polygon.length);
  return largest.polygon.length > 0 ? [largest] : [];
}

/** The player whose amount is fixed, and the others in the order of the corners of the triangle. */
export type Cut = { top: number; others: readonly number[] };

/**
 * The order of the others for each player at the top.
 *
 * With these orders, the base of the solid can match the triangle in the four cuts just by turning. If only one name
 * changed from one cut to another, the base would have to be a mirror image, and no turn does that.
 */
const OTHERS = [
  [2, 1, 3],
  [0, 2, 3],
  [0, 3, 1],
  [0, 1, 2],
] as const;

/** The cut that fixes the amount of a player. */
export const cutOf = (top: number): Cut => ({ top, others: OTHERS[top] });

/** The game of the other 3 players, who share what the fixed amount leaves. */
export function remainingGame(game: Game, { top, others }: Cut, amount: number): Game {
  const values = Array.from({ length: 8 }, (_, mask) =>
    others.reduce((whole, player, i) => (mask & (1 << i) ? whole | (1 << player) : whole), 0)
  ).map((mask) => game.values[mask]);
  values[7] = game.values.at(-1)! - amount;
  return { players: others.map((player) => game.players[player]), values };
}

/** The split of the 4 players, from the fixed amount and the split of the other 3. */
export function withFixed({ top, others }: Cut, amount: number, split: readonly number[]): number[] {
  const all = [0, 0, 0, 0];
  all[top] = amount;
  others.forEach((player, i) => (all[player] = split[i]));
  return all;
}

/** The splits in which a player receives a fixed amount: a triangle, and the part of it that is in the core. */
export function cutAt(game: Game, cut: Cut, amount: number): { triangle: number[][]; core: number[][] } {
  const triangle = imputationVertices(remainingGame(game, cut, amount)).map((split) => withFixed(cut, amount, split));
  return { triangle, core: clipToCore(game, triangle) };
}
