/**
 * Module: compute
 *
 * Client-side (dependency-free) computations for small TU games used by the renderer.
 *
 * Main entry point:
 * - deriveAnalysis(spec, opts): fills spec.analysis.solutions and spec.analysis.sets when feasible (default n<=4).
 *
 * Includes:
 * - Shapley/Banzhaf values (O(n 2^n) scans over coalitions)
 * - imputation set vertices (simplex-shape)
 * - core/epsilon-core vertices (constraint activation; small n only)
 * - Weber marginal vectors (n! permutations; only for very small n)
 */

import type { AnimationSpec } from "./types.js";
import { characteristicValueFn, grandMask } from "./viz_math.js";

export type DeriveAnalysisOptions = {
  /**
   * Only runs local (client-side) computations when `n_players <= maxPlayers`.
   * Default: 4 (the main renderer target).
   */
  maxPlayers?: number;
  /**
   * If `true`, fills `analysis.solutions` for simple solutions (e.g. Shapley/Banzhaf).
   * Default: true.
   */
  computeSolutions?: boolean;
  /**
   * If `true`, fills `analysis.sets` for simple sets (imputation/core/weber) when feasible.
   * Default: true.
   */
  computeSets?: boolean;
  /**
   * If `true`, overwrites fields already present in `analysis`.
   * Default: false (only fills missing fields).
   */
  overwrite?: boolean;
  /** Numeric tolerance. Default: 1e-9. */
  tol?: number;
};

function popcount(x: number): number {
  // 32-bit popcount (typical use: n<=4, but works up to 32).
  x >>>= 0;
  let c = 0;
  while (x) {
    x &= x - 1;
    c++;
  }
  return c;
}

function factorial(n: number): number {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

function solveLinearSystem(A: number[][], b: number[], tol: number): number[] | null {
  const n = b.length;
  const M: number[][] = Array.from({ length: n }, (_, i) => [...A[i]!, b[i]!]);

  for (let col = 0; col < n; col++) {
    // Pivot
    let pivotRow = col;
    let pivotAbs = Math.abs(M[col]![col]!);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r]![col]!);
      if (v > pivotAbs) {
        pivotAbs = v;
        pivotRow = r;
      }
    }
    if (pivotAbs <= tol) return null;
    if (pivotRow !== col) {
      const tmp = M[col]!;
      M[col] = M[pivotRow]!;
      M[pivotRow] = tmp;
    }

    // Eliminate
    const pivot = M[col]![col]!;
    for (let r = col + 1; r < n; r++) {
      const f = M[r]![col]! / pivot;
      if (Math.abs(f) <= tol) continue;
      for (let c = col; c <= n; c++) {
        M[r]![c]! -= f * M[col]![c]!;
      }
    }
  }

  // Back-substitution
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i]![n]!;
    for (let j = i + 1; j < n; j++) s -= M[i]![j]! * x[j]!;
    const d = M[i]![i]!;
    if (Math.abs(d) <= tol) return null;
    x[i] = s / d;
  }
  return x;
}

function uniqueAllocations(xs: number[][], tol: number): number[][] {
  const out: number[][] = [];
  const key = (x: number[]) => x.map((v) => Math.round(v / tol)).join(",");
  const seen = new Set<string>();
  for (const x of xs) {
    const k = key(x);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(x);
  }
  return out;
}

/**
 * Returns the imputation lower bounds `l_i = v({i})`.
 *
 * These are the individual rationality constraints used by the imputation set:
 * `sum_i x_i = v(N)` and `x_i >= l_i`.
 */

export function imputationLowerBounds(spec: AnimationSpec): number[] {
  const v = characteristicValueFn(spec);
  const n = spec.game.n_players;
  const lb: number[] = [];
  for (let i = 0; i < n; i++) lb.push(v(1 << i));
  return lb;
}

/**
 * Returns `v(N)` for the grand coalition `N` (all players).
 */

export function grandValue(spec: AnimationSpec): number {
  const v = characteristicValueFn(spec);
  const n = spec.game.n_players;
  return v(grandMask(n));
}

/**
 * Enumerates the vertices of the imputation set `I(v)`.
 *
 * For `n>=2`, `I(v)` is a shifted simplex; vertices are obtained by putting all the remainder
 * (after applying lower bounds) into one player at a time.
 *
 * Returns `[]` if the set is infeasible (when `sum_i v({i}) > v(N)` within tolerance).
 */

