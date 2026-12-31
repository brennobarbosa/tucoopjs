/** Parts shared by the drawings of games with 3 players. */

import type { Game, GameInput } from "./game.js";
import { members, parseGame, received } from "./game.js";
import { sizeThenOrder } from "./nucleolus.js";
import { colors, drawingCss, pageCss } from "./style.js";
import type { Lang, Text } from "./text.js";
import { joinNames, texts } from "./text.js";

export type CommonOptions = {
  /** Language of the interface. Default: the language of the page, or English. */
  lang?: Lang;
  /** Colors. Default: "auto", which follows the system. */
  theme?: "auto" | "light" | "dark";
  /** Show the fields that change the game. Default: true. */
  controls?: boolean;
};

export type Point = { x: number; y: number };

export const WIDTH = 460;
export const HEIGHT = 420;
/** Screen positions of the splits in which one player receives as much as possible. */
export const CORNERS: Point[] = [
  { x: 230, y: 44 },
  { x: 40, y: 373 },
  { x: 420, y: 373 },
];
export const NS = "http://www.w3.org/2000/svg";

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, text?: string) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

export function html<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text?: string) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

export type Box = { x: number; y: number; w: number; h: number };
export const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });
export const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

export function label(scene: SVGElement, text: string, p: Point, taken: Box[]) {
  const w = text.length * 6.9;
  const options = [
    { x: p.x + 12, y: p.y - 8, anchor: "start", tx: p.x + 12, ty: p.y + 4.5 },
    { x: p.x - 12 - w, y: p.y - 8, anchor: "end", tx: p.x - 12, ty: p.y + 4.5 },
    { x: p.x - w / 2, y: p.y - 28, anchor: "middle", tx: p.x, ty: p.y - 14 },
    { x: p.x - w / 2, y: p.y + 12, anchor: "middle", tx: p.x, ty: p.y + 24 },
    { x: p.x + 8, y: p.y - 32, anchor: "start", tx: p.x + 8, ty: p.y - 18 },
    { x: p.x + 8, y: p.y + 16, anchor: "start", tx: p.x + 8, ty: p.y + 28 },
  ];
  const cost = (o: (typeof options)[number]) => {
    const b = box(o.x, o.y, w, 17);
    const out = Math.max(0, -b.x) + Math.max(0, b.x + b.w - WIDTH);
    return out * 100 + taken.reduce((s, other) => s + overlap(b, other), 0);
  };
  const best = options.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  taken.push(box(best.x, best.y, w, 17));
  scene.append(svg("text", { x: best.tx, y: best.ty, "text-anchor": best.anchor, class: "halo" }, text));
}

export function checked(input: GameInput): Game {
  const game = parseGame(input);
  if (game.players.length !== 3) throw new Error(`draw: only games with 3 players can be drawn for now (got ${game.players.length})`);
  return game;
}

export const outline = `M${CORNERS.map((p) => `${p.x} ${p.y}`).join("L")}Z`;

/** Screen position of a split: a weighted average of the corners. */
export function toPoint(game: Game, x: readonly number[]): Point {
  const alone = game.players.map((_, i) => game.values[1 << i]!);
  const rest = game.values.at(-1)! - alone.reduce((a, b) => a + b, 0);
  const w = rest > 1e-12 * Math.abs(game.values.at(-1)!) ? x.map((xi, i) => (xi - alone[i]!) / rest) : x.map(() => 1 / 3);
  return {
    x: w.reduce((s, wi, i) => s + wi * CORNERS[i]!.x, 0),
    y: w.reduce((s, wi, i) => s + wi * CORNERS[i]!.y, 0),
  };
}

export const path = (game: Game, polygon: number[][]) =>
  `${polygon.map((x) => toPoint(game, x)).map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join("")}Z`;

/** Writes the name of each player, and the most they can receive, next to the corners. */
export function drawCorners(scene: SVGElement, game: Game, t: Text, format: (x: number) => string, triangle: number[][]) {
  CORNERS.forEach((p, i) => {
    const y = i === 0 ? p.y - 24 : p.y + 20;
    scene.append(
      svg("text", { x: p.x, y, "text-anchor": "middle", class: "name" }, game.players[i]!),
      svg("text", { x: p.x, y: y + 15, "text-anchor": "middle", class: "sub" }, t.atMost(format(triangle[i]![i]!)))
    );
  });
}

