/** Drawing of a game in which some values are not known. */

import type { Animation } from "./animation.js";
import { animate, prefersStillness } from "./animation.js";
import { button, html, svg } from "./dom.js";
import type { Game } from "./game.js";
import { bySize, coalitions, interpolate, received } from "./game.js";
import { DraggablePoint } from "./handle.js";
import type { Assumption, IncompleteGame, IncompleteGameInput, Limits } from "./incomplete.js";
import { PAIRS, limits, parseIncompleteGame, withKnowledge } from "./incomplete.js";
import type { CommonOptions, Format, Range } from "./panel.js";
import {
  Status,
  createLegend,
  createPanel,
  describeComplaint,
  describeSplit,
  drawTriangle,
  excessBar,
  exportSVG,
  fieldScale,
  namesOf,
  numberFormat,
  valueField,
} from "./panel.js";
import { OUTLINE, fromWeights, toPath, toPoint, toSplit, toWeights } from "./simplex.js";
import { complaints, corePolygon, imputationVertices, isUnhappy } from "./solutions.js";

export type IncompleteOptions = CommonOptions & {
  /** What is assumed about the missing values. Default: "superadditive". */
  assume?: Assumption;
  /** Called after every change of the game, of the assumption or of the split. */
  onChange?: (state: { game: IncompleteGame; assume: Assumption; allocation: number[] }) => void;
};

/** A drawing on the page. */
export type IncompleteDrawing = {
  readonly game: IncompleteGame;
  readonly assume: Assumption;
  readonly allocation: number[];
  /** Shows another game. */
  setGame(game: IncompleteGameInput): void;
  /** Changes what is assumed about the missing values. */
  setAssumption(assume: Assumption): void;
  /** The current drawing as a standalone SVG file. */
  toSVG(): string;
  /** Removes the drawing from the page. */
  destroy(): void;
};

/**
 * Draws a game with 3 players in which the value of some pairs is not known.
 *
 * The solid area has the splits that are in the core whatever the missing values are. In the light area, it depends
 * on them. The buttons reveal or hide the value of each pair, and the areas follow.
 *
 * @param target Element of the page, or a CSS selector.
 * @param input The game, with `null` for the values that are not known.
 * @throws If the element is not found, the game is not valid, or it does not have 3 players.
 *
 * @example
 * drawIncomplete("#game", { v: { AB: 60, AC: null, BC: null, ABC: 100 } });
 */
export function drawIncomplete(
  target: HTMLElement | string,
  input: IncompleteGameInput,
  options: IncompleteOptions = {}
): IncompleteDrawing {
  return new IncompleteExplorer(target, parseIncompleteGame(input), options);
}

const TRANSITION = 450; // milliseconds
const ASSUMPTIONS: readonly Assumption[] = ["superadditive", "convex"];

class IncompleteExplorer implements IncompleteDrawing {
  private readonly panel;
  private readonly scene = svg("g");
  private readonly handle: DraggablePoint;
  private readonly status = new Status();
  private readonly fields = html("div", "values incomplete");
  private readonly choice = html("div", "choice");
  private readonly hint = html("p", "hint");
  /** Cells that show the limits of the unknown pairs. */
  private readonly ranges = new Map<number, { bar: HTMLElement; label: HTMLElement }>();
  /** Values that were hidden, to show them again when they are revealed. */
  private readonly remembered = new Map<number, number>();

  private assumption: Assumption;
  /** Position of the split in the triangle, which does not depend on the values. */
  private weights = [1 / 3, 1 / 3, 1 / 3];
  /** The limits on the screen. They differ from the ones of the game only during a transition. */
  private shown: Limits | null;
  private transition: Animation | null = null;

  constructor(
    element: HTMLElement | string,
    private current: IncompleteGame,
    private readonly options: IncompleteOptions
  ) {
    this.assumption = options.assume ?? "superadditive";
    this.shown = limits(current, this.assumption);
    this.panel = createPanel(element, options);
    this.handle = new DraggablePoint(this.panel.drawing, this.panel.text.yours, (position) => {
      this.weights = toWeights(this.reference, toSplit(this.reference, position));
      this.render();
      this.notify();
    });
    this.buildPage();
    this.buildFields();
    this.render();
  }

