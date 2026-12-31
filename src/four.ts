/** Interactive drawing of a game with 4 players: the solid with every split, and a cut of it. */

import type { Animation } from "./animation.js";
import { animate, prefersStillness } from "./animation.js";
import { button, html, svg } from "./dom.js";
import type { Game, GameSource } from "./game.js";
import { received, withValue } from "./game.js";
import { DraggablePoint } from "./handle.js";
import { Labels } from "./labels.js";
import type { CommonOptions, Format } from "./panel.js";
import {
  Status,
  checkedSplit,
  createLegend,
  createPanel,
  describeComplaint,
  describeSplit,
  drawTriangle,
  exportSVG,
  namesOf,
  numberFormat,
  parseDrawable,
  renderExcesses,
  valueFields,
} from "./panel.js";
import type { Point } from "./simplex.js";
import { HEIGHT, OUTLINE, WIDTH, fromWeights, toPath, toPoint, toSplit, toWeights } from "./simplex.js";
import type { Complaint } from "./solutions.js";
import { clip, complaints, imputationVertices, isUnhappy, shapley, tolerance } from "./solutions.js";
import type { Cut, Face, Pose } from "./tetrahedron.js";
import {
  besideCorner,
  coreFaces,
  cutAt,
  cutOf,
  facing,
  project,
  remainingGame,
  spin,
  turnTo,
  uprightPose,
  withFixed,
} from "./tetrahedron.js";

export type FourOptions = CommonOptions & {
  /** Initial split. Default: the Shapley value. */
  allocation?: number[];
  /** Name of the player whose amount is fixed at the start. Default: the last one. */
  fixed?: string;
  /** Called after every change of the game, of the split or of the player whose amount is fixed. */
  onChange?: (state: { game: Game; allocation: number[]; fixed: string }) => void;
};

/** A drawing of a game with 4 players. */
export type FourDrawing = {
  readonly game: Game;
  readonly allocation: number[];
  /** Name of the player at the top of the solid, whose amount is fixed. */
  readonly fixed: string;
  /** Shows another game. */
  setGame(game: GameSource): void;
  /** Moves the point. The amounts must add up to what the whole group is worth. */
  setAllocation(x: number[]): void;
  /** Turns the solid to bring another player to the top. */
  setFixed(player: string): void;
  /** The solid and the cut, side by side, as a standalone SVG file. */
  toSVG(): string;
  /** Removes the drawing from the page. */
  destroy(): void;
};

/**
 * Draws a game with 4 players.
 *
 * All the splits form a tetrahedron, and the core is a solid inside it. A point in space is hard to
 * read and to drag, so the amount of one player is fixed. That cuts the tetrahedron in a triangle,
 * where the other 3 share what is left, and the point is dragged there.
 *
 * @param target Element of the page, or a CSS selector.
 * @throws If the element is not found, the game is not valid, or it does not have 4 players.
 *
 * @example
 * drawFour("#game", { v: { AB: 60, AC: 40, ABC: 100, ABD: 90, ABCD: 140 } }, { fixed: "D" });
 */
export function drawFour(target: HTMLElement | string, input: GameSource, options: FourOptions = {}): FourDrawing {
  return new FourPlayers(target, parseDrawable(input, 4), options);
}

const TURN = 900; // milliseconds
const RADIANS_PER_PIXEL = 0.01;
const RADIANS_PER_KEY = 0.12;

/** Starts and ends slowly. */
const ease = (progress: number): number => (1 - Math.cos(Math.PI * progress)) / 2;

const line = (points: readonly Point[]): string =>
  `M${points.map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}Z`;

