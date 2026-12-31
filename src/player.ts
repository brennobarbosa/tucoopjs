/**
 * Module: player
 *
 * A small, DOM-free time player for AnimationSpec series.
 * - AnimationPlayer.frameAt(t): selects the last frame with frame.t <= t (no interpolation).
 */

import type { AnimationSpec, FrameSpec, SeriesSpec } from "./types.js";

export type PlayerOptions = {
  /** `seriesId` a tocar. Se omitido, usa a primeira série do spec. */
  seriesId?: string;
  /** Se `true`, o tempo “loopa” ao atingir o fim da série. */
  loop?: boolean;
};

/**
 * Minimal (DOM-free) series player for `AnimationSpec`.
 *
 * - No interpolation: selects the last frame with `frame.t <= t`.
 * - Assumes frames are sorted by ascending `t`.
 */

export class AnimationPlayer {
  private spec: AnimationSpec;
  private series: SeriesSpec;
  private loop: boolean;

  constructor(spec: AnimationSpec, opts: PlayerOptions = {}) {
    this.spec = spec;
    this.loop = opts.loop ?? true;

    const seriesId = opts.seriesId ?? spec.series[0]?.id;
    if (!seriesId) throw new Error("Spec has no series");
    this.series = this.getSeries(seriesId);
  }

  getSeriesIds(): string[] {
    return this.spec.series.map((s) => s.id);
  }

  setSeries(seriesId: string): void {
    this.series = this.getSeries(seriesId);
  }

  getActiveSeriesId(): string {
    return this.series.id;
  }

  getDuration(): number {
    const frames = this.series.frames;
    if (frames.length === 0) return 0;
    const lastT = frames[frames.length - 1]!.t;
    if (frames.length < 2) return lastT;
    const prevT = frames[frames.length - 2]!.t;
    const dt = Math.max(0, lastT - prevT);
    // Treat duration as inclusive of the last frame for looping playback.
    return lastT + dt;
  }

  /**
   * Get the frame at time t, using the closest frame (no interpolation).
   * Assumes frames are sorted by ascending t.
   */
  frameAt(t: number): FrameSpec | null {
    const frames = this.series.frames;
    if (frames.length === 0) return null;

    const duration = this.getDuration();
    let time = t;
    if (this.loop && duration > 0) {
      time = ((time % duration) + duration) % duration;
    } else {
      time = Math.max(0, Math.min(time, duration));
    }

    // Binary search for last frame with frame.t <= time
    let lo = 0;
    let hi = frames.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (frames[mid]!.t <= time) lo = mid;
      else hi = mid - 1;
    }
    return frames[lo] ?? null;
  }

  private getSeries(seriesId: string): SeriesSpec {
    const found = this.spec.series.find((s) => s.id === seriesId);
    if (!found) throw new Error(`Unknown series id: ${seriesId}`);
    return found;
  }
}
