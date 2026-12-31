/**
 * Module: geom2d
 *
 * Small 2D geometry helpers used by the canvas visualizations.
 * - convexHull(points): monotone chain convex hull (for polygons in 2D)
 */

export type Point2 = { x: number; y: number };

function cross(o: Point2, a: Point2, b: Point2): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/**
 * Computes the convex hull of a set of 2D points (monotone chain).
 *
 * Returns hull points in counter-clockwise order (without repeating the first point at the end).
 * Duplicated points are ignored; collinear input yields the two extreme points.
 */

export function convexHull(points: Point2[]): Point2[] {
  const pts = points
    .slice()
    .sort((p, q) => (p.x === q.x ? p.y - q.y : p.x - q.x))
    .filter((p, i, a) => i === 0 || p.x !== a[i - 1]!.x || p.y !== a[i - 1]!.y);
  if (pts.length <= 2) return pts;

  const lower: Point2[] = [];
  for (const p of pts) {
    while (lower.length >= 2) {
      const a = lower[lower.length - 2]!;
      const b = lower[lower.length - 1]!;
      if (cross(a, b, p) <= 0) lower.pop();
      else break;
    }
    lower.push(p);
  }

  const upper: Point2[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2) {
      const a = upper[upper.length - 2]!;
      const b = upper[upper.length - 1]!;
      if (cross(a, b, p) <= 0) upper.pop();
      else break;
    }
    upper.push(p);
  }

  // Remove last because it's repeated start point.
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