class FourPlayers implements FourDrawing {
  private readonly panel;
  private readonly solid: SVGSVGElement;
  private readonly flat = svg("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: "group" });
  private readonly scene = svg("g");
  private readonly handle: DraggablePoint;
  private readonly status = new Status();
  private readonly flatTitle = html("h3");
  private readonly amount = html("p", "amount");
  private readonly slider = html("input");
  /** Mark, above the slider, of the amounts that pass through the core. */
  private readonly reach = html("div");
  private readonly choices = html("div", "choice");
  private readonly fields = html("div");
  private readonly table = html("table");

  private initial: Game;
  private split: number[];
  private faces: Face[];
  private cut: Cut;
  private pose: Pose;
  /** The turn in progress, and the cut before it. */
  private turn: { animation: Animation; previous: Cut; progress: number } | null = null;

  constructor(
    element: HTMLElement | string,
    private current: Game,
    private readonly options: FourOptions
  ) {
    const top = options.fixed === undefined ? 3 : positionOf(current, options.fixed);
    this.split = options.allocation ? checkedSplit(current, options.allocation) : shapley(current);
    this.initial = current;
    this.faces = coreFaces(current);
    this.cut = cutOf(top);
    this.pose = uprightPose(this.cut);
    this.panel = createPanel(element, options);
    this.solid = this.panel.drawing;
    this.handle = new DraggablePoint(this.flat, this.panel.text.yours, (position) => this.dragTo(position));
    this.buildPage();
    this.buildFields();
    this.listenToTurns();
    this.render();
  }

  get game(): Game {
    return this.current;
  }

  get allocation(): number[] {
    return [...this.split];
  }

  get fixed(): string {
    return this.current.players[this.cut.top];
  }

  setGame(input: GameSource): void {
    this.initial = parseDrawable(input, 4);
    this.restart();
  }

  setAllocation(x: number[]): void {
    this.move(checkedSplit(this.current, x));
  }

  setFixed(player: string): void {
    this.bringToTop(positionOf(this.current, player));
  }

  toSVG(): string {
    return exportSVG(this.solid, this.flat);
  }

  destroy(): void {
    this.turn?.animation.cancel();
    this.panel.root.replaceChildren();
  }

  // ---- page ----

  private buildPage(): void {
    const { text, layout, figure, side } = this.panel;
    layout.classList.add("four");
    this.solid.classList.add("solid");
    this.solid.setAttribute("tabindex", "0");
    this.solid.setAttribute("aria-label", text.solid);
    this.flat.append(this.scene, this.handle.element);

    figure.prepend(html("h3", "", text.everySplit), html("p", "hint", text.turn));
    side.append(this.flatTitle, html("p", "hint", text.drag), this.flat);

    this.slider.type = "range";
    this.slider.addEventListener("input", () => this.fixAmount(this.slider.valueAsNumber));
    const reach = html("div", "reach");
    reach.append(this.reach);
    const controls = html("div", "across");
    controls.append(
      this.amount,
      reach,
      this.slider,
      html("p", "hint", text.reach),
      this.status.element,
      createLegend([
        { shape: "area", color: "--core", name: text.core },
        { shape: "area", color: "--s1", name: text.cut },
        { shape: "", color: "--s1", name: text.shapley },
        { shape: "ring", color: "--ink", name: text.yours },
      ])
    );
    const choose = html("div", "across choice");
    choose.append(html("span", "", text.fix), this.choices);
    layout.prepend(choose);
    layout.append(controls);
    if (this.options.controls === false) return;

    const values = html("div");
    values.append(
      html("h3", "", text.values),
      this.fields,
      button(text.reset, () => this.restart())
    );
    const excesses = html("div");
    excesses.append(html("h3", "", text.split), this.table);
    layout.append(values, excesses);
  }

  /** What depends on the names and on the initial values: the buttons and the fields. */
  private buildFields(): void {
    this.choices.replaceChildren(...this.current.players.map((player, i) => button(player, () => this.bringToTop(i))));
    this.fields.replaceChildren(
      valueFields(this.current, this.panel.text, (mask, value) => this.changeGame(withValue(this.current, mask, value)))
    );
  }

  /** Dragging to the sides, or the arrow keys, turn the solid around the vertical axis. */
  private listenToTurns(): void {
    const { solid } = this;
    const turnBy = (angle: number) => {
      if (this.turn) return; // it is already moving
      this.pose = spin(this.pose, angle);
      this.renderSolid();
    };
    let lastX = 0;
    solid.addEventListener("pointerdown", (event) => {
      solid.setPointerCapture(event.pointerId);
      lastX = event.clientX;
    });
    solid.addEventListener("pointermove", (event) => {
      if (!solid.hasPointerCapture(event.pointerId)) return;
      turnBy((lastX - event.clientX) * RADIANS_PER_PIXEL);
      lastX = event.clientX;
    });
    solid.addEventListener("keydown", (event) => {
      const direction = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
      if (!direction) return;
      event.preventDefault();
      turnBy(direction * RADIANS_PER_KEY);
    });
  }

  // ---- drawing ----

  private render(): void {
    const { current: game, split } = this;
    const { text, lang } = this.panel;
    const format = numberFormat(game, lang);
    const corners = imputationVertices(game);
    const list = complaints(game, split);
    const worst = isUnhappy(game, list[0]) ? list[0] : null;

    this.renderSolid();
    this.renderCut(format, worst);
    this.renderAmount(format, corners);
    this.table.replaceChildren();
    if (corners.length === 0) {
      this.status.say("bad", text.noSplit);
      return;
    }
    if (worst) {
      const reason = describeComplaint(game, text, format, worst);
      this.status.say("bad", this.faces.length === 0 ? `${reason} ${text.emptyCore}` : reason);
    } else {
      this.status.say("good", text.stable);
    }
    renderExcesses(this.table, game, text, format, list, corners);
  }

  private renderSolid(): void {
    const { current: game, pose, solid } = this;
    solid.replaceChildren();
    const corners = imputationVertices(game);
    if (corners.length === 0) return;
    const at = (split: readonly number[]) => project(game, pose, split);
    const add = (name: string, points: readonly number[][], opacity: Record<string, string> = {}) =>
      solid.append(svg("path", { class: name, d: line(points.map(at)), ...opacity }));

    // From the back to the front: hidden edges, back of the core, the cut, front of the core, and visible edges.
    const edges = [0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3].slice(i + 1).map((j) => ({ i, j })));
    // An edge can be seen if one of its two faces can: the ones without one of the other players.
    const isSeen = ({ i, j }: { i: number; j: number }) =>
      [0, 1, 2, 3].some((k) => k !== i && k !== j && facing(pose, 1 << k) > 0);
    for (const { i, j } of edges.filter((edge) => !isSeen(edge))) add("edge hidden", [corners[i], corners[j]]);

    const faces = this.faces.map(({ mask, polygon }) => ({ polygon, light: facing(pose, mask) }));
    for (const { polygon } of faces.filter(({ light }) => light < 0)) add("facet back", polygon);
    for (const { cut, opacity } of this.visibleCuts()) {
      const { triangle, core } = cutAt(game, cut, this.split[cut.top]);
      if (triangle.length > 0) add("plane", triangle, { opacity: String(opacity) });
      if (core.length > 0) add("slice", core, { opacity: String(opacity) });
    }
    for (const { polygon, light } of faces.filter((face) => face.light >= 0)) {
      add("facet", polygon, { "fill-opacity": (0.1 + 0.3 * light).toFixed(2) });
    }
    for (const { i, j } of edges.filter(isSeen)) add("edge", [corners[i], corners[j]]);

    const average = at(shapley(game));
    const { x, y } = at(this.split);
    solid.append(
      svg("circle", { class: "mark", cx: average.x, cy: average.y, r: 5.5, style: "fill:var(--s1)" }),
      svg("circle", { class: "rim", cx: x, cy: y, r: 7 }),
      svg("circle", { class: "knob", cx: x, cy: y, r: 7 })
    );
    corners.forEach((corner, i) => {
      const place = besideCorner(at(corner), 18);
      solid.append(
        svg("text", { x: place.x, y: place.y + 5, "text-anchor": "middle", class: "name halo" }, game.players[i])
      );
    });
  }

