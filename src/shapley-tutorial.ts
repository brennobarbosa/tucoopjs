/** The Shapley value step by step: `drawShapley(element, { v: { A: 1, AB: 3, ABC: 6 } })`. */

import { html, svg } from "./dom.js";
import type { Game, GameSource } from "./game.js";
import { Labels } from "./labels.js";
import type { CommonOptions, Format } from "./panel.js";
import { describeSplit, drawTriangle, namesOf, numberFormat, parseDrawable } from "./panel.js";
import { CORNERS, OUTLINE, isVisible, toPoint } from "./simplex.js";
import type { Arrival } from "./solutions.js";
import { arrivals, average, imputationVertices } from "./solutions.js";
import type { TutorialDrawing } from "./tutorial.js";
import { Tutorial } from "./tutorial.js";

export type ShapleyOptions = CommonOptions & {
  /** Called after every change of the game. */
  onChange?: (state: { game: Game }) => void;
};

/**
 * Shows the Shapley value of a game with 3 players as an average of orders of arrival.
 *
 * The players arrive one at a time, and each one receives what they add. Each arrival is one step.
 *
 * @param target Element of the page, or a CSS selector.
 * @param input The game, such as `{ v: { AB: 60, AC: 40, BC: 20, ABC: 100 } }`.
 * @throws If the element is not found, the game is not valid, or it does not have 3 players.
 */
export function drawShapley(
  target: HTMLElement | string,
  input: GameSource,
  options: ShapleyOptions = {}
): TutorialDrawing {
  return new ShapleyTutorial(target, parseDrawable(input), options);
}

class ShapleyTutorial extends Tutorial {
  private orders: Arrival[] = [];
  private readonly table = html("table", "orders");

  constructor(
    target: HTMLElement | string,
    game: Game,
    private readonly shapleyOptions: ShapleyOptions
  ) {
    super(target, game, shapleyOptions, { stepDuration: 1100, smooth: false });
    const { text, side } = this.panel;
    side.append(html("h3", "", text.orders), this.table);
    this.start();
  }

  protected prepare(game: Game): number {
    this.orders = arrivals(game);
    return this.orders.length * game.players.length;
  }

  protected override notify(): void {
    this.shapleyOptions.onChange?.({ game: this.game });
  }

  protected render(): void {
    const { text, lang } = this.panel;
    const format = numberFormat(this.game, lang);
    const triangle = imputationVertices(this.game);
    this.scene.replaceChildren();
    if (triangle.length > 0) {
      drawTriangle(this.scene, this.game, text, format, triangle);
      this.drawResults(format);
    } else {
      this.scene.append(svg("path", { class: "border", d: OUTLINE }));
    }
    this.explain(format);
    this.renderTable(format);
  }

  /** Orders in which everyone has arrived. */
  private get complete(): Arrival[] {
    return this.orders.slice(0, Math.floor(this.timeline.position / this.game.players.length));
  }

  /** One small point for each complete order, and a large one for their average. */
  private drawResults(format: Format): void {
    if (this.complete.length === 0) return;
    const { text } = this.panel;
    const labels = new Labels(this.scene);
    CORNERS.forEach((corner, i) => labels.reserve({ x: corner.x, y: corner.y + (i === 0 ? -21 : 23) }, 90, 34));
    const mean = average(this.complete.map(({ added }) => added));
    const center = toPoint(this.game, mean);

    for (const { order, added } of this.complete) {
      const point = toPoint(this.game, added);
      if (!isVisible(point)) continue; // a player may add less than they are worth alone
      this.scene.append(svg("path", { class: "border", d: `M${point.x} ${point.y}L${center.x} ${center.y}` }));
      const mark = svg("circle", { cx: point.x, cy: point.y, r: 5, class: "mark order" });
      const names = order.map((i) => this.game.players[i]).join(", ");
      mark.append(svg("title", {}, `${names}: ${describeSplit(this.game, format, added)}`));
      this.scene.append(mark);
      labels.reserve(point, 14);
    }
    const mark = svg("circle", { cx: center.x, cy: center.y, r: 7.5, class: "mark" });
    mark.style.fill = "var(--s1)";
    this.scene.append(mark);
    labels.reserve(center, 20);
    const isFinished = this.complete.length === this.orders.length;
    labels.beside(isFinished ? text.shapley : text.averageSoFar, center);
  }

  /** Says who has just arrived, and what they add. */
  private explain(format: Format): void {
    const { text } = this.panel;
    const { position, last } = this.timeline;
    if (position === 0) {
      this.say(text.arrivalStart);
      return;
    }
    const n = this.game.players.length;
    const index = Math.floor((position - 1) / n);
    const { order, added } = this.orders[index];
    const arrived = order.slice(0, position - index * n);
    const player = arrived.at(-1)!;
    const now = arrived.reduce((mask, i) => mask | (1 << i), 0);
    const before = now & ~(1 << player);

    const name = this.game.players[player];
    const sentences = [
      before === 0
        ? text.arrivesFirst(name, format(added[player]))
        : text.arrives(
            name,
            format(added[player]),
            format(this.game.values[before]),
            format(this.game.values[now]),
            namesOf(this.game, text, now)
          ),
    ];
    if (position === last) sentences.push(text.arrivalEnd);
    else if (arrived.length === n) sentences.push(text.orderDone(index + 1, this.orders.length));
    this.say(sentences.join(" "));
  }

  /** One row for each order, filled in as the players arrive, and the average at the end. */
  private renderTable(format: Format): void {
    const { text } = this.panel;
    const { position } = this.timeline;
    const { players } = this.game;
    const row = (tag: "th" | "td", className: string, cells: string[]) => {
      const element = html("tr", className);
      element.append(...cells.map((cell) => html(tag, "", cell)));
      return element;
    };
    const rows = this.orders.map(({ order, added }, k) => {
      const arrived = position - k * players.length;
      const isCurrent = arrived > 0 && arrived <= players.length;
      const amounts = players.map((_, i) => (order.indexOf(i) < arrived ? format(added[i]) : ""));
      const names = order.map((i) => players[i]).join(", ");
      return row("td", isCurrent ? "current" : arrived <= 0 ? "later" : "", [names, ...amounts]);
    });
    const { complete } = this;
    const mean = complete.length > 0 ? average(complete.map(({ added }) => added)).map(format) : players.map(() => "");
    this.table.replaceChildren(
      row("th", "", [text.order, ...players]),
      ...rows,
      row("td", "total", [complete.length === this.orders.length ? text.shapley : text.average, ...mean])
    );
  }
}
