/** Interactive drawing of a game: `draw(element, { v: { A: 1, AB: 3, ABC: 6 } })`. */

import type { Animation } from "./animation.js";
import { animate, prefersStillness } from "./animation.js";
import { button, html, svg } from "./dom.js";
import type { Game, GameInput } from "./game.js";
import { bySize, members, received, withValue } from "./game.js";
import { Labels } from "./labels.js";
import type { CommonOptions, Format, Range } from "./panel.js";
import {
  createPanel,
  describeSplit,
  drawTriangle,
  excessBar,
  excessRange,
  exportSVG,
  namesOf,
  numberFormat,
  parseDrawable,
  valueFields,
} from "./panel.js";
import type { Point } from "./simplex.js";
import { HEIGHT, OUTLINE, WIDTH, fromWeights, isVisible, toPath, toPoint, toSplit, toWeights } from "./simplex.js";
import type { Complaint } from "./solutions.js";
import {
  clip,
  complaints,
  corePolygon,
  equalSurplus,
  imputationVertices,
  isUnhappy,
  shapley,
  tolerance,
} from "./solutions.js";

export type DrawOptions = CommonOptions & {
  /** Initial split. Default: the Shapley value. */
  allocation?: number[];
  /** Called after every change of the game or of the split. */
  onChange?: (state: { game: Game; allocation: number[] }) => void;
};

/** A drawing on the page. */
export type Drawing = {
  readonly game: Game;
  readonly allocation: number[];
  /** Shows another game. */
  setGame(game: GameInput): void;
  /** Moves the point. The amounts must add up to what the whole group is worth. */
  setAllocation(x: number[]): void;
  /** The current drawing as a standalone SVG file. */
  toSVG(): string;
  /** Removes the drawing from the page. */
  destroy(): void;
};

/**
 * Draws a game with 3 players: the core, some solutions and a split that can be dragged.
 *
 * The text and the bars show which groups are dissatisfied with the split. The fields change the
 * game, and the drawing follows.
 *
 * @param target Element of the page, or a CSS selector.
 * @param input The game, such as `{ v: { AB: 60, AC: 40, BC: 20, ABC: 100 } }`.
 * @throws If the element is not found, the game is not valid, or it does not have 3 players.
 *
 * @example
 * const drawing = draw("#game", { v: { AB: 60, AC: 40, BC: 20, ABC: 100 } });
 * drawing.setAllocation([50, 30, 20]);
 */
export function draw(target: HTMLElement | string, input: GameInput, options: DrawOptions = {}): Drawing {
  return new Explorer(target, parseDrawable(input), options);
}

const TRANSITION = 350; // milliseconds

class Explorer implements Drawing {
  private readonly panel;
  private readonly scene = svg("g");
  private readonly handle: SVGGElement;
  private readonly status = html("div", "status");
  private readonly icon = html("span", "icon");
  private readonly message = html("span");
  private readonly fields = html("div");
  private readonly table = html("table");

  private initial: Game;
  private split: number[];
  /** The game on the screen. It differs from `target` only during a transition. */
  private shown: Game;
  private transition: Animation | null = null;

  constructor(
    element: HTMLElement | string,
    private target: Game,
    private readonly options: DrawOptions
  ) {
    this.split = options.allocation ? checkedSplit(target, options.allocation) : shapley(target);
    this.initial = this.shown = target;
    this.panel = createPanel(element, options);
    this.handle = this.createHandle();
    this.buildPage();
    this.listenToPointer();
    this.buildFields();
    this.render();
  }

  get game(): Game {
    return this.target;
  }

  get allocation(): number[] {
    return [...this.split];
  }

  setGame(input: GameInput): void {
    const game = parseDrawable(input);
    const samePlayers = game.players.every((player, i) => player === this.target.players[i]);
    this.initial = game;
    if (samePlayers) this.changeGame(game, true);
    else this.restart(game);
    this.buildFields();
  }

  setAllocation(x: number[]): void {
    const split = checkedSplit(this.target, x);
    this.transition?.cancel();
    this.shown = this.target;
    this.move(split);
  }

  toSVG(): string {
    return exportSVG(this.panel.drawing, this.options.theme);
  }

  destroy(): void {
    this.transition?.cancel();
    this.panel.root.replaceChildren();
  }

  // ---- page ----

  private buildPage(): void {
    const { text, figure, side, drawing } = this.panel;
    drawing.append(this.scene, this.handle);

    this.status.setAttribute("aria-live", "polite");
    this.icon.setAttribute("aria-hidden", "true");
    this.status.append(this.icon, this.message);
    figure.append(this.createLegend(), this.status);

    if (this.options.controls === false) {
      side.remove();
      this.panel.root.querySelector(".root")?.classList.add("plain");
      return;
    }
    const reset = button(text.reset, () => {
      this.restart(this.initial);
      this.buildFields();
    });
    side.append(
      html("h3", "", text.values),
      this.fields,
      html("h3", "", text.split),
      this.table,
      html("p", "hint", text.drag),
      reset
    );
  }

