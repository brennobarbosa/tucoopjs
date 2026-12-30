/**
 * Module: viz_layout
 *
 * Screen/layout math for the renderer.
 * Computes the imputation simplex placement (n=2/3) and the projection/camera mapping (n=4).
 * Also provides coordinate transforms used for hover (point <-> barycentric <-> allocation).
 */

import type { AnimationSpec } from "./types.js";
import { imputationParams, toBarycentricImputation } from "./viz_math.js";

export type Vec2 = { x: number; y: number };
export type Vec3 = { x: number; y: number; z: number };

export type Simplex2D = {
  // 2-player: segment endpoints in screen coords
  kind: "segment";
  A: Vec2;
  B: Vec2;
};

export type Simplex3DProject = {
  kind: "triangle" | "tetra";
  verts2: Vec2[]; // n points
  // For tetra, we also keep 3D verts for rotation changes.
  verts3?: Vec3[];
};

export type Layout = {
  n: number;
  width: number;
  height: number;
  pad: number;
  simplex: Simplex3DProject | Simplex2D;
  imp: ReturnType<typeof imputationParams>;
};

function tetraVerts3(): Vec3[] {
  // Regular tetrahedron vertices in R3 (edge length ~1).
  return [
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 0.5, y: Math.sqrt(3) / 2, z: 0 },
    { x: 0.5, y: Math.sqrt(3) / 6, z: Math.sqrt(6) / 3 },
  ];
}

function rotate(v: Vec3, yaw: number, pitch: number): Vec3 {
  // yaw around Y, pitch around X
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cx = Math.cos(pitch);
  const sx = Math.sin(pitch);

  // Y rotation
  let x = cy * v.x + sy * v.z;
  let y = v.y;
  let z = -sy * v.x + cy * v.z;
  // X rotation
  const y2 = cx * y - sx * z;
  const z2 = sx * y + cx * z;
  return { x, y: y2, z: z2 };
}

function projectTo2D(v: Vec3): Vec2 {
  // simple orthographic projection
  return { x: v.x, y: v.y };
}













/**
 * Builds the screen geometry (layout) for drawing the imputation simplex on a Canvas.
 *
 * Supports `n_players` 2..4:
 * - n=2: segment
 * - n=3: equilateral triangle
 * - n=4: 2D projection of a tetrahedron (with yaw/pitch â€œcameraâ€)
 */

export function buildLayout(
  spec: AnimationSpec,
  width: number,
  height: number,
  pad: number,
  opts: { yaw?: number; pitch?: number } = {}
): Layout {
  const n = spec.game.n_players;
  const imp = imputationParams(spec);

  if (n === 2) {
    const A: Vec2 = { x: pad, y: height / 2 };
    const B: Vec2 = { x: width - pad, y: height / 2 };
    return { n, width, height, pad, simplex: { kind: "segment", A, B }, imp };
  }

  if (n === 3) {
    // Center an equilateral triangle within the padded canvas.
    const availW = Math.max(1, width - 2 * pad);
    const availH = Math.max(1, height - 2 * pad);
    const size = Math.min(availW, (2 / Math.sqrt(3)) * availH);
    const hTri = (Math.sqrt(3) / 2) * size;
    const left = (width - size) / 2;
    const top = (height - hTri) / 2;
    const A: Vec2 = { x: left, y: top + hTri };
    const B: Vec2 = { x: left + size, y: top + hTri };
    const C: Vec2 = { x: left + size / 2, y: top };
    return { n, width, height, pad, simplex: { kind: "triangle", verts2: [A, B, C] }, imp };
  }

  if (n === 4) {
    const yaw = opts.yaw ?? -0.7;
    const pitch = opts.pitch ?? 0.6;
    const v3 = tetraVerts3().map((v) => rotate(v, yaw, pitch));
    const v2 = v3.map(projectTo2D);

    // Fit to canvas
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const p of v2) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    const spanX = Math.max(1e-9, maxX - minX);
    const spanY = Math.max(1e-9, maxY - minY);
    const scale = 0.9 * Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY);
    const offX = width / 2 - scale * (minX + maxX) / 2;
    const offY = height / 2 - scale * (minY + maxY) / 2;
    const verts2 = v2.map((p) => ({ x: p.x * scale + offX, y: p.y * scale + offY }));

    return { n, width, height, pad, simplex: { kind: "tetra", verts2, verts3: v3 }, imp };
  }

  throw new Error(`Unsupported n_players=${n} (expected 2..4)`);
}













/**
 * Maps barycentric simplex coordinates into Canvas (screen) coordinates.
 */

export function baryToPoint2D(layout: Layout, bary: number[]): Vec2 {
  const n = layout.n;
  if (n === 2) {
    const seg = layout.simplex as Simplex2D;
    const t = bary[0] ?? 0;
    return { x: seg.A.x * (1 - t) + seg.B.x * t, y: seg.A.y * (1 - t) + seg.B.y * t };
  }

  const simp = layout.simplex as Simplex3DProject;
  const verts = simp.verts2;
  let x = 0;
  let y = 0;
  for (let i = 0; i < n; i++) {
    const w = bary[i] ?? 0;
    x += w * verts[i]!.x;
    y += w * verts[i]!.y;
  }
  return { x, y };
}