export function imputationVertices(spec: AnimationSpec, tol = 1e-9): number[][] {
  const n = spec.game.n_players;
  const vN = grandValue(spec);
  const lb = imputationLowerBounds(spec);
  const sumLb = lb.reduce((a, b) => a + b, 0);
  if (sumLb > vN + tol) return [];

  const verts: number[][] = [];
  for (let i = 0; i < n; i++) {
    const x = lb.slice();
    const remainder = vN - (sumLb - lb[i]!);
    if (remainder < lb[i]! - tol) continue;
    x[i] = remainder;
    verts.push(x);
  }
  return uniqueAllocations(verts, tol);
}

/**
 * Computes the Shapley value by direct enumeration of coalitions.
 *
 * Complexity: `O(n * 2^n)`.
 * Intended for small `n` (typical renderer use: `n<=4`).
 */

export function shapleyValue(spec: AnimationSpec): number[] {
  const v = characteristicValueFn(spec);
  const n = spec.game.n_players;
  const phi = new Array<number>(n).fill(0);
  const factN = factorial(n);
  const fact: number[] = [];
  for (let k = 0; k <= n; k++) fact.push(factorial(k));

  const grand = grandMask(n);
  for (let i = 0; i < n; i++) {
    const bit = 1 << i;
    for (let S = 0; S <= grand; S++) {
      if (S & bit) continue;
      const k = popcount(S);
      const w = (fact[k]! * fact[n - k - 1]!) / factN;
      phi[i]! += w * (v(S | bit) - v(S));
    }
  }
  return phi;
}

/**
 * Computes the (unnormalized) Banzhaf value by direct enumeration of coalitions.
 *
 * Complexity: `O(n * 2^n)`.
 * Intended for small `n` (typical renderer use: `n<=4`).
 */

export function banzhafValue(spec: AnimationSpec): number[] {
  const v = characteristicValueFn(spec);
  const n = spec.game.n_players;
  const out = new Array<number>(n).fill(0);
  const grand = grandMask(n);
  const denom = 2 ** (n - 1);
  for (let i = 0; i < n; i++) {
    const bit = 1 << i;
    let s = 0;
    for (let S = 0; S <= grand; S++) {
      if (S & bit) continue;
      s += v(S | bit) - v(S);
    }
    out[i] = s / denom;
  }
  return out;
}

/**
 * Computes the efficiency-normalized Banzhaf value.
 *
 * Scales the (non-efficient) Banzhaf value so that sum_i x_i = v(N).
 * If the raw sum is zero, falls back to an equal split of v(N).
 */
export function normalizedBanzhafValue(spec: AnimationSpec): number[] {
  const b = banzhafValue(spec);
  const vN = grandValue(spec);
  const sum = b.reduce((a, x) => a + x, 0);
  // Same convention as the Python package: nothing to normalize, so all zeros.
  if (sum === 0) return b.map(() => 0);
  const scale = vN / sum;
  return b.map((x) => x * scale);
}

/**
 * Generates Weber marginal vectors (one per permutation).
 *
 * The Weber set is the convex hull of these vectors.
 * Complexity: `O(n! * n)` (only for very small `n`).
 */

