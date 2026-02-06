/**
 * Module: present
 *
 * UI-friendly summaries for spec.analysis.
 * - summarizeAnalysis(spec): counts sets, lists solutions, and (for small n) computes max-excess/blockers.
 * - formatAnalysisSummary(summary): formats a summary for logs/<pre>.
 */

import type { AnimationSpec } from "./types.js";
import { characteristicValueFn, formatCoalition, grandMask, playerLabels } from "./viz_math.js";

export type SummarizeOptions = {
  /**
   * Computes excess-based metrics (max-excess / blocking coalition) only up to this n.
   * Default: 4.
   */
  maxPlayersForExcess?: number;
  /** Numeric tolerance for rounding/zeroing. Default: 1e-9. */
  tol?: number;
  /** Decimal digits for textual formatting. Default: 3. */
  digits?: number;
  /**
   * If `true`, includes arrays (vertices/points) in the summary.
   * By default, the summary only includes counts (lighter for UI).
   */
  includeArrays?: boolean;
};

export type SolutionSummary = {
  id: string;
  allocation: number[];
  sum: number;
  maxExcess?: number;
  blockingCoalitionMask?: number;
  blockingCoalitionLabel?: string;
};

export type SetSummary = {
  kind: "vertices" | "points";
  count: number;
  epsilon?: number;
  vertices?: number[][];
  points?: number[][];
};

export type AnalysisSummary = {
  n: number;
  vN: number;
  playerLabels: string[];
  solutions: SolutionSummary[];
  sets: Partial<
    Record<"imputation" | "core" | "core_cover" | "reasonable" | "epsilon_core" | "weber" | "bargaining" | "prekernel_set" | "kernel_set", SetSummary>
  >;
};

function roundSmall(x: number, tol: number): number {
  return Math.abs(x) <= tol ? 0 : x;
}

function maxExcessWithV(n: number, v: (mask: number) => number, x: number[]): { mask: number; excess: number } {
  const N = grandMask(n);
  let bestMask = 0;
  let best = -Infinity;
  for (let S = 1; S < N; S++) {
    let xs = 0;
    for (let i = 0; i < n; i++) if (S & (1 << i)) xs += x[i] ?? 0;
    const e = v(S) - xs;
    if (e > best) {
      best = e;
      bestMask = S;
    }
  }
  return { mask: bestMask, excess: best };
}


/**
 * Produces a UI-friendly summary of `spec.analysis`.
 *
 * - Lists solutions in `analysis.solutions` (with max-excess / blocking coalition for small `n`).
 * - Computes counts (and optionally arrays) for sets in `analysis.sets`.
 *
 * Useful for quickly validating that a spec produced by Python contains what you expect,
 * or for showing a lightweight summary when you do not want to draw.
 */