/**
 * Shortcut: allocation `x` -> barycentric coords -> 2D Canvas point.
 */

export function allocationToPoint(layout: Layout, x: number[]): Vec2 {
  const bary = toBarycentricImputation(x, layout.imp);
  return baryToPoint2D(layout, bary);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}













/**
 * Converts a Canvas point into barycentric coordinates in the simplex.
 *
 * Implemented only for `n=2` and `n=3` (for `n=4` the projection is not invertible).
 */

export function pointToBarycentric(layout: Layout, p: Vec2): number[] {
  const n = layout.n;

  if (n === 2) {
    const seg = layout.simplex as Simplex2D;
    const dx = seg.B.x - seg.A.x;
    const dy = seg.B.y - seg.A.y;
    const denom = dx * dx + dy * dy;
    const t = denom > 0 ? ((p.x - seg.A.x) * dx + (p.y - seg.A.y) * dy) / denom : 0;
    const tt = clamp01(t);
    return [tt, 1 - tt];
  }

  if (n === 3) {
    const simp = layout.simplex as Simplex3DProject;
    const A = simp.verts2[0]!;
    const B = simp.verts2[1]!;
    const C = simp.verts2[2]!;

    // Compute barycentric coordinates in 2D.
    const v0x = B.x - A.x;
    const v0y = B.y - A.y;
    const v1x = C.x - A.x;
    const v1y = C.y - A.y;
    const v2x = p.x - A.x;
    const v2y = p.y - A.y;

    const d00 = v0x * v0x + v0y * v0y;
    const d01 = v0x * v1x + v0y * v1y;
    const d11 = v1x * v1x + v1y * v1y;
    const d20 = v2x * v0x + v2y * v0y;
    const d21 = v2x * v1x + v2y * v1y;

    const denom = d00 * d11 - d01 * d01;
    let b = 0;
    let c = 0;
    if (Math.abs(denom) > 1e-12) {
      b = (d11 * d20 - d01 * d21) / denom;
      c = (d00 * d21 - d01 * d20) / denom;
    }
    let a = 1 - b - c;

    // If outside triangle, clamp to the simplex by clipping negatives and renormalizing.
    a = Math.max(0, a);
    b = Math.max(0, b);
    c = Math.max(0, c);
    const s = a + b + c;
    if (s <= 1e-12) return [1 / 3, 1 / 3, 1 / 3];
    return [a / s, b / s, c / s];
  }

  // n=4: 2D projection is not invertible. We don't support continuous cursor->allocation mapping.
  throw new Error("pointToBarycentric is only supported for n=2 or n=3");
}

/**
 * Like `pointToBarycentric`, but returns `null` when the point is outside the simplex
 * (within a small tolerance). When inside, it returns barycentric coordinates (renormalized).
 *
 * This is useful for cursor hover: we only want a "cursor allocation" when the user is
 * actually inside the imputation simplex; outside, we prefer to hide hover UI.
 */
export function pointToBarycentricIfInside(layout: Layout, p: Vec2, eps = 1e-6): number[] | null {
  const n = layout.n;

  if (n === 2) {
    const seg = layout.simplex as Simplex2D;
    const dx = seg.B.x - seg.A.x;
    const dy = seg.B.y - seg.A.y;
    const denom = dx * dx + dy * dy;
    const t = denom > 0 ? ((p.x - seg.A.x) * dx + (p.y - seg.A.y) * dy) / denom : 0;
    if (t < -eps || t > 1 + eps) return null;
    const tt = clamp01(t);
    return [tt, 1 - tt];
  }

  if (n === 3) {
    const simp = layout.simplex as Simplex3DProject;
    const A = simp.verts2[0]!;
    const B = simp.verts2[1]!;
    const C = simp.verts2[2]!;

    const v0x = B.x - A.x;
    const v0y = B.y - A.y;
    const v1x = C.x - A.x;
    const v1y = C.y - A.y;
    const v2x = p.x - A.x;
    const v2y = p.y - A.y;

    const d00 = v0x * v0x + v0y * v0y;
    const d01 = v0x * v1x + v0y * v1y;
    const d11 = v1x * v1x + v1y * v1y;
    const d20 = v2x * v0x + v2y * v0y;
    const d21 = v2x * v1x + v2y * v1y;

    const denom = d00 * d11 - d01 * d01;
    let b = 0;
    let c = 0;
    if (Math.abs(denom) > 1e-12) {
      b = (d11 * d20 - d01 * d21) / denom;
      c = (d00 * d21 - d01 * d20) / denom;
    }
    let a = 1 - b - c;

    if (a < -eps || b < -eps || c < -eps) return null;

    // Renormalize defensively and clip tiny negatives to 0.
    a = Math.max(0, a);
    b = Math.max(0, b);
    c = Math.max(0, c);
    const s = a + b + c;
    if (s <= 1e-12) return [1 / 3, 1 / 3, 1 / 3];
    return [a / s, b / s, c / s];
  }

  throw new Error("pointToBarycentricIfInside is only supported for n=2 or n=3");
}
