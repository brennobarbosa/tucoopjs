/**
 * Module: viz_math
 *
 * Math helpers around the TU game contract:
 * - characteristicValueFn(spec): v(S) lookup by coalition bitmask
 * - imputationParams(spec): lower bounds and remainder for the imputation simplex
 * - maxExcess(spec, x): returns the coalition with maximum excess v(S)-x(S) (a blocker certificate when >0)
 */

import type { AnimationSpec } from "./types.js";

export type CoalitionValueFn = (mask: number) => number;

/**
 * Returns the grand-coalition mask `N` (all players): `(1<<n)-1`.
 */

export function grandMask(n: number): number {
  return 2 ** n - 1;
}

/**
 * Builds a lookup function `v(mask)` from `spec.game.characteristic_function`.
 *
 * Missing coalitions default to `0.0`.
 */

export function characteristicValueFn(spec: AnimationSpec): CoalitionValueFn {
  const map = new Map<number, number>();
  for (const e of spec.game.characteristic_function) map.set(e.coalition_mask, e.value);
  return (mask: number): number => map.get(mask) ?? 0.0;
}

/**
 * Returns player labels.
 *
 * If `spec.game.player_labels` is missing/invalid, falls back to `P1..Pn`.
 */

export function playerLabels(spec: AnimationSpec): string[] {
  const n = spec.game.n_players;
  const labels = spec.game.player_labels;
  if (Array.isArray(labels) && labels.length === n) return labels.slice();
  return Array.from({ length: n }, (_, i) => `P${i + 1}`);
}

/**
 * Formats a coalition bitmask as `{P1, P3, ...}` using `labels`.
 */

export function formatCoalition(mask: number, labels: string[]): string {
  const parts: string[] = [];
  for (let i = 0; i < labels.length; i++) if (mask & (1 << i)) parts.push(labels[i]!);
  return `{${parts.join(", ")}}`;
}

export type ImputationParams = {
  l: number[];
  r: number;
  feasible: boolean;
  vN: number;
};

/**
 * Computes parameters of the imputation simplex.
 *
 * - `l[i] = v({i})` (individual lower bounds)
 * - `r = v(N) - sum(l)` (remainder to distribute inside the simplex)
 * - `feasible` indicates whether the imputation set is non-empty (`r >= 0` within tolerance).
 */

export function imputationParams(spec: AnimationSpec): ImputationParams {
  const n = spec.game.n_players;
  const v = characteristicValueFn(spec);
  const N = grandMask(n);
  const vN = v(N);
  const l = Array.from({ length: n }, (_, i) => v(1 << i));
  const r = vN - l.reduce((a, b) => a + b, 0);
  return { l, r, feasible: r >= -1e-12, vN };
}

/**
 * Converts an allocation `x` into barycentric coordinates in the imputation simplex.
 *
 * In general: `b_i = (x_i - l_i) / r`, where `l` and `r` come from `imputationParams`.
 * For degenerate cases (`r≈0`) the simplex collapses to a point, represented by its centroid.
 */

export function toBarycentricImputation(x: number[], p: ImputationParams): number[] {
  const n = p.l.length;
  const y = Array.from({ length: n }, (_, i) => (x[i] ?? 0) - p.l[i]!);
  if (Math.abs(p.r) <= 1e-12) {
    // Degenerate: singleton imputation set at l.
    return Array.from({ length: n }, () => 1 / n);
  }
  return y.map((yi) => yi / p.r);
}

/**
 * Converts barycentric coordinates in the imputation simplex back into an allocation `x`.
 *
 * If the imputation set is infeasible, returns `NaN`s.
 */

export function baryToAllocation(bary: number[], p: ImputationParams): number[] {
  const n = p.l.length;
  if (!p.feasible) return Array.from({ length: n }, () => NaN);
  if (Math.abs(p.r) <= 1e-12) return p.l.slice();
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) out[i] = p.l[i]! + p.r * (bary[i] ?? 0);
  return out;
}

export type ExcessInfo = {
  mask: number;
  excess: number;
  xS: number;
  vS: number;
};

/**
 * Finds the non-empty proper coalition with maximum excess: `e(S, x) = v(S) - x(S)`.
 *
 * When `excess > 0`, that coalition is an intuitive “blocking certificate” for `x`.
 */

export function maxExcess(spec: AnimationSpec, x: number[]): ExcessInfo {
  const n = spec.game.n_players;
  const v = characteristicValueFn(spec);
  const N = grandMask(n);
  let bestMask = 0;
  let best = -Infinity;
  let bestXS = 0;
  let bestVS = 0;
  for (let S = 1; S < N; S++) {
    let xs = 0;
    for (let i = 0; i < n; i++) if (S & (1 << i)) xs += x[i] ?? 0;
    const vs = v(S);
    const e = vs - xs;
    if (e > best) {
      best = e;
      bestMask = S;
      bestXS = xs;
      bestVS = vs;
    }
  }
  return { mask: bestMask, excess: best, xS: bestXS, vS: bestVS };
}

/**
 * Computes excess for a fixed coalition: `e(S, x) = v(S) - x(S)`.
 *
 * Useful for stabilizing hover overlays near boundaries between coalitions.
 */
export function excessForCoalition(spec: AnimationSpec, x: number[], mask: number): ExcessInfo {
  const n = spec.game.n_players;
  const v = characteristicValueFn(spec);
  let xS = 0;
  for (let i = 0; i < n; i++) if (mask & (1 << i)) xS += x[i] ?? 0;
  const vS = v(mask);
  return { mask, excess: vS - xS, xS, vS };
}
