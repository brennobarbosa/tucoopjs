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
const TILT = 0.36;
const TOWARDS_VIEWER: Vector = [0, Math.sin(TILT), Math.cos(TILT)];
const CENTER: Point = { x: WIDTH / 2, y: HEIGHT / 2 + 2 };
/** Distance from the center to a corner, in the units of the drawing. */
const RADIUS = 184;

/** Angle of a corner of the base in which no edge hides behind another. The other two are a third of a turn away. */
const BASE_ANGLE = Math.PI / 2 + 0.28;
const THIRD = (2 * Math.PI) / 3;

const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The solid at rest, with one player at the top. */
export function uprightPose(top: number): Pose {
  let next = 0;
  return [0, 1, 2, 3].map((player): Vector => {
    if (player === top) return [0, 1, 0];
    const angle = BASE_ANGLE + THIRD * next++;
    const radius = Math.sqrt(8) / 3;
    return [radius * Math.cos(angle), -1 / 3, radius * Math.sin(angle)];
  });
}

/** Turns the solid around the vertical axis. A positive angle brings the front to the left. */
export const spin = (pose: Pose, angle: number): Pose => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return pose.map(([x, y, z]): Vector => [x * cos - z * sin, y, x * sin + z * cos]);
};

/**
 * The movement that brings a player to the top, as a function of the progress from 0 to 1.
 *
 * It is a rotation of the whole solid, by the shortest way, around a horizontal axis. Meanwhile the
 * solid spins a little, to end at an angle in which every edge can be seen.
 */
export function turnTo(pose: Pose, top: number): (progress: number) => Pose {
  const [x, y, z] = pose[top];
  const length = Math.hypot(x, z);
  if (length < 1e-9) return () => pose; // already there
  const angle = Math.acos(Math.max(-1, Math.min(1, y)));
  // Horizontal direction of the corner. It goes up along the vertical plane that contains it.
  const [dx, dz] = [x / length, z / length];
  const raise = (progress: number): Pose => {
    const [cos, sin] = [Math.cos(progress * angle), Math.sin(progress * angle)];
    return pose.map((corner): Vector => {
      const along = corner[0] * dx + corner[2] * dz;
      const change = along * cos - corner[1] * sin - along;
      return [corner[0] + change * dx, along * sin + corner[1] * cos, corner[2] + change * dz];
    });
  };
  const inBase = raise(1).find((_, player) => player !== top)!;
  const away = BASE_ANGLE - Math.atan2(inBase[2], inBase[0]);
  const adjustment = away - THIRD * Math.round(away / THIRD);
  return (progress) => spin(raise(progress), progress * adjustment);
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

/** Another player at the top. The one who leaves takes their place, so the other two stay where they were. */
export const cutBy = ({ top, others }: Cut, next: number): Cut => ({
  top: next,
  others: others.map((player) => (player === next ? top : player)),
});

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
