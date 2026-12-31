/** Page around the drawing: layout, fields with the values and bars of dissatisfaction. */

import { html, svg } from "./dom.js";
import type { Game, GameSource } from "./game.js";
import { bySize, coalitions, members, parseGame, received } from "./game.js";
import type { Complaint } from "./solutions.js";
import { isUnhappy } from "./solutions.js";
import { CORNERS, HEIGHT, OUTLINE, WIDTH } from "./simplex.js";
import { drawingCss, pageCss, palette } from "./style.js";
import type { Lang, Text } from "./text.js";
import { joinNames, texts } from "./text.js";

/** Options that all the drawings accept. */
export type CommonOptions = {
  /** Language of the interface. Default: the language of the page, or English. */
  lang?: Lang;
  /** Colors. Default: "auto", which follows the `color-scheme` of the page. */
  theme?: "auto" | "light" | "dark";
  /** Show the fields that change the game. Default: true. */
  controls?: boolean;
};

/** Smallest and largest value of an axis. */
export type Range = [low: number, high: number];

/** Writes a number with the digits that matter for the game. */
export type Format = (value: number) => string;

/**
 * Prepares the element where the drawing goes, with the figure on the left and a panel on the right.
 *
 * Everything lives in a shadow root, so the styles of the page and of the drawing do not mix.
 *
 * @param height Height of the drawing. Its width is always `WIDTH`.
 */
export function createPanel(target: HTMLElement | string, options: CommonOptions, height = HEIGHT) {
  const host = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (!host) throw new Error(`Element not found: ${String(target)}`);
  const pageLanguage: Lang = document.documentElement.lang.toLowerCase().startsWith("pt") ? "pt" : "en";
  const lang = options.lang ?? pageLanguage;

  const drawing = svg("svg", { viewBox: `0 0 ${WIDTH} ${height}`, role: "group" });
  const figure = html("div", "figure");
  figure.append(drawing);
  const side = html("div", "side");
  const layout = html("div", "root");
  layout.append(figure, side);
  // The layout depends on the width of this element, not of the window.
  const container = html("div", "wrap");
  container.append(layout);

  const style = html("style");
  style.textContent = pageCss(options.theme ?? "auto");
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  root.replaceChildren(style, container);
  return { lang, text: texts[lang], root, layout, figure, side, drawing };
}

/** Reads a game and requires the number of players that the drawing is for. */
export function parseDrawable(input: GameSource, players = 3): Game {
  const game = parseGame(input);
  if (game.players.length !== players) {
    throw new Error(`This drawing is for games with ${players} players (got ${game.players.length})`);
  }
  return game;
}

/** Copies a split given by the person who uses the library, after checking the number of parts and their sum. */
export function checkedSplit(game: Game, x: readonly number[]): number[] {
  const n = game.players.length;
  if (x.length !== n || !x.every(Number.isFinite)) throw new Error(`Invalid split: expected ${n} finite numbers`);
  const total = game.values.at(-1)!;
  const sum = x.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - total) > 1e-6 * Math.max(1, Math.abs(total))) {
    throw new Error(`Invalid split: the parts add up to ${sum}, but the whole group is worth ${total}`);
  }
  return [...x];
}

/** Draws the triangle, with the name of each player and the most they can receive. */
export function drawTriangle(scene: SVGElement, game: Game, text: Text, format: Format, triangle: number[][]): void {
  scene.append(svg("path", { class: "triangle", d: OUTLINE }));
  CORNERS.forEach(({ x, y }, i) => {
    const baseline = i === 0 ? y - 24 : y + 20;
    scene.append(
      svg("text", { x, y: baseline, "text-anchor": "middle", class: "name" }, game.players[i]),
      svg("text", { x, y: baseline + 15, "text-anchor": "middle", class: "sub" }, text.atMost(format(triangle[i][i])))
    );
  });
}