  get game(): IncompleteGame {
    return this.current;
  }

  get assume(): Assumption {
    return this.assumption;
  }

  get allocation(): number[] {
    return fromWeights(this.reference, this.weights);
  }

  setGame(input: IncompleteGameInput): void {
    this.remembered.clear();
    this.current = parseIncompleteGame(input);
    this.buildFields();
    this.update(true);
  }

  setAssumption(assume: Assumption): void {
    this.assumption = assume;
    this.update(true);
  }

  toSVG(): string {
    return exportSVG(this.panel.drawing, this.options.theme);
  }

  destroy(): void {
    this.transition?.cancel();
    this.panel.root.replaceChildren();
  }

  /** The known values, with zero for the others. The triangle depends only on values that are always known. */
  private get reference(): Game {
    return { players: this.current.players, values: this.current.values.map((value) => value ?? 0) };
  }

  // ---- page ----

  private buildPage(): void {
    const { text, figure, side, drawing, root } = this.panel;
    drawing.append(this.scene, this.handle.element);
    const legend = createLegend([
      { shape: "area", color: "--core", name: text.always },
      { shape: "area possible", color: "--core", name: text.possible },
      { shape: "ring", color: "--ink", name: text.yours },
    ]);
    figure.append(legend, this.status.element);

    if (this.options.controls === false) {
      side.remove();
      root.querySelector(".root")?.classList.add("plain");
      return;
    }
    this.choice.append(...ASSUMPTIONS.map((name) => button(text[name], () => this.setAssumption(name))));
    side.append(
      html("h3", "", text.values),
      this.fields,
      html("h3", "", text.assumption),
      this.choice,
      this.hint,
      html("p", "hint", text.drag)
    );
  }

  /** One row for each coalition. The rows of the pairs have a button to reveal or to hide the value. */
  private buildFields(): void {
    const { text } = this.panel;
    const { reference } = this;
    const scale = fieldScale(reference.values);
    this.fields.replaceChildren();
    this.ranges.clear();

    for (const mask of [...coalitions(reference), reference.values.length - 1].sort(bySize(reference))) {
      const names = namesOf(reference, text, mask);
      const value = this.current.values[mask];
      if (value === null) {
        const cells = { bar: html("div"), label: html("span", "unknown") };
        this.ranges.set(mask, cells);
        this.fields.append(html("span", "names", names), cells.bar, cells.label);
      } else {
        this.fields.append(
          ...valueField(names, value, scale, (next, typed) => {
            this.current = withKnowledge(this.current, mask, next);
            this.update(typed);
          })
        );
      }
      this.fields.append(PAIRS.includes(mask) ? this.createToggle(mask, names, value === null) : html("span"));
    }
  }

  private createToggle(mask: number, names: string, isUnknown: boolean): HTMLButtonElement {
    const { text } = this.panel;
    const toggle = button(isUnknown ? text.reveal : text.hide, () => {
      this.current = withKnowledge(this.current, mask, isUnknown ? this.discover(mask) : this.forget(mask));
      this.buildFields();
      // The row was rebuilt, so the focus goes to the new button of the same pair.
      this.fields.querySelector<HTMLElement>(`[data-pair="${mask}"]`)?.focus();
      this.update(true);
    });
    toggle.dataset.pair = String(mask);
    toggle.setAttribute("aria-label", isUnknown ? text.revealed(names) : text.hidden(names));
    return toggle;
  }

  /** Value for a pair that is revealed: the one it had before, or the middle of what is possible. */
  private discover(mask: number): number {
    const possible = limits(this.current, this.assumption);
    if (!possible) return this.remembered.get(mask) ?? 0;
    const [low, high] = [possible.lower.values[mask], possible.upper.values[mask]];
    const value = this.remembered.get(mask) ?? Number(((low + high) / 2).toPrecision(3));
    return Math.min(high, Math.max(low, value));
  }

