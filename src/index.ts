/**
 * Module: index
 *
 * Public entry point for tucoopjs.
 * Re-exports the player, drawing helpers, analysis helpers, and TypeScript contract types.
 * Also provides parseAnimationSpec(raw) for fast runtime validation with readable errors.
 */

import type { AnimationSpec } from "./types.js";
import { SCHEMA_VERSION } from "./types.js";

export { SCHEMA_VERSION } from "./types.js";
export type { AnimationSpec } from "./types.js";
export type { CharacteristicEntry, GameSpec, SeriesSpec, FrameSpec } from "./types.js";
export { AnimationPlayer } from "./player.js";
export type { PlayerOptions } from "./player.js";
export { drawTwoPlayerTU } from "./viz2p.js";
export type { Viz2POptions } from "./viz2p.js";
export { drawThreePlayerSimplex } from "./viz3p.js";
export type { Viz3POptions } from "./viz3p.js";
export { convexHull } from "./geom2d.js";
export type { Point2 } from "./geom2d.js";
export { CanvasVizPlayer } from "./viz_player.js";
export type { CanvasVizOptions, HoverInfo } from "./viz_player.js";
export type { DrawOptions } from "./viz_draw.js";
export type { DeriveAnalysisOptions } from "./compute.js";
export {
  deriveAnalysis,
  shapleyValue,
  banzhafValue,
  normalizedBanzhafValue,
  imputationLowerBounds,
  imputationVertices,
  coreVertices,
  weberMarginalVectors,
} from "./compute.js";

export type { AnalysisSummary, SetSummary, SolutionSummary, SummarizeOptions } from "./present.js";
export { formatAnalysisSummary, summarizeAnalysis } from "./present.js";

/** A spec can be read if it has the same major version and a minor version that is not newer. */
function checkSchemaVersion(version: unknown): void {
  if (typeof version !== "string" || !/^\d+\.\d+(\.\d+)?$/.test(version)) {
    throw new Error(`Invalid spec: schema_version must look like "${SCHEMA_VERSION}"`);
  }
  const [major, minor] = version.split(".").map(Number) as [number, number];
  const [ownMajor, ownMinor] = SCHEMA_VERSION.split(".").map(Number) as [number, number];
  if (major !== ownMajor || minor > ownMinor) {
    throw new Error(
      `Invalid spec: schema_version ${version} is not supported (this version reads up to ${ownMajor}.${ownMinor})`
    );
  }
}

/**
 * Converts a raw JSON value (e.g. from `await fetch(...).then(r => r.json())`) into an `AnimationSpec`.
 *
 * Performs lightweight runtime validation with readable error messages.
 * Note: this is intentionally dependency-free and does not fully replace JSON Schema validation.
 */