/** Chooses the number of decimal places from the size of the values. */
export function numberFormat(game: Game, lang: Lang): Format {
  const size = Math.max(...game.values.map(Math.abs), 1e-9);
  const digits = Math.max(0, Math.min(12, 3 - Math.floor(Math.log10(size))));
  const smallest = 0.5 * 10 ** -digits;
  const formatter = new Intl.NumberFormat(lang, { maximumFractionDigits: digits });
  // Avoids "-0" for tiny negative numbers.
  return (value) => formatter.format(Math.abs(value) < smallest ? 0 : value);
}

/** What the drawing says about a split: a colored icon and a sentence. */
export class Status {
  readonly element = html("div", "status");
  private readonly icon = html("span", "icon");
  private readonly message = html("span");

  constructor() {
    this.element.setAttribute("aria-live", "polite");
    this.icon.setAttribute("aria-hidden", "true");
    this.element.append(this.icon, this.message);
  }

  say(kind: "good" | "doubt" | "bad", message: string): void {
    this.element.className = `status ${kind}`;
    this.icon.textContent = { good: "✓", doubt: "?", bad: "✕" }[kind];
    // Screen readers read the text again whenever it is set, even if it is the same.
    if (this.message.textContent !== message) this.message.textContent = message;
  }
}

/** One item of a legend: the shape is a class of the style sheet, and the color is one of its variables. */
export type LegendItem = { shape: "" | "area" | "area possible" | "diamond" | "ring"; color: string; name: string };

/** List with the meaning of each mark of the drawing. */
export function createLegend(items: readonly LegendItem[]): HTMLElement {
  const legend = html("ul", "legend");
  for (const { shape, color, name } of items) {
    const key = html("span", `key ${shape}`);
    key.style.background = `var(${color})`;
    const item = html("li");
    item.append(key, name);
    legend.append(item);
  }
  return legend;
}

/** Says who would leave, and why. */
export function describeComplaint(
  game: Game,
  text: Text,
  format: Format,
  { mask, worth, receives }: Complaint
): string {
  const isSingle = members(mask, game.players.length).length === 1;
  return text.unhappy(namesOf(game, text, mask), isSingle, format(worth), format(receives));
}

/** Names of the members of a coalition, as a text. */
export const namesOf = (game: Game, text: Text, mask: number): string =>
  joinNames(
    text,
    members(mask, game.players.length).map((i) => game.players[i])
  );

/** The names and the amounts of a split, as a text. */
export const describeSplit = (game: Game, format: Format, split: readonly number[], separator = ", "): string =>
  game.players.map((player, i) => `${player} ${format(split[i])}`).join(separator);

/** One drawing, or several side by side, as a standalone SVG file. */
export function exportSVG(drawing: SVGSVGElement, ...others: SVGSVGElement[]): string {
  let copy = drawing.cloneNode(true) as SVGSVGElement;
  if (others.length > 0) {
    const { height } = drawing.viewBox.baseVal;
    const all = [drawing, ...others];
    copy = svg("svg", { viewBox: `0 0 ${WIDTH * all.length} ${height}` });
    all.forEach((one, i) => {
      const part = one.cloneNode(true) as SVGSVGElement;
      Object.entries({ x: WIDTH * i, width: WIDTH, height }).forEach(([name, value]) =>
        part.setAttribute(name, String(value))
      );
      copy.append(part);
    });
  }
  const schemes = getComputedStyle(drawing).colorScheme.split(" ");
  // If the page accepts both, the system decides.
  const isDark =
    schemes.includes("dark") && (!schemes.includes("light") || matchMedia("(prefers-color-scheme: dark)").matches);
  copy.prepend(svg("style", {}, `svg{${palette(isDark)}}${drawingCss}`));
  return new XMLSerializer().serializeToString(copy);
}

/** Limits and precision of the fields of a game. */
export type FieldScale = { min: number; max: number; step: number };

export function fieldScale(values: readonly number[]): FieldScale {
  const largest = Math.max(...values.map(Math.abs), 1) * 1.25;
  const step = 10 ** Math.floor(Math.log10(largest) - 1.3);
  return { min: Math.min(0, ...values), max: Math.ceil(largest / step) * step, step };
}

/**
 * Field with the value of one coalition: its names, a slider and a number.
 *
 * `onChange` receives the new value and whether it was typed.
 */