  private forget(mask: number): null {
    this.remembered.set(mask, this.current.values[mask]!);
    return null;
  }

  // ---- drawing ----

  private render(): void {
    const { text, lang } = this.panel;
    const { reference } = this;
    const format = numberFormat(reference, lang);
    const triangle = imputationVertices(reference);
    this.scene.replaceChildren();
    this.renderChoice();
    this.renderRanges(format);

    if (triangle.length === 0 || !this.shown) {
      this.handle.hide();
      this.scene.append(svg("path", { class: "border", d: OUTLINE }));
      this.status.say("bad", triangle.length === 0 ? text.noSplit : text.contradiction);
      return;
    }

    const { lower, upper } = this.shown;
    const split = this.allocation;
    drawTriangle(this.scene, reference, text, format, triangle);
    const possible = corePolygon(lower);
    const guaranteed = corePolygon(upper);
    if (possible.length > 0) this.scene.append(svg("path", { class: "possible", d: toPath(lower, possible) }));
    if (guaranteed.length > 0) this.scene.append(svg("path", { class: "core", d: toPath(upper, guaranteed) }));
    this.handle.show(toPoint(reference, split), describeSplit(reference, format, split));
    this.explain(this.shown, split, possible.length === 0, format);
  }

  /** Says if the split is stable always, never or depending on the missing values. */
  private explain({ lower, upper }: Limits, split: number[], isEmpty: boolean, format: Format): void {
    const { text } = this.panel;
    const [worst] = complaints(lower, split);
    if (isUnhappy(lower, worst)) {
      const reason = describeComplaint(lower, text, format, worst);
      this.status.say("bad", isEmpty ? `${reason} ${text.emptyCore}` : reason);
      return;
    }
    const doubts = complaints(upper, split).filter((complaint) => isUnhappy(upper, complaint));
    if (doubts.length === 0) {
      this.status.say("good", this.ranges.size > 0 ? text.alwaysStable : text.stable);
      return;
    }
    const conditions = doubts.map(({ mask }) =>
      text.condition(namesOf(lower, text, mask), format(received(split, mask)))
    );
    this.status.say("doubt", text.depends(conditions));
  }

  private renderChoice(): void {
    const { text } = this.panel;
    ASSUMPTIONS.forEach((name, k) => {
      this.choice.children[k]?.setAttribute("aria-pressed", String(name === this.assumption));
    });
    this.hint.textContent = this.assumption === "convex" ? text.convexHint : text.superadditiveHint;
  }

  private renderRanges(format: Format): void {
    const { min, max } = fieldScale(this.reference.values);
    for (const [mask, { bar, label }] of this.ranges) {
      if (!this.shown) {
        bar.replaceChildren();
        label.textContent = "?";
        continue;
      }
      const interval: Range = [this.shown.lower.values[mask], this.shown.upper.values[mask]];
      bar.replaceChildren(excessBar([min, max], interval, "range"));
      label.textContent = this.panel.text.between(format(interval[0]), format(interval[1]));
    }
  }

  // ---- changes ----

  private notify(): void {
    this.options.onChange?.({ game: this.current, assume: this.assumption, allocation: this.allocation });
  }

  /** Shows the limits of the current game, with a transition if both games can be drawn. */
  private update(smooth: boolean): void {
    this.transition?.cancel();
    const from = this.shown;
    const next = limits(this.current, this.assumption);
    if (!smooth || !from || !next || prefersStillness()) {
      this.shown = next;
      this.render();
      this.notify();
      return;
    }
    this.transition = animate(TRANSITION, (progress) => {
      const eased = 1 - (1 - progress) ** 3;
      this.shown =
        progress === 1
          ? next
          : { lower: interpolate(from.lower, next.lower, eased), upper: interpolate(from.upper, next.upper, eased) };
      this.render();
      if (progress === 1) this.notify();
    });
  }
}
