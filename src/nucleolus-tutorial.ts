/** The nucleolus step by step: `drawNucleolus(element, { v: { A: 1, AB: 3, ABC: 6 } })`. */

import { html, svg } from "./dom.js";
import type { Game, GameSource } from "./game.js";
import { bySize, coalitions, members, received } from "./game.js";
import { Labels } from "./labels.js";
import type { NucleolusSteps, Round } from "./nucleolus.js";
import { nucleolusSteps } from "./nucleolus.js";
import type { CommonOptions, Format, Range } from "./panel.js";
import { describeSplit, drawTriangle, excessBar, excessRange, namesOf, numberFormat, parseDrawable } from "./panel.js";
import { CORNERS, OUTLINE, toPath, toPoint } from "./simplex.js";
import { clip, imputationVertices, tolerance } from "./solutions.js";
import type { TutorialDrawing } from "./tutorial.js";
import { Tutorial } from "./tutorial.js";

export type NucleolusOptions = CommonOptions & {
  /** Called after every change of the game. */
  onChange?: (state: { game: Game; steps: NucleolusSteps | null }) => void;
};

export type NucleolusDrawing = TutorialDrawing & {
  /** The nucleolus and its rounds, or null if no split satisfies every player. */
  readonly steps: NucleolusSteps | null;
};

/**
 * Shows how the nucleolus of a game with 3 players is found, round by round.
 *
 * Each round lowers the largest dissatisfaction allowed until no split would suit every group. In
 * `goTo`, fractions are the way to the end of the next round.
 *
 * @param target Element of the page, or a CSS selector.
 * @param input The game, such as `{ v: { AB: 60, AC: 40, BC: 20, ABC: 100 } }`.
 * @throws If the element is not found, the game is not valid, or it does not have 3 players.
 */
export function drawNucleolus(
  target: HTMLElement | string,
  input: GameSource,
  options: NucleolusOptions = {}
): NucleolusDrawing {
  return new NucleolusTutorial(target, parseDrawable(input), options);
}

/** What is on the screen at one position of the timeline. */
type Frame = {
  /** Round in progress, or null if the game has none. */
  round: Round | null;
  isFirst: boolean;
  /** From 0, the start of the round, to 1, its end. */
  progress: number;
  /** Largest dissatisfaction allowed. */
  level: number;
  /** Splits that respect the limit. */
  region: number[][];
};

class NucleolusTutorial extends Tutorial implements NucleolusDrawing {
  steps: NucleolusSteps | null = null;
  private readonly limit = html("b");
  private readonly ranges = html("div", "ranges");
  private readonly list = html("ol");

  constructor(
    target: HTMLElement | string,
    game: Game,
    private readonly nucleolusOptions: NucleolusOptions
  ) {
    super(target, game, nucleolusOptions, { stepDuration: 2200, smooth: true });
    const { text, side } = this.panel;
    const caption = html("div", "caption");
    caption.append(html("span", "", text.allowed), this.limit);
    this.timeline.element.before(caption);
    side.append(
      html("h3", "", text.ranges),
      this.ranges,
      html("p", "hint", text.rangesHint),
      html("h3", "", text.steps),
      this.list
    );
    this.start();
  }

  protected prepare(game: Game): number {
    this.steps = nucleolusSteps(game);
    return this.steps?.rounds.length ?? 0;
  }

  protected override notify(): void {
    this.nucleolusOptions.onChange?.({ game: this.game, steps: this.steps });
  }

  protected render(): void {
    const { text, lang } = this.panel;
    this.scene.replaceChildren();
    if (!this.steps) {
      this.scene.append(svg("path", { class: "border", d: OUTLINE }));
      this.limit.textContent = "–";
      this.ranges.replaceChildren();
      this.list.replaceChildren();
      this.say(text.noSplit);
      return;
    }
    const format = numberFormat(this.game, lang);
    const triangle = imputationVertices(this.game);
    const frame = this.frameAt(this.timeline.position, this.steps, triangle);
    drawTriangle(this.scene, this.game, text, format, triangle);
    this.drawFrame(frame, this.steps, triangle);
    this.limit.textContent = frame.round ? format(frame.level) : "–";
    this.explain(frame, format);
    this.renderRanges(frame, excessRange(this.game, triangle), format);
    this.renderRounds(this.steps, format);
  }