  /** During a turn, one cut fades out while the other appears. */
  private visibleCuts(): { cut: Cut; opacity: number }[] {
    if (!this.turn || this.turn.previous === this.cut) return [{ cut: this.cut, opacity: 1 }];
    const { previous, progress } = this.turn;
    return [
      { cut: previous, opacity: 1 - progress },
      { cut: this.cut, opacity: progress },
    ];
  }

  private renderCut(format: Format, worst: Complaint | null): void {
    const { current: game, turn, scene } = this;
    const { text } = this.panel;
    // There is a single triangle, so in a turn it disappears with one cut and comes back with the other.
    const cut = turn && turn.progress < 0.5 ? turn.previous : this.cut;
    this.flat.style.opacity = turn && turn.previous !== this.cut ? String(Math.abs(2 * turn.progress - 1)) : "";

    const amount = this.split[cut.top];
    const remaining = remainingGame(game, cut, amount);
    const corners = imputationVertices(remaining);
    const onlyOthers = (split: number[]) => cut.others.map((player) => split[player]);
    this.flatTitle.textContent = text.cutAt(game.players[cut.top], format(amount));
    scene.replaceChildren();
    if (corners.length === 0) {
      this.handle.hide();
      scene.append(svg("path", { class: "border", d: OUTLINE }));
      return;
    }

    drawTriangle(scene, remaining, text, format, corners);
    scene.append(svg("path", { class: "plane", d: OUTLINE }));
    const { triangle, core } = cutAt(game, cut, amount);
    const add = (name: string, polygon: number[][]) =>
      scene.append(svg("path", { class: name, d: toPath(remaining, polygon.map(onlyOthers)) }));
    if (core.length > 0) add("slice", core);

    const labels = new Labels(scene);
    const point = toPoint(remaining, onlyOthers(this.split));
    labels.reserve(point, 28);
    if (worst) {
      const zone = clip(triangle, (split) => worst.worth - received(split, worst.mask), 0);
      if (zone.length > 2) {
        add("zone", zone);
        const places = zone.map((split) => toPoint(remaining, onlyOthers(split)));
        labels.centeredIfFree(text.zone(namesOf(game, text, worst.mask)), {
          x: places.reduce((sum, { x }) => sum + x, 0) / places.length,
          y: places.reduce((sum, { y }) => sum + y, 0) / places.length,
        });
      }
    }
    this.handle.show(point, describeSplit(game, format, this.split));
  }

