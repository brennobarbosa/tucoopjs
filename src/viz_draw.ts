/**
 * Module: viz_draw
 *
 * Low-level drawing for TU games (Canvas 2D).
 * - drawTU(ctx, spec, frame, opts): renders the current frame and returns hit targets for hover.
 * Supports n=2/3 directly and n=4 via projection + camera options.
 */

import type { AnimationSpec, FrameSpec } from "./types.js";
import { convexHull } from "./geom2d.js";
import { allocationToPoint, baryToPoint2D, buildLayout } from "./viz_layout.js";
import {
  characteristicValueFn,
  formatCoalition,
  grandMask,
  imputationParams,
  maxExcess,
  playerLabels,
  toBarycentricImputation,
} from "./viz_math.js";

export type DrawOptions = {
  padding?: number;
  bg?: string;
  fg?: string;
  // Core polygon/segment styling.
  coreFill?: string;
  coreStroke?: string;
  // Separate styling for the imputation simplex (since it is always drawable from the game alone).
  imputationFill?: string;
  imputationStroke?: string;
  // Solution points (analysis.solutions).
  solutionPointColor?: string;
  // Current series/frame point.
  seriesPointColor?: string;
  // Optional per-series override for the current series/frame point.
  seriesPointColorBySeriesId?: Record<string, string>;
  // Blocking-region overlay styling (n=3).
  blockingOverlayFill?: string;
  blockingOverlayStroke?: string;
  corePointColor?: string;
  /**
   * Optional named sets (from `analysis.sets`) rendering.
   *
   * - `true`: draw all named sets found in `analysis.sets` (except `core`).
   * - `string[]`: draw only those ids.
   * - `false`/unset: do not draw named sets.
   */
  showNamedSets?: boolean | string[];
  // Per-set styling overrides for named sets.
  namedSetStyles?: Record<
    string,
    {
      fill?: string;
      stroke?: string;
      lineWidth?: number;
      pointColor?: string;
      pointRadius?: number;
    }
  >;
  // Internal context (set by CanvasVizPlayer).
  activeSeriesId?: string;
  // Draw player labels near simplex vertices.
  showPlayerLabels?: boolean;
  playerLabelFont?: string;
  playerLabelColor?: string;
  playerLabelBg?: string;
  playerLabelBorder?: string;
  playerLabelPadding?: number;
  playerLabelOffsetPx?: number;
  depthCue?: boolean;
  // Draw the region where a coalition is the (or a) max-excess blocker (n=3 only).
  // This is intended as an overlay while hovering/inspecting.
  blockingRegionMask?: number;
  camera?: {
    yaw?: number;
    pitch?: number;
  };
  showImputation?: boolean;
  showCore?: boolean;
  showSolutions?: boolean;
  showSeriesPoint?: boolean;
};

export type DrawHit = {
  kind: "solution" | "core_vertex" | "frame";
  id: string;
  point: { x: number; y: number };
  allocation: number[];
};

export type DrawResult = {
  hits: DrawHit[];
};

type Vec2 = { x: number; y: number };

function clear(ctx: CanvasRenderingContext2D, bg: string): void {
  // Be robust to any external drawing state (transforms/compositing) so we always clear fully.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawPlayerLabels2D(
  ctx: CanvasRenderingContext2D,
  verts: Vec2[],
  labels: string[],
  style: {
    font: string;
    color: string;
    bg: string;
    border: string;
    padding: number;
    offset: number;
  }
): void {
  if (verts.length === 0) return;
  const cx = verts.reduce((a, p) => a + p.x, 0) / verts.length;
  const cy = verts.reduce((a, p) => a + p.y, 0) / verts.length;

  ctx.save();
  ctx.font = style.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let i = 0; i < verts.length; i++) {
    const p = verts[i]!;
    const text = labels[i] ?? `P${i + 1}`;

    let dx = p.x - cx;
    let dy = p.y - cy;
    const norm = Math.hypot(dx, dy) || 1;
    dx /= norm;
    dy /= norm;

    const x = p.x + dx * style.offset;
    const y = p.y + dy * style.offset;

    const m = ctx.measureText(text);
    const ascent = m.actualBoundingBoxAscent ?? 9;
    const descent = m.actualBoundingBoxDescent ?? 3;
    const h = ascent + descent;
    const w = m.width;
    const pad = style.padding;
    const bw = w + 2 * pad;
    const bh = h + 2 * pad;

    const x0 = x - bw / 2;
    const y0 = y - bh / 2;

    roundRectPath(ctx, x0, y0, bw, bh, 10);
    ctx.fillStyle = style.bg;
    ctx.fill();
    ctx.strokeStyle = style.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = style.color;
    ctx.fillText(text, x, y);
  }

  ctx.restore();
}

