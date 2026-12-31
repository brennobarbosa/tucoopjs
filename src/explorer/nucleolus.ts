/**
 * Nucleolus of small games, keeping what happens in every round.
 *
 * The dissatisfaction (excess) of a coalition is what it is worth minus what it receives.
 * Each round lowers the largest dissatisfaction as far as possible. The coalitions that
 * cannot go any lower are settled, and the next round deals with the others.
 */

import type { Game } from "./game.js";
import { members, received } from "./game.js";
import { imputationVertices } from "./solutions.js";

export type Round = {
  /** Largest dissatisfaction left by this round. */
  level: number;
  /** Coalitions settled in this round, all with dissatisfaction equal to `level`. */
  settled: number[];
  /** Corners of the set of splits that are still possible after this round. */
  region: number[][];
  /** Coalitions that were still open when the round started. */
  open: number[];
  /** Largest dissatisfaction of an open coalition before the round. */
  from: number;
};

export type NucleolusSteps = { x: number[]; rounds: Round[] };

const EPS = 1e-9;

/** Solves a small linear system, or returns null if it does not have a single solution. */
function solve(rows: number[][], rhs: number[]): number[] | null {
  const n = rows.length;
  const m = rows.map((r, i) => [...r, rhs[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[p]![c]!)) p = r;
    if (Math.abs(m[p]![c]!) < EPS) return null;
    [m[c], m[p]] = [m[p]!, m[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r]![c]! / m[c]![c]!;
      if (f) for (let k = c; k <= n; k++) m[r]![k]! -= f * m[c]![k]!;
    }
  }
  return m.map((r, i) => r[n]! / r[i]!);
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
      const dot = b.reduce((s, bi, i) => s + bi * q[i]!, 0);
      b.forEach((bi, i) => (q[i]! -= dot * bi));
    }
  }
  const norm = Math.hypot(...q);
  if (norm < 1e-7) return false;
  basis.push(q.map((v) => v / norm));
  return true;
}

/** Returns null if no split gives every player what they are worth alone. */
export function nucleolusSteps(game: Game): NucleolusSteps | null {
  const n = game.players.length;
  if (n > 4) throw new Error(`nucleolusSteps: at most 4 players (got ${n})`);
  const scale = Math.max(...game.values.map(Math.abs)) || 1;
  // Work with values of size about 1, so that the tolerances do not depend on the unit.
  const v = game.values.map((value) => value / scale);
  const small: Game = { players: game.players, values: v };
  const grand = v.length - 1;
  let region = imputationVertices(small);
  if (!region.length) return null;

  const row = (mask: number) => Array.from({ length: n }, (_, i) => (mask & (1 << i) ? 1 : 0));
  const excess = (mask: number, x: readonly number[]) => v[mask]! - received(x, mask);
  const isOpen = (mask: number) => {
    const all = region.map((x) => excess(mask, x));
    return Math.max(...all) - Math.min(...all) > EPS;
  };
  // Equations that hold in the whole region, as [row, right-hand side].
  const equations: [number[], number][] = [[row(grand), v[grand]!]];
  const basis: number[][] = [];
  extend(basis, row(grand));

  const rounds: Round[] = [];
  let open = Array.from({ length: grand - 1 }, (_, k) => k + 1).filter(isOpen);
  while (open.length) {
    const from = Math.max(...open.flatMap((S) => region.map((x) => excess(S, x))));
    // Unknowns: the split and the largest dissatisfaction t.
    const limits: [number[], number][] = [
      ...open.map((S): [number[], number] => [[...row(S), 1], v[S]!]),
      ...game.players.map((_, i): [number[], number] => [[...row(1 << i), 0], v[1 << i]!]),
    ];
    let best = Infinity;
    let corners: number[][] = [];
    for (const pick of choose(limits.length, n + 1 - equations.length)) {
      const rows = [...equations.map(([r]) => [...r, 0]), ...pick.map((k) => limits[k]![0])];
      const z = solve(rows, [...equations.map(([, b]) => b), ...pick.map((k) => limits[k]![1])]);
      if (!z || z[n]! > best + EPS) continue;
      if (limits.some(([r, b]) => r.reduce((s, ri, i) => s + ri * z[i]!, 0) < b - EPS)) continue;
      if (z[n]! < best - EPS) corners = [];
      best = Math.min(best, z[n]!);
      const x = z.slice(0, n);
      if (!corners.some((c) => c.every((ci, i) => Math.abs(ci - x[i]!) < 10 * EPS))) corners.push(x);
    }
    if (!corners.length) throw new Error("nucleolusSteps: numerical problem");
    region = corners;
    // Settled: the coalitions that are at the limit in every split that is left.
    const settled = open.filter((S) => corners.every((x) => Math.abs(excess(S, x) - best) < 100 * EPS));
    for (const S of settled) if (extend(basis, row(S))) equations.push([row(S), v[S]! - best]);
    // A player held at what they are worth alone is settled too.
    for (let i = 0; i < n; i++) {
      const fixed = corners.every((x) => Math.abs(x[i]! - v[1 << i]!) < 10 * EPS);
      if (fixed && extend(basis, row(1 << i))) equations.push([row(1 << i), v[1 << i]!]);
    }
    rounds.push({ level: best * scale, settled, region: corners.map((x) => x.map((xi) => xi * scale)), open, from: from * scale });
    const before = open.length;
    open = open.filter(isOpen);
    if (open.length === before) throw new Error("nucleolusSteps: numerical problem");
  }
  const x = region[0]!.map((_, i) => (region.reduce((s, c) => s + c[i]!, 0) / region.length) * scale);
  return { x, rounds };
}

export const settledReceives = (game: Game, round: Round, mask: number) => game.values[mask]! - round.level;
export const sizeThenOrder = (n: number) => (a: number, b: number) => members(a, n).length - members(b, n).length || a - b;