export function numberFormat(game: Game, lang: Lang) {
  const size = Math.max(...game.values.map(Math.abs), 1e-9);
  const digits = Math.max(0, Math.min(12, 3 - Math.floor(Math.log10(size))));
  return (x: number) =>
    (Math.abs(x) < 0.5 * 10 ** -digits ? 0 : x).toLocaleString(lang, { maximumFractionDigits: digits });
}

export const namesOf = (game: Game, t: Text, mask: number) =>
  joinNames(t, members(mask, game.players.length).map((i) => game.players[i]!));

/** Prepares the element: figure on the left, `side` on the right. */
export function mount(target: HTMLElement | string, options: CommonOptions) {
  const host = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (!host) throw new Error(`Element not found: ${String(target)}`);
  const lang: Lang = options.lang ?? (document.documentElement.lang.toLowerCase().startsWith("pt") ? "pt" : "en");
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  const wrap = html("div", "wrap");
  const layout = html("div", options.controls === false ? "root plain" : "root");
  const figure = html("div", "figure");
  const side = html("div", "side");
  const drawing = svg("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: "group" });
  figure.append(drawing);
  layout.append(figure, side);
  wrap.append(layout);
  const style = html("style");
  style.textContent = pageCss(options.theme ?? "auto");
  root.replaceChildren(style, wrap);
  return { lang, t: texts[lang], root, figure, side, drawing };
}

/** The drawing as a standalone SVG file. */
export function exportSVG(drawing: SVGSVGElement, theme: CommonOptions["theme"]): string {
  const copy = drawing.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", NS);
  const isDark = theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  copy.prepend(svg("style", {}, `svg{${isDark ? colors.dark : colors.light}}${drawingCss}`));
  return new XMLSerializer().serializeToString(copy);
}

/** Fields with the value of each coalition. `typed` tells a typed number from a moving slider. */
export function valueFields(game: Game, t: Text, onChange: (mask: number, value: number, typed: boolean) => void) {
  const top = Math.max(...game.values.map(Math.abs), 1) * 1.25;
  const step = 10 ** Math.floor(Math.log10(top) - 1.3);
  const low = Math.min(0, ...game.values);
  const masks = Array.from({ length: game.values.length - 1 }, (_, k) => k + 1).sort(sizeThenOrder(3));
  const fields = html("div", "values");
  fields.replaceChildren(
    ...masks.flatMap((mask) => {
      const name = html("label", "", namesOf(game, t, mask));
      const range = html("input");
      const number = html("input");
      range.type = "range";
      number.type = "number";
      range.min = String(low);
      range.max = String(Math.ceil(top / step) * step);
      range.step = String(step);
      number.step = "any";
      number.id = `v${mask}`;
      name.htmlFor = number.id;
      range.setAttribute("aria-label", namesOf(game, t, mask));
      range.value = number.value = String(game.values[mask]);
      range.addEventListener("input", () => {
        number.value = range.value;
        onChange(mask, range.valueAsNumber, false);
      });
      number.addEventListener("input", () => {
        if (!Number.isFinite(number.valueAsNumber)) return;
        range.value = number.value;
        onChange(mask, number.valueAsNumber, true);
      });
      return [name, range, number];
    })
  );
  return fields;
}

/** Smallest and largest dissatisfaction that any group can have in the triangle. Zero is always included. */
export function excessRange(game: Game, triangle: number[][]): [number, number] {
  const all = triangle.flatMap((x) => game.values.slice(1, -1).map((v, k) => v - received(x, k + 1)));
  return [Math.min(0, ...all), Math.max(0, ...all)];
}

/** Horizontal bar from `from` to `to`, on an axis that covers `range` and marks zero. */
export function excessBar(range: [number, number], from: number, to: number, kind: string, limit?: number) {
  const size = range[1] - range[0] || 1;
  const at = (v: number) => (100 * (Math.min(range[1], Math.max(range[0], v)) - range[0])) / size;
  const track = html("div", "track");
  const bar = html("div", `bar ${kind}`);
  bar.style.left = `${at(Math.min(from, to))}%`;
  bar.style.width = `${Math.abs(at(to) - at(from))}%`;
  const zero = html("div", "zero");
  zero.style.left = `${at(0)}%`;
  track.append(bar, zero);
  if (limit !== undefined) {
    const line = html("div", "limit-line");
    line.style.left = `${at(limit)}%`;
    track.append(line);
  }
  return track;
}
