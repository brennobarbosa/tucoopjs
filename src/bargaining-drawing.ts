/** The bargaining set: `drawBargaining(element, { v: { AB: 80, AC: 60, BC: 70, ABC: 100 } })`. */

import type { Objection } from "./bargaining.js";
import { bargainingSet, objectionZone, objections } from "./bargaining.js";
import { button, html, svg } from "./dom.js";
import type { Drawing, DrawOptions } from "./draw.js";
import type { Game, GameSource } from "./game.js";
import { withValue } from "./game.js";
import { DraggablePoint } from "./handle.js";
import { Labels } from "./labels.js";
import type { Format } from "./panel.js";
import {
  Status,
  checkedSplit,
  createLegend,
  createPanel,
  describeSplit,
  drawTriangle,
  exportSVG,
  numberFormat,
  parseDrawable,
  valueFields,
} from "./panel.js";
import type { Point } from "./simplex.js";
import { OUTLINE, closestWeights, fromWeights, toPath, toPoint, toSplit, toWeights } from "./simplex.js";
import { average, corePolygon, imputationVertices } from "./solutions.js";

/** `allocation` is, by default, what is left after paying each player alone, in equal parts. */
export type BargainingOptions = DrawOptions;

/**
 * Draws the bargaining set of a game with 3 players, and a split that can be dragged.
 *
 * The text shows the objection of a player against another as a conversation, with the possible answer.
 *
 * @param target Element of the page, or a CSS selector.
 * @param input The game, such as `{ v: { AB: 80, AC: 60, BC: 70, ABC: 100 } }`.
 * @throws If the element is not found, the game is not valid, or it does not have 3 players.
 */
export function drawBargaining(
  target: HTMLElement | string,
  input: GameSource,
  options: BargainingOptions = {}
): Drawing {
  return new BargainingExplorer(target, parseDrawable(input), options);
}

/**
 * Distance at which the point sticks to an isolated split, in units of the drawing.
 *
 * Without it, the point could hardly be dragged to a set with a single split. It is shorter than the
 * step of the arrow keys, which would otherwise be stuck there.
 */
const STICKY_DISTANCE = 3.5;

const EQUAL_WEIGHTS = [1 / 3, 1 / 3, 1 / 3];

/** Verdicts, from the one that says the least to the one that matters the most. */
const VERDICTS = ["none", "alone", "answered", "justified"] as const;

const hardestToAnswer = (all: Objection[]): Objection =>
  all.reduce((best, one) => {
    const difference = VERDICTS.indexOf(one.verdict) - VERDICTS.indexOf(best.verdict);
    return difference > 0 || (difference === 0 && one.gain > best.gain) ? one : best;
  });

class BargainingExplorer implements Drawing {
  private readonly panel;
  private readonly scene = svg("g");
  private readonly handle: DraggablePoint;
  private readonly status = new Status();
  private readonly dialogue = html("ol", "dialogue");
  private readonly fields = html("div");
  private readonly list = html("div", "objections");

  /** Position of the split in the triangle, which does not depend on the values of the game. */
  private weights: number[];
  /** Pieces of the bargaining set. */
  private pieces: number[][][] = [];
  /** Players of the objection that the person chose, or null to show the strongest one. */
  private chosen: Pick<Objection, "player" | "against"> | null = null;

  constructor(
    target: HTMLElement | string,
    private current: Game,
    private readonly options: BargainingOptions
  ) {
    const { allocation } = options;
    this.weights = allocation ? this.weightsOf(checkedSplit(current, allocation)) : EQUAL_WEIGHTS;
    this.panel = createPanel(target, options);
    this.handle = new DraggablePoint(this.panel.drawing, this.panel.text.yours, (position) => this.drag(position));
    this.buildPage();
    this.buildFields();
    this.showGame(current);
  }

  get game(): Game {
    return this.current;
  }

  get allocation(): number[] {
    return fromWeights(this.current, this.weights);
  }

  setGame(input: GameSource): void {
    this.showGame(parseDrawable(input));
    this.buildFields();
    this.notify();
  }

  setAllocation(x: number[]): void {
    this.move(checkedSplit(this.current, x));
  }

  toSVG(): string {
    return exportSVG(this.panel.drawing);
  }

  destroy(): void {
    this.panel.root.replaceChildren();
  }

  // ---- page ----

  private buildPage(): void {
    const { text, figure, side, drawing } = this.panel;
    drawing.append(this.scene, this.handle.element);
    const legend = createLegend([
      { shape: "", color: "--s1", name: text.bargaining },
      { shape: "area", color: "--core", name: text.bargainingCore },
      { shape: "ring", color: "--ink", name: text.yours },
    ]);
    figure.append(legend, this.status.element, this.dialogue);
    this.dialogue.setAttribute("aria-live", "polite");
    if (this.options.controls !== false) side.append(html("h3", "", text.values), this.fields);
    side.append(
      html("h3", "", text.who),
      this.list,
      html("p", "hint", text.drag),
      button(text.toBargaining, () => this.goToSet())
    );
  }

  private buildFields(): void {
    this.fields.replaceChildren(
      valueFields(this.current, this.panel.text, (mask, value) => {
        this.showGame(withValue(this.current, mask, value));
        this.notify();
      })
    );
  }

  // ---- changes ----

  private notify(): void {
    this.options.onChange?.({ game: this.current, allocation: this.allocation });
  }

  private weightsOf(split: number[]): number[] {
    return closestWeights(toWeights(this.current, split));
  }

  private showGame(game: Game): void {
    this.current = game;
    this.pieces = bargainingSet(game);
    this.render();
  }

