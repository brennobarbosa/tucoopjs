/** Placement of texts in the drawing, without covering what is already there. */

import { svg } from "./dom.js";
import type { Point } from "./simplex.js";
import { WIDTH } from "./simplex.js";

type Box = { x: number; y: number; width: number; height: number };

/** Average width of a character, close enough to choose a place. */
const CHARACTER_WIDTH = 6.9;
const LINE_HEIGHT = 17;

function overlap(a: Box, b: Box): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return Math.max(0, width) * Math.max(0, height);
}

/** Writes labels in a drawing and remembers which places are taken. */
export class Labels {
  private readonly taken: Box[] = [];

  constructor(private readonly scene: SVGElement) {}

  /** Keeps labels away from a rectangle centered at a point. */
  reserve({ x, y }: Point, width: number, height = width): void {
    this.taken.push({ x: x - width / 2, y: y - height / 2, width, height });
  }

  /** Writes a text next to a point, on the side with the most room. */
  beside(text: string, { x, y }: Point): void {
    const width = text.length * CHARACTER_WIDTH;
    // Offsets of the text from the point, in order of preference.
    const places = [
      { anchor: "start", dx: 12, dy: 4.5 },
      { anchor: "end", dx: -12, dy: 4.5 },
      { anchor: "middle", dx: 0, dy: -14 },
      { anchor: "middle", dx: 0, dy: 24 },
      { anchor: "start", dx: 8, dy: -18 },
      { anchor: "start", dx: 8, dy: 28 },
    ].map(({ anchor, dx, dy }) => {
      const start = { start: 0, middle: width / 2, end: width }[anchor]!;
      const box: Box = { x: x + dx - start, y: y + dy - 12.5, width, height: LINE_HEIGHT };
      const outside = Math.max(0, -box.x) + Math.max(0, box.x + width - WIDTH);
      const covered = this.taken.reduce((sum, other) => sum + overlap(box, other), 0);
      return { anchor, dx, dy, box, cost: 100 * outside + covered };
    });
    const best = places.reduce((a, b) => (b.cost < a.cost ? b : a));
    this.taken.push(best.box);
    this.write(text, { x: x + best.dx, y: y + best.dy }, best.anchor);
  }

  /** Writes a text centered at a point, only if there is room. */
  centeredIfFree(text: string, { x, y }: Point): void {
    const width = text.length * CHARACTER_WIDTH;
    const box: Box = { x: x - width / 2, y: y - 9, width, height: 18 };
    if (this.taken.every((other) => overlap(box, other) === 0)) this.write(text, { x, y: y + 4 }, "middle");
  }

  private write(text: string, { x, y }: Point, anchor: string): void {
    this.scene.append(svg("text", { x, y, "text-anchor": anchor, class: "halo" }, text));
  }
}