function clipPolygonHalfPlane(poly: Vec2[], A: number, B: number, d: number, eps: number): Vec2[] {
  // Keep points where A*x + B*y >= d (within eps).
  const inside = (p: Vec2) => A * p.x + B * p.y >= d - eps;
  const intersect = (p0: Vec2, p1: Vec2) => {
    const v0 = A * p0.x + B * p0.y - d;
    const v1 = A * p1.x + B * p1.y - d;
    const denom = v0 - v1;
    const t = Math.abs(denom) > 1e-12 ? v0 / denom : 0;
    return { x: p0.x + t * (p1.x - p0.x), y: p0.y + t * (p1.y - p0.y) };
  };

  if (poly.length === 0) return poly;
  const out: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i]!;
    const prev = poly[(i + poly.length - 1) % poly.length]!;
    const curIn = inside(cur);
    const prevIn = inside(prev);
    if (curIn) {
      if (!prevIn) out.push(intersect(prev, cur));
      out.push(cur);
    } else if (prevIn) {
      out.push(intersect(prev, cur));
    }
  }
  return out;
}

function regionFromPrecomputed(
  spec: AnimationSpec,
  mask: number,
  n: number,
  eps: number
): Vec2[] | null {
  const br = spec.analysis?.blocking_regions;
  if (!br?.regions || !Array.isArray(br.regions)) return null;
  const entry = br.regions.find((r) => r.coalition_mask === mask);
  if (!entry || !Array.isArray(entry.vertices) || entry.vertices.length < 3) return null;

  const imp = imputationParams(spec);
  if (!imp.feasible || imp.r <= eps) return null;

  const cs = br.coordinate_system ?? "allocation";
  const out: Vec2[] = [];
  for (const vtx of entry.vertices) {
    if (!Array.isArray(vtx) || vtx.length !== n) continue;
    let bary: number[];
    if (cs === "barycentric_imputation") {
      bary = vtx;
    } else {
      bary = toBarycentricImputation(vtx, imp);
    }
    // (b0,b1,b2) -> (b0,b1) for clipping space
    out.push({ x: bary[0] ?? 0, y: bary[1] ?? 0 });
  }
  return out.length >= 3 ? out : null;
}

