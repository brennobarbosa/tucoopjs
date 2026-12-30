/**
 * Module: viz2p
 *
 * 2-player visualization helpers (Canvas 2D): draws allocations on the (x1, x2) plane.
 */

import type { AnimationSpec, FrameSpec } from "./types.js";

export type Viz2POptions = {
  padding?: number;
  bg?: string;
  fg?: string;
  pointColor?: string;
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Renders a single frame of a 2-player TU game on a Canvas 2D.
 *
 * Requires `spec.game.n_players === 2`.
 */

export function drawTwoPlayerTU(
  ctx: CanvasRenderingContext2D,
  spec: AnimationSpec,
  frame: FrameSpec,
  opts: Viz2POptions = {}
): void {
  const pad = opts.padding ?? 40;
  const bg = opts.bg ?? "#121212";
  const fg = opts.fg ?? "#dcdcdc";
  const pointColor = opts.pointColor ?? "#00ffaa";

  const n = spec.game.n_players;
  if (n !== 2) {
    throw new Error(`drawTwoPlayerTU expects n_players=2, got ${n}`);
  }

  const canvas = ctx.canvas;
  const w = canvas.width;
  const h = canvas.height;

  // Compute V as v(N) from characteristic function if present; fallback to sum(x).
  const grandMask = 0b11;
  const vN =
    spec.game.characteristic_function.find((e) => e.coalition_mask === grandMask)
      ?.value ?? frame.allocation.reduce((a, b) => a + b, 0);
  const V = Math.max(0, vN);

  // Clear
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Plot square (0..V) x (0..V)
  const size = Math.min(w, h) - 2 * pad;
  const left = pad;
  const top = pad;
  const right = left + size;
  const bottom = top + size;

  ctx.strokeStyle = "#5a5a5a";
  ctx.lineWidth = 1;
  ctx.strokeRect(left, top, size, size);

  // Axes
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.moveTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.stroke();

  // Efficient line x1 + x2 = V
  ctx.strokeStyle = "#8a8a8a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, top); // (0,V)
  ctx.lineTo(right, bottom); // (V,0)
  ctx.stroke();

  // Map world (x1,x2) -> canvas
  const x1 = clamp(frame.allocation[0] ?? 0, 0, V);
  const x2 = clamp(frame.allocation[1] ?? 0, 0, V);
  const px = left + (V > 0 ? (x1 / V) * size : 0);
  const py = top + (V > 0 ? (1 - x2 / V) * size : size);

  // Point
  ctx.fillStyle = pointColor;
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fill();

  // Core segment (if provided): draw between extreme x1 values on the efficient line.
  const coreVerts = spec.analysis?.sets?.core?.vertices ?? spec.analysis?.core?.vertices;
  if (Array.isArray(coreVerts) && coreVerts.length >= 2) {
    let minX1 = Infinity;
    let maxX1 = -Infinity;
    for (const v of coreVerts) {
      const x = typeof v?.[0] === "number" ? v[0] : NaN;
      if (!Number.isFinite(x)) continue;
      minX1 = Math.min(minX1, x);
      maxX1 = Math.max(maxX1, x);
    }
    if (Number.isFinite(minX1) && Number.isFinite(maxX1) && V > 0) {
      const aX = left + (minX1 / V) * size;
      const aY = top + (1 - (V - minX1) / V) * size;
      const bX = left + (maxX1 / V) * size;
      const bY = top + (1 - (V - maxX1) / V) * size;
      ctx.strokeStyle = "rgba(0, 255, 170, 0.9)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(aX, aY);
      ctx.lineTo(bX, bY);
      ctx.stroke();
    }
  }

  // Labels
  ctx.fillStyle = fg;
  ctx.font = "12px monospace";
  ctx.fillText(`V=${V.toFixed(2)}`, left, top - 10);
  ctx.fillText(`x1=${x1.toFixed(2)}  x2=${x2.toFixed(2)}`, left, bottom + 20);
}