export function valueField(
  names: string,
  value: number,
  { min, max, step }: FieldScale,
  onChange: (value: number, typed: boolean) => void
): HTMLElement[] {
  const slider = html("input");
  Object.assign(slider, { type: "range", min, max, step, value });
  slider.setAttribute("aria-label", names);
  const number = html("input");
  Object.assign(number, { type: "number", step: "any", value });
  number.setAttribute("aria-label", names);

  slider.addEventListener("input", () => {
    number.value = slider.value;
    onChange(slider.valueAsNumber, false);
  });
  number.addEventListener("input", () => {
    if (!Number.isFinite(number.valueAsNumber)) return; // still typing
    slider.value = number.value;
    onChange(number.valueAsNumber, true);
  });
  return [html("span", "names", names), slider, number];
}

/** Fields with the value of every coalition. `onChange` also receives the coalition. */
export function valueFields(
  game: Game,
  text: Text,
  onChange: (mask: number, value: number, typed: boolean) => void
): HTMLElement {
  const scale = fieldScale(game.values);
  const fields = html("div", "values");
  for (const mask of [...coalitions(game), game.values.length - 1].sort(bySize(game))) {
    const change = (value: number, typed: boolean) => onChange(mask, value, typed);
    fields.append(...valueField(namesOf(game, text, mask), game.values[mask], scale, change));
  }
  return fields;
}

/** Smallest and largest dissatisfaction that a coalition can have in the triangle. Always includes zero. */
export function excessRange(game: Game, triangle: number[][]): Range {
  const all = triangle.flatMap((split) => coalitions(game).map((S) => game.values[S] - received(split, S)));
  return [Math.min(0, ...all), Math.max(0, ...all)];
}

/**
 * Horizontal bar between two values, on an axis that marks zero.
 *
 * @param axis Values at the left and at the right end of the axis.
 * @param interval Values that the bar covers.
 * @param kind Class that gives the color of the bar.
 * @param limit Value marked by a line across the bar.
 */
export function excessBar(axis: Range, interval: Range, kind: string, limit?: number): HTMLElement {
  const [low, high] = axis;
  const percent = (value: number) => (100 * (Math.min(high, Math.max(low, value)) - low)) / (high - low || 1);
  const mark = (className: string, from: number, to = from) => {
    const element = html("div", className);
    element.style.left = `${percent(from)}%`;
    if (to !== from) element.style.width = `${percent(to) - percent(from)}%`;
    return element;
  };
  const track = html("div", "track");
  track.append(mark(`bar ${kind}`, ...interval), mark("zero", 0));
  if (limit !== undefined) track.append(mark("limit-line", limit));
  return track;
}

/**
 * Fills a table with what each coalition receives, what it is worth and its dissatisfaction.
 *
 * @param corners Corners of the set of splits, which give the scale of the bars.
 */
export function renderExcesses(
  table: HTMLTableElement,
  game: Game,
  text: Text,
  format: Format,
  list: readonly Complaint[],
  corners: number[][]
): void {
  const axis = excessRange(game, corners);
  const head = html("tr");
  head.append(
    html("th"),
    html("th", "", text.receives),
    html("th", "", text.worth),
    html("th", "wide", text.dissatisfaction)
  );
  const inOrder = [...list].sort((a, b) => bySize(game)(a.mask, b.mask));
  const rows = inOrder.map((complaint) => {
    const { mask, receives, worth, excess } = complaint;
    const kind = isUnhappy(game, complaint) ? "bad" : "";
    const bar = html("div", "excess");
    const interval: Range = excess < 0 ? [excess, 0] : [0, excess];
    bar.append(excessBar(axis, interval, kind), html("span", "", format(excess)));
    const barCell = html("td", "wide");
    barCell.append(bar);
    const row = html("tr", kind);
    row.append(
      html("td", "", namesOf(game, text, mask)),
      html("td", "", format(receives)),
      html("td", "", format(worth)),
      barCell
    );
    return row;
  });
  table.replaceChildren(head, ...rows);
}
