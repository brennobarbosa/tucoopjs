/**
 * Module: types
 *
 * TypeScript types for the JSON contract consumed by the JS renderer.
 * This mirrors the JSON Schema shipped with the package under schema/:
 * - schema/tucoop-animation.schema.json
 * - schema/tucoop-game.schema.json
 */

export type CharacteristicEntry = {
  /** Coalition bitmask (e.g. for n=3, {0,2} = 0b101). */
  coalition_mask: number;
  /** Coalition value v(S). */
  value: number;
};

export type GameSpec = {
  /** Number of players. */
  n_players: number;
  /** Optional player labels (if present, must have length `n_players`). */
  player_labels?: string[] | null;
  /** Characteristic function represented as a list of (mask, value) pairs. */
  characteristic_function: CharacteristicEntry[];
};

export type FrameSpec = {
  /** Frame time (seconds). */
  t: number;
  /** Allocation x (length `n_players`). */
  allocation: number[];
  highlights?: Record<string, unknown>;
};

export type SeriesSpec = {
  /** Series identifier (unique within the spec). */
  id: string;
  description?: string;
  /** Frames sorted by ascending time. */
  frames: FrameSpec[];
};

/** Version of the format that this package reads and writes. */
export const SCHEMA_VERSION = "0.2.0";

export type AnimationSpec = {
  /** Version of the format, e.g. "0.2.0". See `SCHEMA_VERSION`. */
  schema_version: string;
  meta?: Record<string, unknown>;
  game: GameSpec;
  analysis?: {
    /** An empty list means that the set is empty; a missing key, that it was not computed. */
    sets?: {
      imputation?: { vertices?: number[][] };
      core?: { vertices?: number[][] };
      core_cover?: { vertices?: number[][] };
      reasonable?: { vertices?: number[][] };
      epsilon_core?: { epsilon?: number; vertices?: number[][] };
      weber?: { points?: number[][] };
      bargaining?: { points?: number[][] };
      prekernel_set?: { points?: number[][] };
      kernel_set?: { points?: number[][] };
      [k: string]: unknown;
    };
    solutions?: {
      [solutionId: string]: {
        allocation: number[];
        meta?: Record<string, unknown>;
      };
    };
    blocking_regions?: {
      coordinate_system?: "allocation" | "barycentric_imputation";
      regions?: Array<{
        coalition_mask: number;
        vertices: number[][];
        [k: string]: unknown;
      }>;
      [k: string]: unknown;
    };
    [k: string]: unknown;
  };
  /** Optional in the JSON file; `parseAnimationSpec` creates a static series when it is missing. */
  series: SeriesSpec[];
  visualization_hints?: Record<string, unknown>;
};