function blockingRegionBarycentricTriangle(spec: AnimationSpec, mask: number, eps: number): Vec2[] {
  // Computes the region in (b0,b1) coordinates where `mask` maximizes excess among proper coalitions.
  // Only defined for n=3 and non-degenerate imputation simplex (r>0).
  const n = spec.game.n_players;
  if (n !== 3) return [];

  const imp = imputationParams(spec);
  if (!imp.feasible || imp.r <= eps) return [];

  const v = characteristicValueFn(spec);
  const N = grandMask(n);

  // Region starts as full triangle in (b0,b1) coordinates:
  // e0=(1,0,0)->(1,0), e1=(0,1,0)->(0,1), e2=(0,0,1)->(0,0)
  let poly: Vec2[] = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: 0 },
  ];

  // c_S = v(S) - sum_{i in S} l_i
  const l = imp.l;
  const c = (S: number) => {
    let s = v(S);
    for (let i = 0; i < n; i++) if (S & (1 << i)) s -= l[i]!;
    return s;
  };

  const coeff = (S: number): { c2: number; k0: number; k1: number } => {
    // B_S = sum_{i in S} b_i, with b2 = 1-b0-b1.
    const a0 = S & 1 ? 1 : 0;
    const a1 = S & 2 ? 1 : 0;
    const a2 = S & 4 ? 1 : 0;
    // B_S = a2 + (a0-a2)b0 + (a1-a2)b1
    return { c2: a2, k0: a0 - a2, k1: a1 - a2 };
  };

  const cS = c(mask);
  const Scc = coeff(mask);

  for (let T = 1; T < N; T++) {
    if (T === mask) continue;
    const cT = c(T);
    const Tcc = coeff(T);

    // e_S >= e_T  <=>  r*(B_T - B_S) >= c_T - c_S
    const A = imp.r * (Tcc.k0 - Scc.k0);
    const B = imp.r * (Tcc.k1 - Scc.k1);
    const C0 = imp.r * (Tcc.c2 - Scc.c2);
    const rhs = cT - cS;
    const d = rhs - C0;

    poly = clipPolygonHalfPlane(poly, A, B, d, eps);
    if (poly.length === 0) return [];
  }

  // Additionally require that S is actually blocking: e_S(x) = v(S) - x(S) >= 0.
  // With x = l + r*b and B_S = sum_{i in S} b_i, we have e_S = c_S - r*B_S.
  // So e_S >= 0 <=> r*B_S <= c_S.
  // In (b0,b1) with b2=1-b0-b1 and B_S = c2 + k0*b0 + k1*b1:
  //   -r*k0*b0 - r*k1*b1 >= r*c2 - c_S
  {
    const A = -imp.r * Scc.k0;
    const B = -imp.r * Scc.k1;
    const d = imp.r * Scc.c2 - cS;
    poly = clipPolygonHalfPlane(poly, A, B, d, eps);
  }

  return poly;
}

/**
 * Draws a TU game on Canvas 2D (supports n=2/3/4 via an appropriate layout).
 *
 * - `frame` can be `null` to draw only static sets/solutions.
 * - Returns `hits` for hover/picking (solutions, core vertices, series point, etc.).
 */

