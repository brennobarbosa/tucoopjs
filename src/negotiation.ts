/** Agreements between two players: `drawNegotiation(element, { v: { A: 40, B: 20, AB: 100 } })`. */

import { button, html, svg } from "./dom.js";
import type { Game, GameSource } from "./game.js";
import { parseGame, withValue } from "./game.js";
import { DraggablePoint } from "./handle.js";
import type { CommonOptions, Format } from "./panel.js";
import {
  Status,
  createLegend,
  createPanel,
  describeComplaint,
  describeSplit,
  exportSVG,
  numberFormat,
  valueFields,
} from "./panel.js";
import { complaints, equalSurplus, isUnhappy, tolerance } from "./solutions.js";

export type NegotiationOptions = CommonOptions & {
  /** First split shown. Default: the gain of the agreement divided equally. */
  allocation?: number[];
  /** Called after every change of the game or of the split. */
  onChange?: (state: { game: Game; allocation: number[] }) => void;
};

export type NegotiationDrawing = {
  readonly game: Game;
  /** What each player receives in the split on the screen. */
  readonly allocation: number[];
  setGame(game: GameSource): void;
  /** Moves the point. The amounts must add up to the value of the agreement. */
  setAllocation(allocation: number[]): void;
  /** The drawing as an SVG file. */
  toSVG(): string;
  /** Removes the drawing from the page. */
  destroy(): void;
};

/**
 * Shows the agreements between two players in the terms of negotiation courses.
 *
 * What a player is worth alone is their BATNA, the best alternative to a negotiated agreement. The
 * splits that give both at least that are the ZOPA, the zone of possible agreement. It is the core of
 * the game, and the middle of it is at the same time the Shapley value and the nucleolus.
 *
 * @param target Element of the page, or a CSS selector.
 * @param input The game, such as `{ v: { A: 40, B: 20, AB: 100 } }`.
 * @throws If the element is not found, the game is not valid, or it does not have 2 players.
 */
export function drawNegotiation(
  target: HTMLElement | string,
  input: GameSource,
  options: NegotiationOptions = {}
): NegotiationDrawing {
  return new Negotiation(target, parseNegotiation(input), options);
}

function parseNegotiation(input: GameSource): Game {
  const game = parseGame(input);
  if (game.players.length !== 2) throw new Error(`drawNegotiation: expected 2 players (got ${game.players.length})`);
  return game;
}

function checkedSplit(game: Game, split: readonly number[]): number[] {
  const together = game.values[BOTH];
  const isValid =
    split.length === 2 &&
    split.every(Number.isFinite) &&
    Math.abs(split[0] + split[1] - together) <= 1e-6 * Math.max(1, Math.abs(together));
  if (!isValid) throw new Error(`Invalid allocation: expected 2 numbers that add up to ${together}`);
  return [...split];
}

const [FIRST, SECOND, BOTH] = [0b01, 0b10, 0b11];

/** Measures of the drawing, in its own units. */
const HEIGHT = 170;
const BAR = { left: 24, right: 436, top: 54, bottom: 98 };

class Negotiation implements NegotiationDrawing {
  private readonly panel;
  private readonly scene = svg("g");
  private readonly handle: DraggablePoint;
  private readonly status = new Status();
  private readonly fields = html("div");
  private readonly table = html("table");
  private initial: Game;
  private split: number[];

  constructor(
    element: HTMLElement | string,
    private current: Game,
    private readonly options: NegotiationOptions
  ) {
    this.initial = current;
    this.split = options.allocation ? checkedSplit(current, options.allocation) : equalSurplus(current);
    this.panel = createPanel(element, options, HEIGHT);
    this.handle = new DraggablePoint(this.panel.drawing, this.panel.text.yours, ({ x }) => this.move(this.amountAt(x)));
    this.buildPage();
    this.buildFields();
    this.render();
  }

  get game(): Game {
    return this.current;
  }

  get allocation(): number[] {
    return [...this.split];
  }

  setGame(input: GameSource): void {
    this.initial = parseNegotiation(input);
    this.restart();
  }

  setAllocation(allocation: number[]): void {
    this.move(checkedSplit(this.current, allocation)[0]);
  }

  toSVG(): string {
    return exportSVG(this.panel.drawing);
  }

  destroy(): void {
    this.panel.root.replaceChildren();
  }

  // ---- page ----

  private buildPage(): void {
    const { text, figure, side, drawing, layout } = this.panel;
    drawing.append(this.scene, this.handle.element);
    const legend = createLegend([
      { shape: "area", color: "--core", name: text.zopa },
      { shape: "diamond", color: "--s2", name: text.halfGain },
      { shape: "ring", color: "--ink", name: text.yours },
    ]);
    figure.append(legend, this.status.element);
    if (this.options.controls === false) {
      side.remove();
      layout.classList.add("plain");
      return;
    }
    side.append(
      html("h3", "", text.values),
      this.fields,
      html("p", "hint", text.batnaHint),
      html("h3", "", text.split),
      this.table,
      html("p", "hint", text.drag),
      button(text.reset, () => this.restart())
    );
  }

  private buildFields(): void {
    this.fields.replaceChildren(
      valueFields(this.current, this.panel.text, (mask, value) => {
        this.current = withValue(this.current, mask, value);
        this.move(this.split[0]);
      })
    );
  }

  // ---- position on the bar ----

