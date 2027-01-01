/** What the drawings of solutions found in rounds have in common: the nucleolus and the modiclus. */

import { html, svg } from "./dom.js";
import type { Game } from "./game.js";
import { Labels } from "./labels.js";
import type { CommonOptions, Format, Range } from "./panel.js";
import { describeSplit, drawTriangle, excessBar, numberFormat } from "./panel.js";
import type { Round, Steps } from "./rounds.js";
import { CORNERS, OUTLINE, toPath, toPoint } from "./simplex.js";
import { clip, imputationVertices, tolerance } from "./solutions.js";
import type { RoundsText } from "./text.js";
import type { TutorialDrawing } from "./tutorial.js";
import { Tutorial } from "./tutorial.js";

export type RoundsOptions<Item> = CommonOptions & {
  /** Called after every change of the game. */
  onChange?: (state: { game: Game; steps: Steps<Item> | null }) => void;
};

export type RoundsDrawing<Item> = TutorialDrawing & {
  /** The solution and its rounds, or null if it is not in the triangle. */
  readonly steps: Steps<Item> | null;
};

/** What is on the screen at one position of the timeline. */
export type Frame<Item> = {
  /** Round in progress, or null if the game has none. */
  round: Round<Item> | null;
  isFirst: boolean;
  /** From 0, the start of the round, to 1, its end. */
  progress: number;
  /** Largest quantity allowed. */
  level: number;
  /** Splits that respect the limit. */
  region: number[][];
};

/** A limit that goes down round by round, and the splits that respect it. */
export abstract class RoundsTutorial<Item> extends Tutorial implements RoundsDrawing<Item> {
  steps: Steps<Item> | null = null;
  private readonly words: RoundsText;
  private readonly limit = html("b");
  protected readonly ranges = html("div", "ranges");
  private readonly list = html("ol");

  protected constructor(
    target: HTMLElement | string,
    game: Game,
    solution: "nucleolus" | "modiclus",
    private readonly roundsOptions: RoundsOptions<Item>
  ) {
    super(target, game, roundsOptions, { stepDuration: 2200, smooth: true });
    const { text, side } = this.panel;
    this.words = text[solution];
    const caption = html("div", "caption");
    caption.append(html("span", "", this.words.allowed), this.limit);
    this.timeline.element.before(caption);
    side.append(
      html("h3", "", this.words.ranges),
      this.ranges,
      html("p", "hint", this.words.rangesHint),
      html("h3", "", text.steps),
      this.list
    );
  }

  /** Finds the solution, or returns null if the drawing cannot show it. */
  protected abstract solve(game: Game): Steps<Item> | null;

  /** What the rounds lower. It is affine in the split. */
  protected abstract quantityOf(item: Item, split: readonly number[]): number;

  protected abstract nameOf(item: Item): string;

  /** Items that have a bar in the panel. */
  protected abstract itemsWithBar(round: Round<Item> | null): Item[];

  /** Smallest and largest value of the bars. */
  protected abstract axisOf(triangle: number[][]): Range;

  /** What the list of rounds says about an item that was settled. */
  protected abstract describeSettled(item: Item, level: number, format: Format): string;

  /** Writes next to a line which item it belongs to. `left` and `right` are the ends of the line. */
  protected labelLine?(labels: Labels, item: Item, ends: [left: number[], right: number[]]): void;

  /** Why there is nothing to show when `solve` returns null. */
  protected explainMissing(_format: Format): string {
    return this.panel.text.noSplit;
  }

  protected prepare(game: Game): number {
    this.steps = this.solve(game);
    return this.steps?.rounds.length ?? 0;
  }

  protected override notify(): void {
    this.roundsOptions.onChange?.({ game: this.game, steps: this.steps });
  }

  protected render(): void {
    const { text, lang } = this.panel;
    const format = numberFormat(this.game, lang);
    const triangle = imputationVertices(this.game);
    this.scene.replaceChildren();
    if (triangle.length > 0) drawTriangle(this.scene, this.game, text, format, triangle);
    else this.scene.append(svg("path", { class: "border", d: OUTLINE }));
    if (!this.steps) {
      this.limit.textContent = "–";
      this.ranges.replaceChildren();
      this.list.replaceChildren();
      this.say(this.explainMissing(format));
      return;
    }
    const frame = this.frameAt(this.timeline.position, this.steps, triangle);
    this.drawFrame(frame, this.steps, triangle);
    this.limit.textContent = frame.round ? format(frame.level) : "–";
    this.explain(frame, format);
    this.renderRanges(frame, this.axisOf(triangle), format);
    this.renderRounds(this.steps, format);
  }

  private get isFinished(): boolean {
    return this.timeline.position === this.timeline.last;
  }