  private move(split: number[]): void {
    this.weights = this.weightsOf(split);
    this.chosen = null;
    this.render();
    this.notify();
  }

  private drag(position: Point): void {
    const isNear = ([split]: number[][]) => {
      const { x, y } = toPoint(this.current, split);
      return Math.hypot(x - position.x, y - position.y) <= STICKY_DISTANCE;
    };
    const isolated = this.pieces.find((piece) => piece.length === 1 && isNear(piece));
    this.move(isolated?.[0] ?? toSplit(this.current, position));
  }

  private goToSet(): void {
    if (this.pieces.length > 0) this.move(average(this.pieces[0]));
  }

  // ---- drawing ----

  private render(): void {
    const { text, lang } = this.panel;
    const triangle = imputationVertices(this.current);
    this.scene.replaceChildren();
    if (triangle.length === 0) {
      this.handle.hide();
      this.scene.append(svg("path", { class: "border", d: OUTLINE }));
      this.dialogue.replaceChildren();
      this.list.replaceChildren();
      this.status.say("bad", text.noSplit);
      return;
    }
    const format = numberFormat(this.current, lang);
    const all = objections(this.current, this.allocation);
    const shown = this.shownObjection(all);
    drawTriangle(this.scene, this.current, text, format, triangle);
    this.drawSets(shown);
    this.handle.show(toPoint(this.current, this.allocation), describeSplit(this.current, format, this.allocation));
    this.judge(all);
    this.renderDialogue(shown, format);
    this.renderObjections(all, shown);
  }

  /** The objection that the person chose, or the one that is hardest to answer. */
  private shownObjection(all: Objection[]): Objection {
    const { chosen } = this;
    if (chosen) return all.find((one) => one.player === chosen.player && one.against === chosen.against)!;
    return hardestToAnswer(all);
  }

  /** The bargaining set, and the splits in which the objection on the screen has no answer. */
  private drawSets({ player, against, verdict }: Objection): void {
    const { text } = this.panel;
    const { players } = this.current;
    const labels = new Labels(this.scene);
    const zone = verdict === "justified" ? objectionZone(this.current, player, against) : [];
    if (zone.length > 2) this.scene.append(svg("path", { class: "zone", d: toPath(this.current, zone) }));

    const core = corePolygon(this.current);
    const position = toPoint(this.current, this.allocation);
    labels.reserve(position, 28);
    for (const piece of this.pieces) {
      if (piece.length === 1) {
        const { x, y } = toPoint(this.current, piece[0]);
        const mark = svg("circle", { cx: x, cy: y, r: 6.5, class: "mark" });
        mark.style.fill = "var(--s1)";
        mark.append(svg("title", {}, text.bargaining));
        this.scene.append(mark);
        labels.reserve({ x, y }, 16);
      } else {
        const isCore = core.length > 0 && piece === this.pieces[0];
        this.scene.append(svg("path", { class: isCore ? "core" : "region thin", d: toPath(this.current, piece) }));
      }
    }
    if (zone.length > 2) {
      const center = toPoint(this.current, average(zone));
      labels.centeredIfFree(text.objectionZone(players[player], players[against]), center);
    }
  }

  // ---- texts ----

  private judge(all: Objection[]): void {
    const { text } = this.panel;
    const { players } = this.current;
    const { player, against, verdict } = hardestToAnswer(all);
    if (verdict === "justified") {
      this.status.say("bad", text.unanswered(players[player], players[against]));
    } else {
      this.status.say("good", verdict === "none" ? text.alsoCore : text.inBargaining);
    }
  }

  /** The objection and the answer, as a conversation. */
  private renderDialogue({ player, against, partner, verdict, offer }: Objection, format: Format): void {
    const { text } = this.panel;
    const { players, values } = this.current;
    const split = this.allocation;
    const worthWithPartner = (i: number) => values[(1 << i) | (1 << partner)];
    const lines: string[] = [];
    const speak = (who: number, words: string) => lines.push(text.says(players[who], words));

    if (offer === null) {
      const gets = format(split[player] + split[partner]);
      speak(player, text.noObjection(players[partner], format(worthWithPartner(player)), gets));
    } else {
      const [total, rival] = [worthWithPartner(player), worthWithPartner(against)];
      const [paid, now] = [format(offer), format(split[against])];
      speak(player, text.objects(players[against], players[partner], format(total), format(total - offer), paid));
      if (verdict === "alone") speak(against, text.nothingToLose(now));
      else if (verdict === "answered") {
        speak(against, text.answers(players[partner], paid, format(rival - offer), now));
      } else {
        const needed = format(offer + split[against]);
        speak(against, text.cannotAnswer(players[partner], paid, now, needed, format(rival)));
      }
    }
    this.dialogue.replaceChildren(...lines.map((line) => html("li", "", line)));
  }

  /** Every objection, with its verdict. A click shows the conversation. */
  private renderObjections(all: Objection[], shown: Objection): void {
    const { text } = this.panel;
    const { players } = this.current;
    const buttons = all.map(({ player, against, verdict }) => {
      const item = button(text.against(players[player], players[against]), () => {
        this.chosen = { player, against };
        this.render();
        // The list was made again, and the keyboard must stay where it was.
        this.list.querySelector<HTMLElement>("[aria-pressed=true]")?.focus();
      });
      if (verdict === "justified") item.className = "bad";
      item.setAttribute("aria-pressed", String(player === shown.player && against === shown.against));
      item.append(html("span", "", text.verdicts[verdict]));
      return item;
    });
    this.list.replaceChildren(...buttons);
  }
}