export function summarizeAnalysis(spec: AnimationSpec, opts: SummarizeOptions = {}): AnalysisSummary {
  const tol = opts.tol ?? 1e-9;
  const includeArrays = opts.includeArrays ?? false;
  const maxPlayersForExcess = opts.maxPlayersForExcess ?? 4;

  const n = spec.game.n_players;
  const labels = playerLabels(spec);
  const v = characteristicValueFn(spec);
  const vN = v(grandMask(n));

  const solutions: SolutionSummary[] = [];
  const solObj = spec.analysis?.solutions ?? {};
  for (const [id, entry] of Object.entries(solObj)) {
    const allocation = Array.isArray(entry?.allocation) ? entry.allocation.slice() : [];
    const sum = allocation.reduce((a, b) => a + (typeof b === "number" ? b : 0), 0);
    const row: SolutionSummary = {
      id,
      allocation: allocation.map((x) => (typeof x === "number" && Number.isFinite(x) ? roundSmall(x, tol) : NaN)),
      sum: roundSmall(sum, tol),
    };
    if (n <= maxPlayersForExcess) {
      const ex = maxExcessWithV(n, v, allocation);
      row.maxExcess = roundSmall(ex.excess, tol);
      row.blockingCoalitionMask = ex.mask;
      row.blockingCoalitionLabel = formatCoalition(ex.mask, labels);
    }
    solutions.push(row);
  }
  solutions.sort((a, b) => a.id.localeCompare(b.id));

  const sets: AnalysisSummary["sets"] = {};
  const setsObj = spec.analysis?.sets;
  if (setsObj) {
    const imputation = (setsObj as any).imputation;
    const core = (setsObj as any).core;
    const core_cover = (setsObj as any).core_cover;
    const reasonable = (setsObj as any).reasonable;
    const epsilon_core = (setsObj as any).epsilon_core;
    const weber = (setsObj as any).weber;
    const bargaining = (setsObj as any).bargaining;
    const prekernel_set = (setsObj as any).prekernel_set;
    const kernel_set = (setsObj as any).kernel_set;

    const asVerts = (obj: any): number[][] | null => (Array.isArray(obj?.vertices) ? obj.vertices : null);
    const asPoints = (obj: any): number[][] | null => (Array.isArray(obj?.points) ? obj.points : null);

    const impVerts = asVerts(imputation);
    if (impVerts) {
      sets.imputation = { kind: "vertices", count: impVerts.length, vertices: includeArrays ? impVerts : undefined };
    }
    const coreVerts = asVerts(core);
    if (coreVerts) {
      sets.core = { kind: "vertices", count: coreVerts.length, vertices: includeArrays ? coreVerts : undefined };
    }
    const ccVerts = asVerts(core_cover);
    if (ccVerts) {
      sets.core_cover = { kind: "vertices", count: ccVerts.length, vertices: includeArrays ? ccVerts : undefined };
    }
    const rsVerts = asVerts(reasonable);
    if (rsVerts) {
      sets.reasonable = { kind: "vertices", count: rsVerts.length, vertices: includeArrays ? rsVerts : undefined };
    }
    const epsVerts = asVerts(epsilon_core);
    const eps = epsilon_core?.epsilon;
    if (epsVerts) {
      sets.epsilon_core = {
        kind: "vertices",
        count: epsVerts.length,
        epsilon: typeof eps === "number" ? eps : undefined,
        vertices: includeArrays ? epsVerts : undefined,
      };
    } else if (typeof eps === "number") {
      sets.epsilon_core = { kind: "vertices", count: 0, epsilon: eps };
    }
    const weberPts = asPoints(weber);
    if (weberPts) {
      sets.weber = { kind: "points", count: weberPts.length, points: includeArrays ? weberPts : undefined };
    }
    const bargPts = asPoints(bargaining);
    if (bargPts) {
      sets.bargaining = { kind: "points", count: bargPts.length, points: includeArrays ? bargPts : undefined };
    }
    const pkPts = asPoints(prekernel_set);
    if (pkPts) {
      sets.prekernel_set = { kind: "points", count: pkPts.length, points: includeArrays ? pkPts : undefined };
    }
    const kPts = asPoints(kernel_set);
    if (kPts) {
      sets.kernel_set = { kind: "points", count: kPts.length, points: includeArrays ? kPts : undefined };
    }
  }

  return { n, vN: roundSmall(vN, tol), playerLabels: labels, solutions, sets };
}

function fmtNum(x: number, digits: number): string {
  if (!Number.isFinite(x)) return "NaN";
  return x.toFixed(digits);
}

/**
 * Formats an `AnalysisSummary` as text (for `<pre>` or logs).
 */

export function formatAnalysisSummary(summary: AnalysisSummary, opts: Pick<SummarizeOptions, "digits"> = {}): string {
  const digits = opts.digits ?? 3;
  const lines: string[] = [];

  lines.push(`n=${summary.n}  v(N)=${fmtNum(summary.vN, digits)}`);
  lines.push(`players=${summary.playerLabels.join(", ")}`);

  if (summary.solutions.length) {
    lines.push("");
    lines.push("solutions:");
    for (const s of summary.solutions) {
      const x = `[${s.allocation.map((v) => fmtNum(v, digits)).join(", ")}]`;
      const ex =
        s.maxExcess !== undefined
          ? `  maxExcess=${fmtNum(s.maxExcess, digits)}  blocker=${s.blockingCoalitionLabel ?? ""}`
          : "";
      lines.push(`- ${s.id}: x=${x}  sum=${fmtNum(s.sum, digits)}${ex}`);
    }
  }

  const orderedSetKeys: Array<keyof AnalysisSummary["sets"]> = [
    "imputation",
    "core",
    "core_cover",
    "reasonable",
    "epsilon_core",
    "weber",
    "bargaining",
    "prekernel_set",
    "kernel_set",
  ];
  const anySets = orderedSetKeys.some((k) => summary.sets[k] !== undefined);
  if (anySets) {
    lines.push("");
    lines.push("sets:");
    for (const k of orderedSetKeys) {
      const s = summary.sets[k];
      if (!s) continue;
      const extra = k === "epsilon_core" && typeof s.epsilon === "number" ? `  epsilon=${fmtNum(s.epsilon, digits)}` : "";
      lines.push(`- ${k}: ${s.kind}=${s.count}${extra}`);
    }
  }

  return lines.join("\n");
}