  private createHandle(): SVGGElement {
    const handle = svg("g", { class: "handle", tabindex: 0, role: "slider", "aria-label": this.panel.text.yours });
    handle.append(
      svg("circle", { r: 22, fill: "transparent" }), // larger area to touch
      svg("circle", { r: 16, class: "ring" }),
      svg("circle", { r: 10.5, class: "rim" }),
      svg("circle", { r: 10.5, class: "knob" })
    );
    handle.addEventListener("keydown", (event) => this.moveWithKeyboard(event));
    return handle;
  }

  private createLegend(): HTMLElement {
    const { text } = this.panel;
    const items = [
      { shape: "area", color: "--core", name: text.core },
      { shape: "", color: "--s1", name: text.shapley },
      { shape: "diamond", color: "--s2", name: text.equalSurplus },
      { shape: "ring", color: "--ink", name: text.yours },
    ];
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

  private buildFields(): void {
    this.fields.replaceChildren(
      valueFields(this.target, this.panel.text, (mask, value, typed) =>
        this.changeGame(withValue(this.target, mask, value), typed)
      )
    );
  }

  // ---- drawing ----

  private render(): void {
    const { text, lang } = this.panel;
    const triangle = imputationVertices(this.shown);
    const isPossible = triangle.length > 0;
    this.scene.replaceChildren();
    this.handle.style.display = isPossible ? "" : "none";
    if (!isPossible) {
      this.scene.append(svg("path", { class: "border", d: OUTLINE }));
      this.table.replaceChildren();
      this.say(false, text.noSplit);
      return;
    }

    const format = numberFormat(this.target, lang);
    const list = complaints(this.shown, this.split);
    const worst = isUnhappy(this.shown, list[0]) ? list[0] : null;
    const core = corePolygon(this.shown);
    const zone = worst ? this.unhappyZone(triangle, worst) : [];

    drawTriangle(this.scene, this.shown, text, format, triangle);
    if (core.length > 0) this.scene.append(svg("path", { class: "core", d: toPath(this.shown, core) }));
    if (zone.length > 2) this.scene.append(svg("path", { class: "zone", d: toPath(this.shown, zone) }));
    this.drawLimitsOfPairs(triangle);

    const labels = new Labels(this.scene);
    const position = toPoint(this.shown, this.split);
    labels.reserve(position, 28);
    this.drawSolutions(labels, format);
    if (worst) labels.centeredIfFree(text.zone(namesOf(this.shown, text, worst.mask)), this.centerOf(zone));

    this.handle.setAttribute("transform", `translate(${position.x} ${position.y})`);
    this.handle.setAttribute("aria-valuetext", describeSplit(this.shown, format, this.split));
    this.explain(worst, core.length === 0, format);
    this.renderTable(list, excessRange(this.shown, triangle), format);
  }

  /** The splits in which a coalition would leave. */
  private unhappyZone(triangle: number[][], { mask, worth }: Complaint): number[][] {
    return clip(triangle, (split) => worth - received(split, mask), 0);
  }

  private centerOf(zone: number[][]): Point {
    const points = zone.map((split) => toPoint(this.shown, split));
    return {
      x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
      y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
    };
  }

  /** Dashed lines where each pair starts to be satisfied. */
  private drawLimitsOfPairs(triangle: number[][]): void {
    const margin = tolerance(this.shown);
    for (const pair of [0b011, 0b101, 0b110]) {
      const surplus = (split: number[]) => received(split, pair) - this.shown.values[pair];
      const ends = clip(triangle, surplus, 0).filter((split) => Math.abs(surplus(split)) <= margin);
      if (ends.length === 2) this.scene.append(svg("path", { class: "border", d: toPath(this.shown, ends) }));
    }
  }

  private drawSolutions(labels: Labels, format: Format): void {
    const { text } = this.panel;
    const solutions = [
      { name: text.equalSurplus, split: equalSurplus(this.shown), color: "--s2", isDiamond: true },
      { name: text.shapley, split: shapley(this.shown), color: "--s1", isDiamond: false },
    ]
      .map((solution) => ({ ...solution, point: toPoint(this.shown, solution.split) }))
      .filter(({ point }) => isVisible(point));

    for (const { point } of solutions) labels.reserve(point, 16);
    for (const { name, split, color, isDiamond, point } of solutions) {
      const { x, y } = point;
      const mark = isDiamond
        ? svg("rect", { x: x - 5.5, y: y - 5.5, width: 11, height: 11, rx: 1.5, transform: `rotate(45 ${x} ${y})` })
        : svg("circle", { cx: x, cy: y, r: 6.5 });
      mark.setAttribute("class", "mark");
      mark.style.fill = `var(${color})`;
      mark.append(svg("title", {}, `${name}: ${describeSplit(this.shown, format, split)}`));
      this.scene.append(mark);
      labels.beside(name, point);
    }
  }

  /** Says whether some coalition would leave, and why. */
  private explain(worst: Complaint | null, coreIsEmpty: boolean, format: Format): void {
    const { text } = this.panel;
    if (!worst) {
      this.say(true, text.stable);
      return;
    }
    const isSingle = members(worst.mask, 3).length === 1;
    const who = namesOf(this.shown, text, worst.mask);
    const reason = text.unhappy(who, isSingle, format(worst.worth), format(worst.receives));
    this.say(false, coreIsEmpty ? `${reason} ${text.emptyCore}` : reason);
  }

  private say(isGood: boolean, message: string): void {
    this.status.classList.toggle("bad", !isGood);
    this.icon.textContent = isGood ? "✓" : "✕";
    // Screen readers read the text again whenever it is set, even if it is the same.
    if (this.message.textContent !== message) this.message.textContent = message;
  }

  private renderTable(list: Complaint[], axis: Range, format: Format): void {
    const { text } = this.panel;
    const head = html("tr");
    head.append(
      html("th"),
      html("th", "", text.receives),
      html("th", "", text.worth),
      html("th", "wide", text.dissatisfaction)
    );
    const inOrder = [...list].sort((a, b) => bySize(this.shown)(a.mask, b.mask));
    const rows = inOrder.map((complaint) => {
      const { mask, receives, worth, excess } = complaint;
      const kind = isUnhappy(this.shown, complaint) ? "bad" : "";
      const bar = html("div", "excess");
      const interval: Range = excess < 0 ? [excess, 0] : [0, excess];
      bar.append(excessBar(axis, interval, kind), html("span", "", format(excess)));
      const barCell = html("td", "wide");
      barCell.append(bar);
      const row = html("tr", kind);
      row.append(
        html("td", "", namesOf(this.shown, text, mask)),
        html("td", "", format(receives)),
        html("td", "", format(worth)),
        barCell
      );
      return row;
    });
    this.table.replaceChildren(head, ...rows);
  }

  // ---- changes ----

  private notify(): void {
    this.options.onChange?.({ game: this.target, allocation: this.allocation });
  }

  private move(split: number[]): void {
    this.split = split;
    this.render();
    this.notify();
  }

  /** Shows a game with the split at the Shapley value. */
  private restart(game: Game): void {
    this.transition?.cancel();
    this.target = this.shown = game;
    this.move(shapley(game));
  }

  /** Moves to another game, keeping the split at the same place of the triangle. */
  private changeGame(next: Game, smooth: boolean): void {
    this.transition?.cancel();
    const from = this.shown;
    const weights = toWeights(from, this.split);
    this.target = next;

    const show = (game: Game) => {
      this.shown = game;
      this.split = fromWeights(game, weights);
    };
    if (!smooth || prefersStillness()) {
      show(next);
      this.render();
      this.notify();
      return;
    }
    this.transition = animate(TRANSITION, (progress) => {
      show(progress === 1 ? next : interpolate(from, next, 1 - (1 - progress) ** 3));
      this.render();
      if (progress === 1) this.notify();
    });
  }

  // ---- pointer and keyboard ----

  private listenToPointer(): void {
    const { drawing } = this.panel;
    const moveTo = (event: PointerEvent) => {
      const area = drawing.getBoundingClientRect();
      const x = ((event.clientX - area.left) / area.width) * WIDTH;
      const y = ((event.clientY - area.top) / area.height) * HEIGHT;
      this.move(toSplit(this.shown, { x, y }));
    };
    let isDragging = false;
    drawing.addEventListener("pointerdown", (event) => {
      if (this.handle.style.display === "none") return;
      isDragging = true;
      drawing.setPointerCapture(event.pointerId);
      this.handle.focus({ preventScroll: true });
      moveTo(event);
      event.preventDefault();
    });
    drawing.addEventListener("pointermove", (event) => {
      if (isDragging) moveTo(event);
    });
    const stopDragging = () => {
      isDragging = false;
    };
    drawing.addEventListener("pointerup", stopDragging);
    drawing.addEventListener("pointercancel", stopDragging);
  }

  /** The arrow keys move the point, and with Shift it goes faster. */
  private moveWithKeyboard(event: KeyboardEvent): void {
    const directions: Record<string, Point> = {
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const distance = event.shiftKey ? 20 : 4;
    const { x, y } = toPoint(this.shown, this.split);
    this.move(toSplit(this.shown, { x: x + distance * direction.x, y: y + distance * direction.y }));
  }
}

/** A game between two others. */
const interpolate = (from: Game, to: Game, progress: number): Game => ({
  players: to.players,
  values: to.values.map((value, S) => from.values[S] + progress * (value - from.values[S])),
});

function checkedSplit(game: Game, x: readonly number[]): number[] {
  if (x.length !== 3 || !x.every(Number.isFinite)) throw new Error("Invalid split: expected 3 finite numbers");
  const total = game.values.at(-1)!;
  const sum = x.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - total) > 1e-6 * Math.max(1, Math.abs(total))) {
    throw new Error(`Invalid split: the parts add up to ${sum}, but the whole group is worth ${total}`);
  }
  return [...x];
}
