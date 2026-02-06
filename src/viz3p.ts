/**
 * Module: viz3p
 *
 * 3-player visualization helpers (Canvas 2D): draws allocations inside the imputation simplex (ternary plot).
 */

import type { AnimationSpec, FrameSpec } from "./types.js";
import { convexHull } from "./geom2d.js";
import { imputationParams, toBarycentricImputation } from "./viz_math.js";

export type Viz3POptions = {
  padding?: number;
  bg?: string;
  fg?: string;
  pointColor?: string;
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// Map barycentric (a,b,c) with a+b+c=1 to 2D in an equilateral triangle.
function baryToCanvas(
  a: number,
  b: number,
  c: number,
  A: { x: number; y: number },
  B: { x: number; y: number },
  C: { x: number; y: number }
): { x: number; y: number } {
  const x = a * A.x + b * B.x + c * C.x;
  const y = a * A.y + b * B.y + c * C.y;
  return { x, y };
}

/**
 * Renders a single frame of a 3-player TU game as a 2D simplex (triangle).
 *
 * Requires `spec.game.n_players === 3`.
 */

export function drawThreePlayerSimplex(
  ctx: CanvasRenderingContext2D,
  spec: AnimationSpec,
  frame: FrameSpec,
  opts: Viz3POptions = {}
): void {
  const pad = opts.padding ?? 40;
  const bg = opts.bg ?? "#121212";
  const fg = opts.fg ?? "#dcdcdc";
  const pointColor = opts.pointColor ?? "#00ffaa";

  const n = spec.game.n_players;
  if (n !== 3) {
    throw new Error(`drawThreePlayerSimplex expects n_players=3, got ${n}`);
  }

  const canvas = ctx.canvas;
  const w = canvas.width;
  const h = canvas.height;

  // Clear
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Triangle bounding box (fit with padding)
  const size = Math.min(w, h) - 2 * pad;
  const left = pad;
  const top = pad;
  const hTri = (Math.sqrt(3) / 2) * size;
  const triTop = top + (size - hTri); // vertically center-ish in the square

  // Draw triangle
  const A = { x: left, y: triTop + hTri };
  const B = { x: left + size, y: triTop + hTri };
  const C = { x: left + size / 2, y: triTop };

  ctx.strokeStyle = "#5a5a5a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(A.x, A.y);
  ctx.lineTo(B.x, B.y);
  ctx.lineTo(C.x, C.y);
  ctx.closePath();
  ctx.stroke();

  const imp = imputationParams(spec);
  const V = imp.vN;
  const eps = 1e-12;

  if (!imp.feasible) {
    ctx.fillStyle = fg;
    ctx.font = "12px monospace";
    ctx.fillText("Imputation set is empty: sum v({i}) > v(N)", left, triTop - 10);
    return;
  }

  const toCanvasPoint = (x: number[]): { x: number; y: number } => {
    const baryRaw = toBarycentricImputation(x, imp);
    const sum = (baryRaw[0] ?? 0) + (baryRaw[1] ?? 0) + (baryRaw[2] ?? 0);
    const denom = Math.abs(sum) > eps ? sum : 1;
    const a = (baryRaw[0] ?? 0) / denom;
    const b = (baryRaw[1] ?? 0) / denom;
    const c = (baryRaw[2] ?? 0) / denom;
    return baryToCanvas(a, b, c, A, B, C);
  };

  const alloc = [frame.allocation[0] ?? 0, frame.allocation[1] ?? 0, frame.allocation[2] ?? 0];
  const p = toCanvasPoint(alloc);

  // Core polygon (if provided): project vertices into simplex and draw convex hull.
  const coreVerts =
    spec.analysis?.sets?.core?.vertices ??
    (spec.analysis as any)?.core?.vertices ??
    (spec.analysis as any)?.sets?.core?.vertices;
  if (Array.isArray(coreVerts) && coreVerts.length >= 3) {
    const pts = [];
    for (const v of coreVerts) {
      const x1v = typeof v?.[0] === "number" ? v[0] : NaN;
      const x2v = typeof v?.[1] === "number" ? v[1] : NaN;
      const x3v = typeof v?.[2] === "number" ? v[2] : NaN;
      if (!Number.isFinite(x1v) || !Number.isFinite(x2v) || !Number.isFinite(x3v)) continue;
      pts.push(toCanvasPoint([x1v, x2v, x3v]));
    }

    if (pts.length >= 3) {
      const hull = convexHull(pts);
      if (hull.length >= 3) {
        ctx.fillStyle = "rgba(0, 255, 170, 0.10)";
        ctx.strokeStyle = "rgba(0, 255, 170, 0.90)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hull[0]!.x, hull[0]!.y);
        for (let i = 1; i < hull.length; i++) ctx.lineTo(hull[i]!.x, hull[i]!.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Point
  ctx.fillStyle = pointColor;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
  ctx.fill();

  // Labels
  ctx.fillStyle = fg;
  ctx.font = "12px monospace";
  ctx.fillText(`V=${V.toFixed(2)}`, left, triTop - 10);
  ctx.fillText(
    `x=[${alloc[0]!.toFixed(2)}, ${alloc[1]!.toFixed(2)}, ${alloc[2]!.toFixed(2)}]`,
    left,
    triTop + hTri + 20
  );
  ctx.fillText("P1", A.x - 10, A.y + 15);
  ctx.fillText("P2", B.x - 10, B.y + 15);
  ctx.fillText("P3", C.x - 10, C.y - 10);
}