export function parseAnimationSpec(raw: unknown): AnimationSpec {
  // Dependency-free runtime validation (fast + good error messages).
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Invalid spec: expected object");
  }
  // Shallow copy: a missing `series` is filled in below without touching the caller's object.
  const spec = { ...raw } as AnimationSpec;
  checkSchemaVersion(spec.schema_version);
  if (!spec.game || typeof spec.game !== "object") {
    throw new Error("Invalid spec: game");
  }
  const n = spec.game.n_players;
  if (!Number.isInteger(n) || n < 1) {
    throw new Error("Invalid spec: game.n_players must be an integer >= 1");
  }
  if (n > 30) {
    // Coalition masks are handled with 32-bit bitwise operators.
    throw new Error("Invalid spec: game.n_players must be <= 30");
  }
  const N = 2 ** n - 1;
  if (
    spec.game.player_labels != null &&
    (!Array.isArray(spec.game.player_labels) || spec.game.player_labels.length !== n)
  ) {
    throw new Error("Invalid spec: game.player_labels length must match n_players");
  }
  if (!Array.isArray(spec.game.characteristic_function)) {
    throw new Error("Invalid spec: game.characteristic_function must be an array");
  }
  const seen = new Set<number>();
  for (const e of spec.game.characteristic_function) {
    if (typeof e !== "object" || e === null) {
      throw new Error("Invalid spec: characteristic_function entry must be an object");
    }
    const em = e as { coalition_mask?: unknown; value?: unknown };
    if (!Number.isInteger(em.coalition_mask) || (em.coalition_mask as number) < 0) {
      throw new Error("Invalid spec: characteristic_function.coalition_mask must be int >= 0");
    }
    if ((em.coalition_mask as number) > N) {
      throw new Error(
        `Invalid spec: characteristic_function.coalition_mask=${em.coalition_mask} has players outside n_players=${n}`
      );
    }
    if (typeof em.value !== "number" || !Number.isFinite(em.value)) {
      throw new Error("Invalid spec: characteristic_function.value must be a finite number");
    }
    if (e.coalition_mask === 0 && e.value !== 0) {
      throw new Error("Invalid spec: the empty coalition (coalition_mask=0) must have value 0");
    }
    if (seen.has(e.coalition_mask)) {
      throw new Error(`Invalid spec: characteristic_function has coalition_mask=${e.coalition_mask} more than once`);
    }
    seen.add(e.coalition_mask);
  }

  // `series` is part of the canonical renderer contract, but for convenience we accept
  // "game-only" inputs and synthesize a single-frame series at the imputation center.
  if (!Array.isArray(spec.series) || spec.series.length === 0) {
    const v = new Map<number, number>();
    for (const e of spec.game.characteristic_function) v.set(e.coalition_mask, e.value);
    const vN = v.get(N) ?? 0.0;
    const l = Array.from({ length: n }, (_, i) => v.get(1 << i) ?? 0.0);
    const sumL = l.reduce((a, b) => a + b, 0);
    const r = vN - sumL;
    const alloc = r >= -1e-12 ? l.map((li) => li + r / n) : Array.from({ length: n }, () => vN / n);
    spec.series = [{ id: "static", frames: [{ t: 0.0, allocation: alloc }] }];
  }

  for (const s of spec.series) {
    if (typeof s !== "object" || s === null) throw new Error("Invalid spec: series entry");
    if (typeof s.id !== "string" || s.id.length === 0) {
      throw new Error("Invalid spec: series.id must be a non-empty string");
    }
    if (!Array.isArray(s.frames)) {
      throw new Error(`Invalid spec: series=${s.id} frames must be an array`);
    }
    let prevT = -Infinity;
    for (const f of s.frames) {
      if (typeof f !== "object" || f === null) {
        throw new Error(`Invalid spec: series=${s.id} frame must be an object`);
      }
      const ff = f as { t?: unknown; allocation?: unknown };
      if (typeof ff.t !== "number" || !Number.isFinite(ff.t)) {
        throw new Error(`Invalid spec: series=${s.id} frame.t must be a finite number`);
      }
      if (ff.t < prevT) {
        throw new Error(`Invalid spec: series=${s.id} frames must be sorted by ascending t`);
      }
      prevT = ff.t;
      if (!Array.isArray(ff.allocation) || ff.allocation.length !== n) {
        throw new Error(
          `Invalid spec: series=${s.id} frame(t=${ff.t}) allocation length must be n_players`
        );
      }
      for (const xi of ff.allocation) {
        if (typeof xi !== "number" || !Number.isFinite(xi)) {
          throw new Error(
            `Invalid spec: series=${s.id} frame(t=${ff.t}) allocation must contain finite numbers`
          );
        }
      }
    }
  }

  if ((spec.analysis as any)?.core !== undefined) {
    throw new Error("Invalid spec: analysis.core is no longer supported; use analysis.sets.core");
  }

  const sets = (spec.analysis as any)?.sets;
  if (sets !== undefined) {
    if (typeof sets !== "object" || sets === null || Array.isArray(sets)) {
      throw new Error("Invalid spec: analysis.sets must be an object");
    }
    for (const key of ["imputation", "core", "core_cover", "reasonable", "epsilon_core", "weber", "bargaining", "prekernel_set", "kernel_set"]) {
      const obj = (sets as any)[key];
      if (obj === undefined) continue;
      if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
        throw new Error(`Invalid spec: analysis.sets.${key} must be an object`);
      }
      const verts = (obj as any).vertices ?? (obj as any).points;
      if (verts !== undefined) {
        if (!Array.isArray(verts)) {
          throw new Error(`Invalid spec: analysis.sets.${key}.vertices/points must be an array`);
        }
        for (const v of verts) {
          if (!Array.isArray(v) || v.length !== n) {
            throw new Error(`Invalid spec: analysis.sets.${key} entries must be length n_players`);
          }
          for (const xi of v) {
            if (typeof xi !== "number" || !Number.isFinite(xi)) {
              throw new Error(`Invalid spec: analysis.sets.${key} must contain finite numbers`);
            }
          }
        }
      }
      if (key === "epsilon_core") {
        const eps = (obj as any).epsilon;
        if (eps !== undefined && (typeof eps !== "number" || !Number.isFinite(eps))) {
          throw new Error("Invalid spec: analysis.sets.epsilon_core.epsilon must be a finite number");
        }
      }
    }
  }

  const sols = (spec.analysis as any)?.solutions;
  if (sols !== undefined) {
    if (typeof sols !== "object" || sols === null || Array.isArray(sols)) {
      throw new Error("Invalid spec: analysis.solutions must be an object");
    }
    for (const [id, obj] of Object.entries(sols as Record<string, unknown>)) {
      if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
        throw new Error(`Invalid spec: analysis.solutions.${id} must be an object`);
      }
      const alloc = (obj as any).allocation;
      if (!Array.isArray(alloc) || alloc.length !== n) {
        throw new Error(`Invalid spec: analysis.solutions.${id}.allocation length must be n_players`);
      }
      for (const xi of alloc) {
        if (typeof xi !== "number" || !Number.isFinite(xi)) {
          throw new Error(`Invalid spec: analysis.solutions.${id}.allocation must be finite numbers`);
        }
      }
    }
  }

  const br = (spec.analysis as any)?.blocking_regions;
  if (br !== undefined) {
    if (typeof br !== "object" || br === null || Array.isArray(br)) {
      throw new Error("Invalid spec: analysis.blocking_regions must be an object");
    }
    const cs = (br as any).coordinate_system;
    if (cs !== undefined && cs !== "allocation" && cs !== "barycentric_imputation") {
      throw new Error("Invalid spec: analysis.blocking_regions.coordinate_system invalid");
    }
    const regions = (br as any).regions;
    if (regions !== undefined) {
      if (!Array.isArray(regions)) {
        throw new Error("Invalid spec: analysis.blocking_regions.regions must be an array");
      }
      for (const r of regions) {
        if (typeof r !== "object" || r === null) {
          throw new Error("Invalid spec: analysis.blocking_regions.regions entry must be an object");
        }
        const rm = r as { coalition_mask?: unknown; vertices?: unknown };
        if (!Number.isInteger(rm.coalition_mask) || (rm.coalition_mask as number) < 0) {
          throw new Error("Invalid spec: analysis.blocking_regions.regions[].coalition_mask must be int >= 0");
        }
        if (!Array.isArray(rm.vertices)) {
          throw new Error("Invalid spec: analysis.blocking_regions.regions[].vertices must be an array");
        }
        for (const v of rm.vertices) {
          if (!Array.isArray(v) || v.length !== n) {
            throw new Error(
              "Invalid spec: analysis.blocking_regions.regions[].vertices entries must be length n_players"
            );
          }
          for (const xi of v) {
            if (typeof xi !== "number" || !Number.isFinite(xi)) {
              throw new Error("Invalid spec: analysis.blocking_regions.regions[].vertices must contain finite numbers");
            }
          }
        }
      }
    }
  }
  return spec as AnimationSpec;
}

// Interactive explorer
export { draw } from "./explorer/draw.js";
export type { Drawing, DrawOptions as ExplorerOptions } from "./explorer/draw.js";
export { parseGame } from "./explorer/game.js";
export type { Game, GameInput } from "./explorer/game.js";
export { drawIncomplete } from "./explorer/incomplete-drawing.js";
export type { IncompleteDrawing, IncompleteOptions } from "./explorer/incomplete-drawing.js";
export { parseIncompleteGame } from "./explorer/incomplete.js";
export type { Assumption, IncompleteGame, IncompleteGameInput } from "./explorer/incomplete.js";
export { drawNucleolus } from "./explorer/nucleolus-tutorial.js";
export type { NucleolusDrawing, NucleolusOptions } from "./explorer/nucleolus-tutorial.js";
export { drawShapley } from "./explorer/shapley-tutorial.js";
export type { ShapleyOptions } from "./explorer/shapley-tutorial.js";
export type { TutorialDrawing } from "./explorer/tutorial.js";
export { nucleolusSteps } from "./explorer/nucleolus.js";
export type { NucleolusSteps, Round } from "./explorer/nucleolus.js";
