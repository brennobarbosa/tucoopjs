/** Page around the drawing: layout, fields with the values and bars of dissatisfaction. */

import { html, svg } from "./dom.js";
import type { Game, GameInput } from "./game.js";
import { bySize, coalitions, members, parseGame, received } from "./game.js";
import { CORNERS, HEIGHT, OUTLINE, WIDTH } from "./simplex.js";
import { colors, drawingCss, pageCss } from "./style.js";
import type { Lang, Text } from "./text.js";
import { joinNames, texts } from "./text.js";

/** Options that all the drawings accept. */
export type CommonOptions = {
  /** Language of the interface. Default: the language of the page, or English. */
  lang?: Lang;
  /** Colors. Default: "auto", which follows the system. */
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
 */
export function createPanel(target: HTMLElement | string, options: CommonOptions) {
  const host = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (!host) throw new Error(`Element not found: ${String(target)}`);
  const pageLanguage: Lang = document.documentElement.lang.toLowerCase().startsWith("pt") ? "pt" : "en";
  const lang = options.lang ?? pageLanguage;

  const drawing = svg("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: "group" });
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
  return { lang, text: texts[lang], root, figure, side, drawing };
}

/** Reads a game and requires 3 players. */
export function parseDrawable(input: GameInput): Game {
  const game = parseGame(input);
  if (game.players.length !== 3) {
    throw new Error(`Only games with 3 players can be drawn for now (got ${game.players.length})`);
  }
  return game;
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

/** Names of the members of a coalition, as a text. */
export const namesOf = (game: Game, text: Text, mask: number): string =>
  joinNames(
    text,
    members(mask, game.players.length).map((i) => game.players[i])
  );

/** The names and the amounts of a split, as a text. */
export const describeSplit = (game: Game, format: Format, split: readonly number[], separator = ", "): string =>
  game.players.map((player, i) => `${player} ${format(split[i])}`).join(separator);

/** The drawing as a standalone SVG file. */
export function exportSVG(drawing: SVGSVGElement, theme: CommonOptions["theme"]): string {
  const copy = drawing.cloneNode(true) as SVGSVGElement;
  const systemIsDark = matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = theme === "dark" || (theme !== "light" && systemIsDark);
  copy.prepend(svg("style", {}, `svg{${isDark ? colors.dark : colors.light}}${drawingCss}`));
  return new XMLSerializer().serializeToString(copy);
}

/**
 * Fields with the value of each coalition: a slider and a number.
 *
 * `onChange` receives the coalition, the new value and whether it was typed.
 */
export function valueFields(
  game: Game,
  text: Text,
  onChange: (mask: number, value: number, typed: boolean) => void
): HTMLElement {
  const largest = Math.max(...game.values.map(Math.abs), 1) * 1.25;
  const step = 10 ** Math.floor(Math.log10(largest) - 1.3);
  const min = Math.min(0, ...game.values);
  const max = Math.ceil(largest / step) * step;

  const fields = html("div", "values");
  for (const mask of [...coalitions(game), game.values.length - 1].sort(bySize(game))) {
    const names = namesOf(game, text, mask);
    const slider = html("input");
    Object.assign(slider, { type: "range", min, max, step, value: game.values[mask] });
    slider.setAttribute("aria-label", names);
    const number = html("input");
    Object.assign(number, { type: "number", step: "any", id: `value-${mask}`, value: game.values[mask] });
    const label = html("label", "", names);
    label.htmlFor = number.id;

    slider.addEventListener("input", () => {
      number.value = slider.value;
      onChange(mask, slider.valueAsNumber, false);
    });
    number.addEventListener("input", () => {
      if (!Number.isFinite(number.valueAsNumber)) return; // still typing
      slider.value = number.value;
      onChange(mask, number.valueAsNumber, true);
    });
    fields.append(label, slider, number);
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