export function drawTU(
  ctx: CanvasRenderingContext2D,
  spec: AnimationSpec,
  frame: FrameSpec | null,
  opts: DrawOptions = {}
): DrawResult {
  const pad = opts.padding ?? 40;
  const bg = opts.bg ?? "#121212";
  const fg = opts.fg ?? "#dcdcdc";
  const coreFill = opts.coreFill ?? "rgba(0, 255, 170, 0.10)";
  const coreStroke = opts.coreStroke ?? "rgba(0, 255, 170, 0.90)";
  const imputationFill = opts.imputationFill ?? "rgba(255, 255, 255, 0.04)";
  const imputationStroke = opts.imputationStroke ?? "rgba(200, 200, 200, 0.25)";
  const solutionPointColor = opts.solutionPointColor ?? "#ffcc00";
  const seriesPointColor =
    (opts.activeSeriesId && opts.seriesPointColorBySeriesId?.[opts.activeSeriesId]) ?? opts.seriesPointColor ?? "#00ffaa";
  const blockingOverlayFill = opts.blockingOverlayFill ?? "rgba(255, 80, 80, 0.14)";
  const blockingOverlayStroke = opts.blockingOverlayStroke ?? "rgba(255, 80, 80, 0.65)";
  const corePointColor = opts.corePointColor ?? "#00aaff";
  const depthCue = opts.depthCue ?? true;
  const blockingMask = opts.blockingRegionMask;

  const showImputation = opts.showImputation ?? true;
  const showCore = opts.showCore ?? true;
  const showSolutions = opts.showSolutions ?? true;
  const showSeriesPoint = opts.showSeriesPoint ?? true;
  const showPlayerLabels = opts.showPlayerLabels ?? false;

  const n = spec.game.n_players;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const layout = buildLayout(spec, W, H, pad, opts.camera);
  const labels = playerLabels(spec);

  clear(ctx, bg);

  const hits: DrawHit[] = [];

  // 4-player wireframe context (tetra projection).
  if (n === 4) {
    const simp: any = layout.simplex;
    if (simp && simp.kind === "tetra" && Array.isArray(simp.verts2) && simp.verts2.length === 4) {
      const V2 = simp.verts2 as { x: number; y: number }[];
      const V3 = simp.verts3 as { x: number; y: number; z: number }[] | undefined;

      const edges: Array<[number, number]> = [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 2],
        [1, 3],
        [2, 3],
      ];

      let zMin = 0;
      let zMax = 1;
      if (depthCue && Array.isArray(V3) && V3.length === 4) {
        zMin = Math.min(V3[0]!.z, V3[1]!.z, V3[2]!.z, V3[3]!.z);
        zMax = Math.max(V3[0]!.z, V3[1]!.z, V3[2]!.z, V3[3]!.z);
      }
      const zSpan = Math.max(1e-9, zMax - zMin);
      const alphaForZ = (z: number) => {
        // near (high z) => higher alpha
        const t = (z - zMin) / zSpan;
        return 0.25 + 0.55 * t;
      };

      ctx.lineWidth = 2;
      for (const [a, b] of edges) {
        const p0 = V2[a]!;
        const p1 = V2[b]!;
        let aAlpha = 0.35;
        if (depthCue && Array.isArray(V3) && V3.length === 4) {
          const zAvg = 0.5 * (V3[a]!.z + V3[b]!.z);
          aAlpha = alphaForZ(zAvg);
        }
        ctx.strokeStyle = `rgba(200, 200, 200, ${aAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }
  }

  // Draw imputation simplex (always computable from v(i) and v(N)).
  if (showImputation) {
    const imp = imputationParams(spec);
    if (imp.feasible && imp.r >= 1e-12) {
      // vertices: l + r e_i -> barycentric basis vectors
      const verts = Array.from({ length: n }, (_, i) => {
        const b = Array.from({ length: n }, (_, j) => (i === j ? 1 : 0));
        return baryToPoint2D(layout, b);
      });
      ctx.fillStyle = imputationFill;
      ctx.strokeStyle = imputationStroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(verts[0]!.x, verts[0]!.y);
      for (let i = 1; i < verts.length; i++) ctx.lineTo(verts[i]!.x, verts[i]!.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (imp.feasible && Math.abs(imp.r) <= 1e-12) {
      // singleton point at l
      const p = allocationToPoint(layout, imp.l);
      ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = fg;
      ctx.font = "12px sans-serif";
      ctx.fillText("Imputation set is empty (sum v({i}) > v(N))", pad, pad);
    }
  }

  // Core: vertices (n=2 => segment; n=3 => convex hull polygon; n=4 => point cloud).
  const coreVerts =
    spec.analysis?.sets?.core?.vertices ??
    spec.analysis?.core?.vertices ??
    (spec.analysis as any)?.sets?.core?.vertices;

  if (showCore && Array.isArray(coreVerts) && coreVerts.length > 0) {
    const pts = coreVerts
      .filter((v): v is number[] => Array.isArray(v) && v.length === n)
      .map((v) => allocationToPoint(layout, v));

    if (n === 2 && pts.length >= 2) {
      // core segment: extreme along x
      const sorted = pts.slice().sort((a, b) => a.x - b.x);
      ctx.strokeStyle = coreStroke;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(sorted[0]!.x, sorted[0]!.y);
      ctx.lineTo(sorted[sorted.length - 1]!.x, sorted[sorted.length - 1]!.y);
      ctx.stroke();
    } else if (n === 3 && pts.length >= 3) {
      const hull = convexHull(pts);
      if (hull.length >= 3) {
        ctx.fillStyle = coreFill;
        ctx.strokeStyle = coreStroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hull[0]!.x, hull[0]!.y);
        for (let i = 1; i < hull.length; i++) ctx.lineTo(hull[i]!.x, hull[i]!.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // n=4 (or fallback): show a 2D projection "shadow" hull plus point cloud.
      if (pts.length >= 3) {
        const hull = convexHull(pts);
        if (hull.length >= 3) {
          ctx.fillStyle = coreFill;
          ctx.strokeStyle = coreStroke;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(hull[0]!.x, hull[0]!.y);
          for (let i = 1; i < hull.length; i++) ctx.lineTo(hull[i]!.x, hull[i]!.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Point cloud with optional depth cue (fallback): use y as a proxy for depth.
      const alphaFromY = (y: number) => {
        const t = Math.min(1, Math.max(0, (y - pad) / Math.max(1, H - 2 * pad)));
        return 0.35 + 0.55 * (1 - t);
      };

      for (const p of pts) {
        const a = depthCue ? alphaFromY(p.y) : 1;
        // Keep this consistent with the core color; alpha conveys pseudo-depth.
        ctx.fillStyle = `rgba(0, 255, 170, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw + add hover targets for vertices (useful for n<=4 visualization).
    for (let i = 0; i < coreVerts.length; i++) {
      const v = coreVerts[i]!;
      if (!Array.isArray(v) || v.length !== n) continue;
      const p = allocationToPoint(layout, v);
      ctx.fillStyle = corePointColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
      hits.push({ kind: "core_vertex", id: `core.v${i}`, point: p, allocation: v });
    }
  }

  // Named sets from `analysis.sets` (optional).
  const showNamed = opts.showNamedSets;
  const allowNamed = Array.isArray(showNamed) ? new Set(showNamed.map((x) => String(x))) : null;

  if (showNamed && spec.analysis?.sets && typeof spec.analysis.sets === "object") {
    const setsObj = spec.analysis.sets as any;
    for (const [idRaw, entry] of Object.entries(setsObj)) {
      const id = String(idRaw);
      if (id === "core") continue; // already handled separately
      if (Array.isArray(showNamed) && !allowNamed?.has(id)) continue;
      if (!entry || typeof entry !== "object") continue;

      const style = (opts.namedSetStyles && opts.namedSetStyles[id]) || {};
      const fill = style.fill ?? "rgba(0, 255, 170, 0.06)";
      const stroke = style.stroke ?? "rgba(0, 255, 170, 0.55)";
      const lineWidth = style.lineWidth ?? 2;
      const ptColor = style.pointColor ?? "rgba(0, 255, 170, 0.75)";
      const ptRadius = style.pointRadius ?? 3;

      const vertices = (entry as any).vertices;
      const points = (entry as any).points;

      if (Array.isArray(vertices) && vertices.length > 0) {
        const pts = vertices
          .filter((v: any): v is number[] => Array.isArray(v) && v.length === n)
          .map((v: number[]) => allocationToPoint(layout, v));
        if (pts.length === 0) continue;

        if (n === 2 && pts.length >= 2) {
          const sorted = pts.slice().sort((a, b) => a.x - b.x);
          ctx.strokeStyle = stroke;
          ctx.lineWidth = Math.max(1, lineWidth);
          ctx.beginPath();
          ctx.moveTo(sorted[0]!.x, sorted[0]!.y);
          ctx.lineTo(sorted[sorted.length - 1]!.x, sorted[sorted.length - 1]!.y);
          ctx.stroke();
        } else if (n === 3 && pts.length >= 3) {
          const hull = convexHull(pts);
          if (hull.length >= 3) {
            ctx.fillStyle = fill;
            ctx.strokeStyle = stroke;
            ctx.lineWidth = Math.max(1, lineWidth);
            ctx.beginPath();
            ctx.moveTo(hull[0]!.x, hull[0]!.y);
            for (let i = 1; i < hull.length; i++) ctx.lineTo(hull[i]!.x, hull[i]!.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else {
          // n=4 (or fallback): hull "shadow" + point cloud
          if (pts.length >= 3) {
            const hull = convexHull(pts);
            if (hull.length >= 3) {
              ctx.fillStyle = fill;
              ctx.strokeStyle = stroke;
              ctx.lineWidth = Math.max(1, lineWidth);
              ctx.beginPath();
              ctx.moveTo(hull[0]!.x, hull[0]!.y);
              for (let i = 1; i < hull.length; i++) ctx.lineTo(hull[i]!.x, hull[i]!.y);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
          }
          ctx.fillStyle = ptColor;
          for (const p of pts) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, ptRadius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (Array.isArray(points) && points.length > 0) {
        const pts = points
          .filter((v: any): v is number[] => Array.isArray(v) && v.length === n)
          .map((v: number[]) => allocationToPoint(layout, v));
        if (pts.length === 0) continue;
        ctx.fillStyle = ptColor;
        for (const p of pts) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, ptRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Blocking region overlay (n=3 only). Draw after imputation/core so it stays visible on top.
  if (blockingMask !== undefined && layout.n === 3) {
    const eps = 1e-9;
    const pre = regionFromPrecomputed(spec, blockingMask, n, eps);
    const polyB = pre ?? blockingRegionBarycentricTriangle(spec, blockingMask, eps);
    if (polyB.length >= 3) {
      const polyPts = polyB.map((q) => {
        const b0 = q.x;
        const b1 = q.y;
        return baryToPoint2D(layout, [b0, b1, 1 - b0 - b1]);
      });

      ctx.fillStyle = blockingOverlayFill;
      ctx.strokeStyle = blockingOverlayStroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(polyPts[0]!.x, polyPts[0]!.y);
      for (let i = 1; i < polyPts.length; i++) ctx.lineTo(polyPts[i]!.x, polyPts[i]!.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Solution points (static, optional)
  if (showSolutions && spec.analysis?.solutions) {
    ctx.fillStyle = solutionPointColor;
    for (const [id, sol] of Object.entries(spec.analysis.solutions)) {
      const p = allocationToPoint(layout, sol.allocation);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      hits.push({ kind: "solution", id, point: p, allocation: sol.allocation });
    }
  }

  // Current series point
  if (showSeriesPoint && frame) {
    const p = allocationToPoint(layout, frame.allocation);
    ctx.fillStyle = seriesPointColor;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
    hits.push({ kind: "frame", id: `series.frame@${frame.t}`, point: p, allocation: frame.allocation });

    // Stability overlay for the current point.
    const ex = maxExcess(spec, frame.allocation);
    ctx.fillStyle = fg;
    ctx.font = "12px monospace";
    const coalition = formatCoalition(ex.mask, labels);
    const stable = ex.excess <= 1e-9;
    const line1 = stable ? "stable (in core): max excess <= 0" : `unstable: blocking coalition ${coalition}`;
    const line2 = `max_excess=${ex.excess.toFixed(4)}  v(S)=${ex.vS.toFixed(4)}  x(S)=${ex.xS.toFixed(4)}`;
    ctx.fillText(line1, pad, H - pad + 14);
    ctx.fillText(line2, pad, H - pad + 28);
  }

  if (showPlayerLabels) {
    const font = opts.playerLabelFont ?? "12px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
    const color = opts.playerLabelColor ?? fg;
    const bgLabel = opts.playerLabelBg ?? "rgba(0, 0, 0, 0.35)";
    const border = opts.playerLabelBorder ?? "rgba(255, 255, 255, 0.18)";
    const padding = opts.playerLabelPadding ?? 5;
    const offset = opts.playerLabelOffsetPx ?? 18;

    if (layout.n === 2) {
      const seg: any = layout.simplex;
      if (seg && seg.kind === "segment") {
        drawPlayerLabels2D(ctx, [seg.A, seg.B], labels, { font, color, bg: bgLabel, border, padding, offset });
      }
    } else {
      const simp: any = layout.simplex;
      if (simp && Array.isArray(simp.verts2)) {
        drawPlayerLabels2D(ctx, simp.verts2.slice(0, layout.n), labels, { font, color, bg: bgLabel, border, padding, offset });
      }
    }
  }

  return { hits };
}