  /** What the first player receives at each end of the bar. The alternatives are always on it. */
  private get axis(): { low: number; high: number } {
    const { values } = this.current;
    const marks = [0, values[BOTH], values[FIRST], values[BOTH] - values[SECOND]];
    return { low: Math.min(...marks), high: Math.max(...marks) };
  }

  /** Horizontal position of the split in which the first player receives `amount`. */
  private positionOf(amount: number): number {
    const { low, high } = this.axis;
    return BAR.left + ((amount - low) / (high - low || 1)) * (BAR.right - BAR.left);
  }

  private amountAt(x: number): number {
    const { low, high } = this.axis;
    return low + ((x - BAR.left) / (BAR.right - BAR.left)) * (high - low);
  }

  // ---- drawing ----

  private render(): void {
    const { text, lang } = this.panel;
    const { players, values } = this.current;
    const format = numberFormat(this.current, lang);
    /** Least and most that the first player can receive so that both prefer the agreement. */
    const [least, most] = [values[FIRST], values[BOTH] - values[SECOND]];
    const hasZone = most - least >= -tolerance(this.current);

    this.scene.replaceChildren(this.area("triangle", BAR.left, BAR.right));
    this.scene.append(this.area("zone", BAR.left, this.positionOf(least)));
    this.scene.append(this.area("zone", this.positionOf(most), BAR.right));
    if (hasZone) {
      this.scene.append(this.area("core", this.positionOf(least), this.positionOf(most)));
      this.drawHalfGain(format);
    }
    this.drawAlternative(least, text.batna(players[0], format(values[FIRST])), "above");
    this.drawAlternative(most, text.batna(players[1], format(values[SECOND])), "below");
    this.scene.append(
      svg("text", { x: BAR.left, y: HEIGHT - 12, class: "sub" }, text.getsAll(players[1])),
      svg("text", { x: BAR.right, y: HEIGHT - 12, class: "sub", "text-anchor": "end" }, text.getsAll(players[0]))
    );

    const position = { x: this.positionOf(this.split[0]), y: (BAR.top + BAR.bottom) / 2 };
    this.handle.show(position, describeSplit(this.current, format, this.split));
    this.explain(hasZone, format);
    this.renderTable(format);
  }

  private area(className: string, from: number, to: number): SVGElement {
    const { top, bottom } = BAR;
    return svg("rect", { class: className, x: from, y: top, width: Math.max(0, to - from), height: bottom - top });
  }

  /** Line where a player starts to prefer the agreement, with the name of the alternative. */
  private drawAlternative(amount: number, name: string, side: "above" | "below"): void {
    const x = this.positionOf(amount);
    const [end, baseline] = side === "above" ? [BAR.top - 10, BAR.top - 18] : [BAR.bottom + 10, BAR.bottom + 26];
    const start = side === "above" ? BAR.bottom : BAR.top;
    // Near the ends, the text goes towards the middle.
    const third = (BAR.right - BAR.left) / 3;
    const anchor = x < BAR.left + third ? "start" : x > BAR.right - third ? "end" : "middle";
    this.scene.append(
      svg("path", { class: "border", d: `M${x} ${start}V${end}` }),
      svg("text", { x, y: baseline, "text-anchor": anchor }, name)
    );
  }

  private drawHalfGain(format: Format): void {
    const split = equalSurplus(this.current);
    const x = this.positionOf(split[0]);
    const y = (BAR.top + BAR.bottom) / 2;
    const mark = svg("rect", { x: x - 5.5, y: y - 5.5, width: 11, height: 11, rx: 1.5, class: "mark" });
    mark.setAttribute("transform", `rotate(45 ${x} ${y})`);
    mark.style.fill = "var(--s2)";
    mark.append(svg("title", {}, `${this.panel.text.halfGain}: ${describeSplit(this.current, format, split)}`));
    this.scene.append(mark);
  }

  private explain(hasZone: boolean, format: Format): void {
    const { text } = this.panel;
    const { values } = this.current;
    const [worst] = complaints(this.current, this.split);
    if (!hasZone) this.status.say("bad", text.noZopa(format(values[BOTH]), format(values[FIRST] + values[SECOND])));
    else if (isUnhappy(this.current, worst))
      this.status.say("bad", describeComplaint(this.current, text, format, worst));
    else this.status.say("good", text.inZopa);
  }

  private renderTable(format: Format): void {
    const { text } = this.panel;
    const { players, values } = this.current;
    const row = (tag: "td" | "th", cells: string[]) => {
      const element = html("tr");
      element.append(...cells.map((cell) => html(tag, "", cell)));
      return element;
    };
    const rows = players.map((player, i) => {
      const alone = values[1 << i];
      return row("td", [player, format(this.split[i]), format(alone), format(this.split[i] - alone)]);
    });
    this.table.replaceChildren(row("th", ["", text.receives, "BATNA", text.gain]), ...rows);
  }

  // ---- changes ----

  /** Gives `amount` to the first player, or as close to it as the bar allows. */
  private move(amount: number): void {
    const { low, high } = this.axis;
    const first = Math.min(high, Math.max(low, amount));
    this.split = [first, this.current.values[BOTH] - first];
    this.render();
    this.options.onChange?.({ game: this.current, allocation: this.allocation });
  }

  private restart(): void {
    this.current = this.initial;
    this.buildFields();
    this.move(equalSurplus(this.current)[0]);
  }
}