export function weberMarginalVectors(spec: AnimationSpec): number[][] {
  const v = characteristicValueFn(spec);
  const n = spec.game.n_players;
  const players = Array.from({ length: n }, (_, i) => i);

  const perms: number[][] = [];
  const gen = (a: number[], i: number) => {
    if (i === a.length) {
      perms.push(a.slice());
      return;
    }
    for (let j = i; j < a.length; j++) {
      [a[i], a[j]] = [a[j]!, a[i]!];
      gen(a, i + 1);
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
  };
  gen(players, 0);

  const out: number[][] = [];
  for (const pi of perms) {
    let S = 0;
    const mv = new Array<number>(n).fill(0);
    for (const i of pi) {
      const bit = 1 << i;
      const before = v(S);
      S |= bit;
      mv[i] = v(S) - before;
    }
    out.push(mv);
  }
  return out;
}

/**
 * Enumerates vertices of the (ε-)core via constraint activation (brute force).
 *
 * Notes:
 * - Intended only for small `n` (default target `n<=4`).
 * - Core constraints: `x(S) >= v(S)` for all non-empty proper coalitions + efficiency.
 * - ε-core constraints: `x(S) >= v(S) - ε`.
 */

export function coreVertices(spec: AnimationSpec, epsilon = 0, tol = 1e-9): number[][] {
  const n = spec.game.n_players;
  const vN = grandValue(spec);
  const v = characteristicValueFn(spec);
  const grand = grandMask(n);

  // Coalitions excluding empty and grand.
  const coalitions: number[] = [];
  for (let S = 1; S < grand; S++) coalitions.push(S);

  const need = Math.max(0, n - 1);
  const combos: number[][] = [];
  const choose = (start: number, k: number, acc: number[]) => {
    if (k === 0) {
      combos.push(acc.slice());
      return;
    }
    for (let i = start; i <= coalitions.length - k; i++) {
      acc.push(coalitions[i]!);
      choose(i + 1, k - 1, acc);
      acc.pop();
    }
  };
  choose(0, need, []);

  const verts: number[][] = [];
  for (const active of combos) {
    const A: number[][] = [];
    const b: number[] = [];

    A.push(new Array(n).fill(1));
    b.push(vN);

    for (const S of active) {
      const row = new Array(n).fill(0);
      for (let i = 0; i < n; i++) if (S & (1 << i)) row[i] = 1;
      A.push(row);
      b.push(v(S) - epsilon);
    }

    if (A.length !== n) continue;
    const x = solveLinearSystem(A, b, tol);
    if (!x) continue;

    // Feasibility check.
    let ok = true;
    for (let S = 1; S < grand; S++) {
      let xs = 0;
      for (let i = 0; i < n; i++) if (S & (1 << i)) xs += x[i]!;
      if (xs + tol < v(S) - epsilon) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    // Efficiency is already enforced by the linear system; still clamp tiny noise.
    verts.push(x.map((z) => (Math.abs(z) <= tol ? 0 : z)));
  }

  return uniqueAllocations(verts, tol);
}

/**
 * Populates `spec.analysis` with derived fields useful for UI/drawing.
 *
 * For `n <= opts.maxPlayers` (default: 4), computes (when enabled):
 * - `analysis.solutions`: Shapley, Banzhaf, normalized Banzhaf
 * - `analysis.sets`: imputation vertices, core, ε-core vertices, Weber points
 *
 * If `opts.overwrite` is `false`, only fills missing fields.
 * Returns a new `AnimationSpec` object (shallow copy) with updated `analysis`.
 */

export function deriveAnalysis(spec: AnimationSpec, opts: DeriveAnalysisOptions = {}): AnimationSpec {
  const maxPlayers = opts.maxPlayers ?? 4;
  const computeSolutions = opts.computeSolutions ?? true;
  const computeSets = opts.computeSets ?? true;
  const overwrite = opts.overwrite ?? false;
  const tol = opts.tol ?? 1e-9;

  const n = spec.game.n_players;
  if (n > maxPlayers) return spec;

  const analysisIn = spec.analysis ?? {};
  const analysis: NonNullable<AnimationSpec["analysis"]> = { ...analysisIn };

  if (computeSolutions) {
    const existing = analysis.solutions ?? {};
    const solutions: NonNullable<NonNullable<AnimationSpec["analysis"]>["solutions"]> = { ...existing };
    if (overwrite || solutions.shapley === undefined) {
      solutions.shapley = { allocation: shapleyValue(spec) };
    }
    if (overwrite || solutions.banzhaf === undefined) {
      solutions.banzhaf = { allocation: banzhafValue(spec) };
    }
    if (overwrite || solutions.normalized_banzhaf === undefined) {
      solutions.normalized_banzhaf = { allocation: normalizedBanzhafValue(spec) };
    }
    analysis.solutions = solutions;
  }

  if (computeSets) {
    const existing = (analysis.sets ?? {}) as NonNullable<NonNullable<AnimationSpec["analysis"]>["sets"]>;
    const sets: NonNullable<NonNullable<AnimationSpec["analysis"]>["sets"]> = { ...existing };

    if (overwrite || sets.imputation?.vertices === undefined) {
      const verts = imputationVertices(spec, tol);
      if (verts.length > 0 || overwrite) sets.imputation = { ...(sets.imputation ?? {}), vertices: verts };
    }

    // Pure core (ε=0). If the spec includes `analysis.sets.epsilon_core.epsilon`, we also try that.
    if (overwrite || sets.core?.vertices === undefined) {
      const verts = coreVertices(spec, 0, tol);
      if (verts.length > 0 || overwrite) sets.core = { ...(sets.core ?? {}), vertices: verts };
    }

    const eps = (sets.epsilon_core as any)?.epsilon;
    if (typeof eps === "number" && Number.isFinite(eps)) {
      if (overwrite || (sets.epsilon_core as any)?.vertices === undefined) {
        const verts = coreVertices(spec, eps, tol);
        if (verts.length > 0 || overwrite) {
          sets.epsilon_core = { ...(sets.epsilon_core ?? {}), epsilon: eps, vertices: verts };
        }
      }
    }

    if (overwrite || sets.weber?.points === undefined) {
      const pts = weberMarginalVectors(spec);
      if (pts.length > 0) sets.weber = { ...(sets.weber ?? {}), points: pts };
    }

    analysis.sets = sets;
  }

  return { ...spec, analysis };
}