  private get isFinished(): boolean {
    return this.timeline.position === this.timeline.last;
  }

  private frameAt(position: number, { x, rounds }: NucleolusSteps, triangle: number[][]): Frame {
    if (rounds.length === 0) return { round: null, isFirst: true, progress: 0, level: 0, region: [x] };
    // Position 1.4 is 40% of the way through the second round, and 1 is the end of the first.
    const index = Math.max(0, Math.ceil(position) - 1);
    const round = rounds[index];
    const progress = position - index;
    const level = round.from + progress * (round.level - round.from);
    let region = round.region;
    if (progress < 1) {
      region = index === 0 ? triangle : rounds[index - 1].region;
      for (const S of round.open) {
        region = clip(region, (split) => level - this.game.values[S] + received(split, S), tolerance(this.game));
      }
    }
    return { round, isFirst: index === 0, progress, level, region };
  }

  private drawFrame({ round, progress, level, region }: Frame, { x }: NucleolusSteps, triangle: number[][]): void {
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
      labels.beside(this.panel.text.result, result);
    }
  }

  /** Lines where the groups that decide the round reach the limit. */
  private drawLimits(round: Round, level: number, triangle: number[][], labels: Labels): void {
    const margin = tolerance(this.game);
    for (const S of [...round.settled].sort(bySize(this.game))) {
      const distance = (split: number[]) => received(split, S) - (this.game.values[S] - level);
      const ends = clip(triangle, distance, margin).filter((split) => Math.abs(distance(split)) <= 10 * margin);
      if (ends.length !== 2) continue;
      this.scene.append(svg("path", { class: "limit", d: toPath(this.game, ends) }));
      const [left, right] = ends.map((split) => toPoint(this.game, split)).sort((a, b) => a.x - b.x || a.y - b.y);
      // At the end of the round, a pair and the player left out share the line: use opposite ends.
      const isSingle = members(S, 3).length === 1;
      labels.beside(namesOf(this.game, this.panel.text, S), isSingle ? left : right);
    }
  }

  private explain({ round, isFirst, progress }: Frame, format: Format): void {
    const { text } = this.panel;
    if (!round) this.say(text.already);
    else if (progress === 0) this.say(text.start);
    else if (progress < 1) this.say(text.lowering(isFirst));
    else this.say(`${text.stuck(format(round.level), isFirst)} ${this.isFinished ? text.only : text.tied}`);
  }

  /** Bars with the dissatisfaction of each group in the splits that are still possible. */
  private renderRanges({ round, level, region }: Frame, axis: Range, format: Format): void {
    const { text } = this.panel;
    this.ranges.replaceChildren();
    for (const S of coalitions(this.game).sort(bySize(this.game))) {
      const excesses = region.map((split) => this.game.values[S] - received(split, S));
      const interval: Range = [Math.min(...excesses), Math.max(...excesses)];
      const [low, high] = interval.map(format);
      const isFixed = low === high;
      this.ranges.append(
        html("span", "", namesOf(this.game, text, S)),
        excessBar(axis, interval, isFixed ? "fixed" : "range", round ? level : undefined),
        html("span", "", isFixed ? low : text.between(low, high))
      );
    }
  }

  /** What each round settled. */
  private renderRounds({ x, rounds }: NucleolusSteps, format: Format): void {
    const { text } = this.panel;
    const items = rounds.map((round, k) => {
      const isDone = this.timeline.position >= k + 1;
      const item = html("li", isDone ? "" : "later");
      item.append(html("strong", "", text.round(k + 1)));
      if (!isDone) return item;
      item.append(html("span", "", ` · ${text.limit(format(round.level))}`));
      for (const S of [...round.settled].sort(bySize(this.game))) {
        const isSingle = members(S, 3).length === 1;
        const amount = format(this.game.values[S] - round.level);
        item.append(html("div", "", text.gets(namesOf(this.game, text, S), isSingle, amount)));
      }
      return item;
    });
    if (this.isFinished) {
      const result = html("li");
      result.append(html("strong", "", text.result), html("div", "", describeSplit(this.game, format, x, " · ")));
      items.push(result);
    }
    this.list.replaceChildren(...items);
  }
}
