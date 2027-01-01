/**
 * Solutions found in rounds, such as the nucleolus and the modiclus.
 *
 * Each round lowers the largest of several quantities as far as possible. The ones that cannot go
 * any lower are settled, and the next round deals with the others.
 */

import type { Game } from "./game.js";

/** One round. The items are what the solution compares, such as the coalitions in the nucleolus. */
export type Round<Item = number> = {
  /** Largest quantity left by this round. */
  level: number;
  /** Items settled in this round, all with a quantity equal to `level`. */
  settled: Item[];
  /** Corners of the set of splits that are still possible after this round. */
  region: number[][];
  /** Items that were still open when the round started. */
  open: Item[];
  /** Largest quantity of an open item before the round. */
  from: number;
};

/** A solution and how it is found. */
export type Steps<Item = number> = { x: number[]; rounds: Round<Item>[] };

/** A quantity that depends on the split `x`: `constant` minus the sum of `row[i] * x[i]`. */
export type Affine = { row: number[]; constant: number };

/** The quantity of an affine function in a split. */
export const evaluate = ({ row, constant }: Affine, x: readonly number[]): number =>
  row.reduce((rest, factor, i) => rest - factor * x[i], constant);

/** 1 for the members of a coalition and 0 for the others. */
export const indicator = (mask: number, n: number): number[] =>
  Array.from({ length: n }, (_, i) => (mask & (1 << i) ? 1 : 0));

const EPS = 1e-9;

/** Solves a small linear system, or returns null if it does not have a single solution. */
function solve(rows: number[][], rhs: number[]): number[] | null {
  const n = rows.length;
  const m = rows.map((r, i) => [...r, rhs[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    if (Math.abs(m[p][c]) < EPS) return null;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      if (f) for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
    }
  }
  return m.map((r, i) => r[n] / r[i]);
}

function* choose(n: number, k: number, start = 0): Generator<number[]> {
  if (k === 0) yield [];
  else for (let i = start; i <= n - k; i++) for (const rest of choose(n, k - 1, i + 1)) yield [i, ...rest];
}

/** Adds `row` to the independent rows if it is not a combination of them. */
function extend(basis: number[][], row: readonly number[]): boolean {
  const q = [...row];
  for (let pass = 0; pass < 2; pass++) {
    for (const b of basis) {
      const dot = b.reduce((s, bi, i) => s + bi * q[i], 0);
      b.forEach((bi, i) => (q[i] -= dot * bi));
    }
  }
  const norm = Math.hypot(...q);
  if (norm < 1e-7) return false;
  basis.push(q.map((v) => v / norm));
  return true;
}

/** Largest absolute value of a game, to work with numbers of size about 1. */
export const scaleOf = (game: Game): number => Math.max(...game.values.map(Math.abs)) || 1;

/**
 * Lowers the largest quantity round by round, until a single split is left.
 *
 * It tries every combination of limits that can meet in a corner, so it is exact, but only for few
 * items. The tolerances suppose numbers of size about 1, and `scale` converts the result back.
 *
 * @param items What is compared, and the quantity of each one.
 * @param total What the players divide.
 * @param least Least that each player can receive, or null if there is no such limit.
 * @param start Splits that the first round begins from.
 */
export function lowerInRounds<Item>(
  items: ReadonlyMap<Item, Affine>,
  { total, least, start, scale }: { total: number; least: number[] | null; start: number[][]; scale: number }
): Steps<Item> {
  const n = start[0].length;
  let region = start;
  const quantity = (item: Item, x: readonly number[]) => evaluate(items.get(item)!, x);
  const isOpen = (item: Item) => {
    const all = region.map((x) => quantity(item, x));
    return Math.max(...all) - Math.min(...all) > EPS;
  };
  // Equations that hold in the whole region, as [row, right-hand side].
  const everyone = Array<number>(n).fill(1);
  const equations: [number[], number][] = [[everyone, total]];
  const basis: number[][] = [];
  extend(basis, everyone);
  const minimums = (least ?? []).map((amount, i) => ({ row: indicator(1 << i, n), amount, player: i }));

  const rounds: Round<Item>[] = [];
  let open = [...items.keys()].filter(isOpen);
  while (open.length) {
    const from = Math.max(...open.flatMap((item) => region.map((x) => quantity(item, x))));
    // Unknowns: the split and the largest quantity t.
    const limits: [number[], number][] = [
      ...open.map((item): [number[], number] => [[...items.get(item)!.row, 1], items.get(item)!.constant]),
      ...minimums.map(({ row, amount }): [number[], number] => [[...row, 0], amount]),
    ];
    let best = Infinity;
    let corners: number[][] = [];
    for (const pick of choose(limits.length, n + 1 - equations.length)) {
      const rows = [...equations.map(([r]) => [...r, 0]), ...pick.map((k) => limits[k][0])];
      const z = solve(rows, [...equations.map(([, b]) => b), ...pick.map((k) => limits[k][1])]);
      if (!z || z[n] > best + EPS) continue;
      if (limits.some(([r, b]) => r.reduce((s, ri, i) => s + ri * z[i], 0) < b - EPS)) continue;
      if (z[n] < best - EPS) corners = [];
      best = Math.min(best, z[n]);
      const x = z.slice(0, n);
      if (!corners.some((c) => c.every((ci, i) => Math.abs(ci - x[i]) < 10 * EPS))) corners.push(x);
    }
    if (!corners.length) throw new Error("lowerInRounds: numerical problem");
    region = corners;
    // Settled: the items that are at the limit in every split that is left.
    const settled = open.filter((item) => corners.every((x) => Math.abs(quantity(item, x) - best) < 100 * EPS));
    for (const item of settled) {
      const { row, constant } = items.get(item)!;
      if (extend(basis, row)) equations.push([row, constant - best]);
    }
    // A player held at the least they can receive is settled too.
    for (const { row, amount, player } of minimums) {
      const isHeld = corners.every((x) => Math.abs(x[player] - amount) < 10 * EPS);
      if (isHeld && extend(basis, row)) equations.push([row, amount]);
    }
    rounds.push({
      level: best * scale,
      settled,
      region: corners.map((x) => x.map((xi) => xi * scale)),
      open,
      from: from * scale,
    });
    const before = open.length;
    open = open.filter(isOpen);
    if (open.length === before) throw new Error("lowerInRounds: numerical problem");
  }
  const x = region[0].map((_, i) => (region.reduce((s, c) => s + c[i], 0) / region.length) * scale);
  return { x, rounds };
}