  private renderAmount(format: Format, corners: number[][]): void {
    const { current: game, cut, slider } = this;
    const { text } = this.panel;
    [...this.choices.children].forEach((choice, i) => choice.setAttribute("aria-pressed", String(i === cut.top)));
    slider.disabled = corners.length === 0;
    this.reach.style.width = "0";
    if (corners.length === 0) {
      this.amount.textContent = "";
      return;
    }
    const least = game.values[1 << cut.top];
    const most = corners[cut.top][cut.top];
    const amount = this.split[cut.top];
    const others = namesOf(game, text, (game.values.length - 1) ^ (1 << cut.top));
    this.amount.textContent = text.leaves(this.fixed, format(amount), format(game.values.at(-1)! - amount), others);
    Object.assign(slider, { min: least, max: most, step: (most - least) / 200 || 1, value: amount });
    slider.setAttribute("aria-label", text.amountOf(this.fixed));
    slider.setAttribute("aria-valuetext", format(amount));

    const inCore = this.faces.flatMap(({ polygon }) => polygon.map((split) => split[cut.top]));
    if (inCore.length === 0 || most - least <= tolerance(game)) return;
    const percent = (value: number) => (100 * (value - least)) / (most - least);
    const [low, high] = [Math.min(...inCore), Math.max(...inCore)];
    this.reach.style.left = `${percent(low)}%`;
    this.reach.style.width = `${percent(high) - percent(low)}%`;
  }

  // ---- changes ----

  private move(split: number[]): void {
    this.split = split;
    this.render();
    this.notify();
  }

  private notify(): void {
    this.options.onChange?.({ game: this.current, allocation: this.allocation, fixed: this.fixed });
  }

  /** The point was dragged in the triangle. */
  private dragTo(position: Point): void {
    if (this.turn) return; // the triangle is about to change
    const amount = this.split[this.cut.top];
    const others = toSplit(remainingGame(this.current, this.cut, amount), position);
    this.move(withFixed(this.cut, amount, others));
  }

  /** Changes the fixed amount. The others share the difference, each in the same proportion as before. */
  private fixAmount(amount: number): void {
    const { cut, current: game } = this;
    const before = remainingGame(game, cut, this.split[cut.top]);
    const weights = toWeights(
      before,
      cut.others.map((player) => this.split[player])
    );
    this.move(withFixed(cut, amount, fromWeights(remainingGame(game, cut, amount), weights)));
  }

  /** Turns the solid to its position at rest, with a player at the top. It also undoes the turns made by hand. */
  private bringToTop(player: number): void {
    this.turn?.animation.cancel();
    const previous = this.cut;
    if (player !== previous.top) this.cut = cutOf(player);
    const poseAt = turnTo(this.pose, uprightPose(this.cut));

    if (prefersStillness()) {
      this.turn = null;
      this.pose = poseAt(1);
    } else {
      const animation = animate(TURN, (time) => {
        const progress = ease(time);
        this.pose = poseAt(progress);
        this.turn = time < 1 ? { animation, previous, progress } : null;
        this.render();
      });
      this.turn = { animation, previous, progress: 0 };
    }
    this.render();
    this.notify();
  }

  /** Changes the game, keeping the split at the same place of the solid. */
  private changeGame(game: Game): void {
    const weights = toWeights(this.current, this.split);
    this.current = game;
    this.faces = coreFaces(game);
    this.move(fromWeights(game, weights));
  }

  /** Goes back to the initial game, with the split at the Shapley value. */
  private restart(): void {
    this.current = this.initial;
    this.faces = coreFaces(this.current);
    this.buildFields();
    this.move(shapley(this.current));
  }
}

function positionOf(game: Game, player: string): number {
  const position = game.players.indexOf(player);
  if (position < 0) throw new Error(`Unknown player "${player}": expected ${game.players.join(", ")}`);
  return position;
}