  private frameAt(position: number, { x, rounds }: Steps<Item>, triangle: number[][]): Frame<Item> {
    if (rounds.length === 0) return { round: null, isFirst: true, progress: 0, level: 0, region: [x] };
    // Position 1.4 is 40% of the way through the second round, and 1 is the end of the first.
    const index = Math.max(0, Math.ceil(position) - 1);
    const round = rounds[index];
    const progress = position - index;
    const level = round.from + progress * (round.level - round.from);
    let region = round.region;
    if (progress < 1) {
      region = index === 0 ? triangle : rounds[index - 1].region;
      for (const item of round.open) {
        region = clip(region, (split) => level - this.quantityOf(item, split), tolerance(this.game));
      }
    }
    return { round, isFirst: index === 0, progress, level, region };
  }

  private drawFrame({ round, progress, level, region }: Frame<Item>, { x }: Steps<Item>, triangle: number[][]): void {
    const labels = new Labels(this.scene);
    CORNERS.forEach((corner, i) => labels.reserve({ x: corner.x, y: corner.y + (i === 0 ? -21 : 23) }, 90, 34));
    const result = toPoint(this.game, x);
    if (this.isFinished) labels.reserve(result, 20);

    // The lines go over an area, but under a segment, which they would hide.
    const isArea = region.length > 2;
    const shape = svg("path", { class: isArea ? "region" : "region thin", d: toPath(this.game, region) });
    if (isArea) this.scene.append(shape);
    if (round && progress > 0) this.drawLimits(round, level, triangle, labels);
    if (region.length === 2) this.scene.append(shape);

    if (this.isFinished) {
      const mark = svg("circle", { cx: result.x, cy: result.y, r: 7.5, class: "mark" });
      mark.style.fill = "var(--s1)";
      this.scene.append(mark);
      labels.beside(this.words.result, result);
    }
  }

  /** Lines where the items that decide the round reach the limit. */
  private drawLimits(round: Round<Item>, level: number, triangle: number[][], labels: Labels): void {
    const margin = tolerance(this.game);
    for (const item of round.settled) {
      const distance = (split: number[]) => level - this.quantityOf(item, split);
      const ends = clip(triangle, distance, margin).filter((split) => Math.abs(distance(split)) <= 10 * margin);
      if (ends.length !== 2) continue;
      const line = svg("path", { class: "limit", d: toPath(this.game, ends) });
      line.append(svg("title", {}, this.nameOf(item)));
      this.scene.append(line);
      const positions = new Map(ends.map((split) => [split, toPoint(this.game, split)]));
      const [left, right] = ends.sort((a, b) => {
        const [p, q] = [positions.get(a)!, positions.get(b)!];
        return p.x - q.x || p.y - q.y;
      });
      this.labelLine?.(labels, item, [left, right]);
    }
  }

  private explain({ round, isFirst, progress }: Frame<Item>, format: Format): void {
    const { words } = this;
    if (!round) this.say(words.already);
    else if (progress === 0) this.say(words.start);
    else if (progress < 1) this.say(words.lowering(isFirst));
    else {
      const end = this.isFinished ? words.only : this.panel.text.tied;
      this.say(`${words.stuck(format(round.level), isFirst)} ${end}`);
    }
  }

  /** Bars with the values that each item can have in the splits that are still possible. */
  private renderRanges({ round, level, region }: Frame<Item>, axis: Range, format: Format): void {
    const { text } = this.panel;
    this.ranges.replaceChildren();
    for (const item of this.itemsWithBar(round)) {
      const values = region.map((split) => this.quantityOf(item, split));
      const interval: Range = [Math.min(...values), Math.max(...values)];
      const [low, high] = interval.map(format);
      const isFixed = low === high;
      this.ranges.append(
        html("span", "", this.nameOf(item)),
        excessBar(axis, interval, isFixed ? "fixed" : "range", round ? level : undefined),
        html("span", "", isFixed ? low : text.between(low, high))
      );
    }
  }

  /** What each round settled. */
  private renderRounds({ x, rounds }: Steps<Item>, format: Format): void {
    const { text } = this.panel;
    const items = rounds.map((round, k) => {
      const isDone = this.timeline.position >= k + 1;
      const entry = html("li", isDone ? "" : "later");
      entry.append(html("strong", "", text.round(k + 1)));
      if (!isDone) return entry;
      entry.append(html("span", "", ` · ${text.limit(format(round.level))}`));
      for (const item of round.settled) entry.append(html("div", "", this.describeSettled(item, round.level, format)));
      return entry;
    });
    if (this.isFinished) {
      const result = html("li");
      result.append(html("strong", "", this.words.result), html("div", "", describeSplit(this.game, format, x, " · ")));
      items.push(result);
    }
    this.list.replaceChildren(...items);
  }
}
