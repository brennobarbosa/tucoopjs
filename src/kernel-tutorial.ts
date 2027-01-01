/** The kernel step by step: `drawKernel(element, { v: { AB: 80, AC: 60, BC: 70, ABC: 100 } })`. */

import { html, svg } from "./dom.js";
import type { Game, GameSource } from "./game.js";
import { DraggablePoint } from "./handle.js";
import type { KernelSteps, Transfer } from "./kernel.js";
import { balanceLines, kernelSteps, threatOf } from "./kernel.js";
import { Labels } from "./labels.js";
import type { CommonOptions, Format, Range } from "./panel.js";
import { checkedSplit, describeSplit, drawTriangle, excessBar, namesOf, numberFormat, parseDrawable } from "./panel.js";
import { CORNERS, OUTLINE, closestWeights, fromWeights, toPath, toPoint, toSplit, toWeights } from "./simplex.js";
import { imputationVertices, tolerance } from "./solutions.js";
import type { TutorialDrawing } from "./tutorial.js";
import { Tutorial } from "./tutorial.js";

type KernelState = { game: Game; allocation: number[]; steps: KernelSteps | null };

export type KernelOptions = CommonOptions & {
  /** Split from which the transfers start. Default: what is left after paying each one alone, in equal parts. */
  allocation?: number[];
  /** Called after every change of the game or of the first split. */
  onChange?: (state: KernelState) => void;
};

export type KernelDrawing = TutorialDrawing & {
  /** Split from which the transfers start. */
  readonly allocation: number[];
  /** Starts from another split. The amounts must add up to what the whole group is worth. */
  setAllocation(x: number[]): void;
  /** The transfers and where they lead, or null if no split satisfies every player. */
  readonly steps: KernelSteps | null;
};

/**
 * Shows how transfers between two players lead to the kernel of a game with 3 players.
 *
 * Each step makes the largest transfer that some pair needs to balance its threats. The first split can be dragged.
 *
 * @param target Element of the page, or a CSS selector.
 * @param input The game, such as `{ v: { AB: 80, AC: 60, BC: 70, ABC: 100 } }`.
 * @throws If the element is not found, the game is not valid, or it does not have 3 players.
 */
export function drawKernel(
  target: HTMLElement | string,
  input: GameSource,
  options: KernelOptions = {}
): KernelDrawing {
  return new KernelTutorial(target, parseDrawable(input), options);
}

/** The disputes: every two players. */
const PAIRS = [
  [0, 1],
  [0, 2],
  [1, 2],
] as const;

/** Transfers shown one by one. When there are more, a last step goes to where they lead. */
const MAX_SHOWN = 5;

/** What is on the screen at one position of the timeline. */
type Frame = {
  /** Step in progress or just finished. It is null at the start, and in the step that goes to the limit. */
  transfer: Transfer | null;
  /** Splits that were visited, up to the current one. */
  path: number[][];
};

class KernelTutorial extends Tutorial implements KernelDrawing {
  steps: KernelSteps | null = null;
  /** Position of the first split in the triangle, which does not depend on the values of the game. */
  private weights: number[];
  private readonly handle: DraggablePoint;
  private readonly imbalance = html("b");
  private readonly threats = html("div", "ranges threats");
  private readonly list = html("ol");

  constructor(
    target: HTMLElement | string,
    game: Game,
    private readonly kernelOptions: KernelOptions
  ) {
    super(target, game, kernelOptions, { stepDuration: 1800, smooth: true });
    const { allocation } = kernelOptions;
    this.weights = allocation ? closestWeights(toWeights(game, checkedSplit(game, allocation))) : [1 / 3, 1 / 3, 1 / 3];
    const { text, side, drawing } = this.panel;
    this.handle = new DraggablePoint(drawing, text.firstSplit, (position) =>
      this.startFrom(toSplit(this.game, position))
    );
    drawing.append(this.handle.element);
    const caption = html("div", "caption");
    caption.append(html("span", "", text.imbalance), this.imbalance);
    this.timeline.element.before(caption);
    side.append(
      html("h3", "", text.threats),
      this.threats,
      html("p", "hint", text.threatsHint),
      html("h3", "", text.transfers),
      this.list,
      html("p", "hint", text.dragStart)
    );
    this.start();
  }

  get allocation(): number[] {
    return fromWeights(this.game, this.weights);
  }

  setAllocation(x: number[]): void {
    this.startFrom(checkedSplit(this.game, x));
  }

  private startFrom(split: number[]): void {
    this.weights = closestWeights(toWeights(this.game, split));
    this.restart();
  }

  protected prepare(game: Game): number {
    const hasSplits = imputationVertices(game).length > 0;
    this.steps = hasSplits ? kernelSteps(game, fromWeights(game, this.weights), MAX_SHOWN) : null;
    return this.steps ? this.steps.transfers.length + Number(!this.steps.isComplete) : 0;
  }

  protected override notify(): void {
    this.kernelOptions.onChange?.({ game: this.game, allocation: this.allocation, steps: this.steps });
  }

  protected render(): void {
    const { text, lang } = this.panel;
    const format = numberFormat(this.game, lang);
    const triangle = imputationVertices(this.game);
    this.scene.replaceChildren();
    if (!this.steps) {
      this.handle.hide();
      this.scene.append(svg("path", { class: "border", d: OUTLINE }));
      this.imbalance.textContent = "–";
      this.threats.replaceChildren();
      this.list.replaceChildren();
      this.say(text.noSplit);
      return;
    }
    const frame = this.frameAt(this.timeline.position, this.steps);
    drawTriangle(this.scene, this.game, text, format, triangle);
    const labels = new Labels(this.scene);
    CORNERS.forEach((corner, i) => labels.reserve({ x: corner.x, y: corner.y + (i === 0 ? -21 : 23) }, 90, 34));
    frame.path.forEach((split) => labels.reserve(toPoint(this.game, split), 20));
    this.drawBalance(frame, triangle, labels);
    this.drawPath(frame, format, labels);
    this.explain(frame, this.steps, format);
    this.renderThreats(frame, this.axisOf(this.steps), format);
    this.renderTransfers(this.steps, format);
  }

  private get isFinished(): boolean {
    return this.timeline.position === this.timeline.last;
  }

  private frameAt(position: number, { transfers, x }: KernelSteps): Frame {
    if (position === 0) return { transfer: null, path: [this.allocation] };
    // Position 1.4 is 40% of the way through the second step, and 1 is the end of the first.
    const index = Math.ceil(position) - 1;
    const progress = position - index;
    const transfer = transfers[index] ?? null;
    const before = transfer?.before ?? transfers.at(-1)!.after;
    const after = transfer?.after ?? x;
    const current = before.map((amount, i) => amount + progress * (after[i] - amount));
    return { transfer, path: [...transfers.slice(0, index).map((done) => done.before), before, current] };
  }

  /** Lines where the threats of each pair are equal. The pair that is settling its dispute stands out. */
  private drawBalance({ transfer }: Frame, triangle: number[][], labels: Labels): void {
    const active = transfer && [transfer.from, transfer.to];
    for (const [a, b] of PAIRS) {
      const isActive = active?.includes(a) && active.includes(b);
      const lines = balanceLines(this.game, a, b, triangle);
      for (const ends of lines) {
        this.scene.append(svg("path", { class: isActive ? "limit" : "border", d: toPath(this.game, ends) }));
      }
      // The label goes where the line meets a side, as far as possible from the corners.
      const ends = lines
        .flat()
        .map((split) => ({ split, weights: toWeights(this.game, split) }))
        .filter(({ weights }) => Math.min(...weights) < 1e-6);
      if (ends.length === 0) continue;
      const { split } = ends.reduce((a, b) => (Math.max(...b.weights) < Math.max(...a.weights) ? b : a));
      labels.beside(this.panel.text.equals(this.game.players[a], this.game.players[b]), toPoint(this.game, split));
    }
  }

  private drawPath({ path }: Frame, format: Format, labels: Labels): void {
    const points = path.map((split) => toPoint(this.game, split));
    this.handle.show(points[0], describeSplit(this.game, format, path[0]));
    if (this.timeline.position === 0 && !this.isFinished) return;
    this.scene.append(svg("path", { class: "trail", d: `M${points.map(({ x, y }) => `${x} ${y}`).join("L")}` }));
    points.slice(1).forEach(({ x, y }, k) => {
      const isCurrent = k === points.length - 2;
      const mark = svg("circle", { cx: x, cy: y, r: isCurrent ? 7.5 : 4, class: "mark" });
      mark.style.fill = `var(--${isCurrent ? "s1" : "ink-2"})`;
      mark.append(svg("title", {}, describeSplit(this.game, format, path[k + 1])));
      this.scene.append(mark);
    });
    if (this.isFinished) labels.beside(this.panel.text.kernel, points.at(-1)!);
  }

  private explain({ transfer, path }: Frame, { transfers }: KernelSteps, format: Format): void {
    const { text } = this.panel;
    const { players, values } = this.game;
    const messages: string[] = [];
    if (transfer) {
      const { from, to, amount, before, after } = transfer;
      const [larger, smaller] = [threatOf(this.game, before, to, from), threatOf(this.game, before, from, to)];
      const isAtLeast = after[from] - values[1 << from] <= tolerance(this.game);
      messages.push(
        text.threatens(players[to], players[from], format(larger.excess), format(smaller.excess)),
        isAtLeast
          ? text.paysAll(players[from], players[to], format(amount))
          : text.pays(players[from], players[to], format(amount))
      );
    } else if (this.timeline.position > 0) {
      messages.push(text.goesOn);
    }
    if (this.isFinished) messages.push(this.isBalanced(path.at(-1)!) ? text.balanced : text.settled);
    else if (this.timeline.position === 0) messages.push(text.kernelStart);
    if (this.isFinished && transfers.length > 0) messages.push(text.sameEnd);
    this.say(messages.join(" "));
  }

  /** Whether the threats of every pair are equal. */
  private isBalanced(split: number[]): boolean {
    return PAIRS.every(([a, b]) => this.gapOf(split, a, b) <= 1e3 * tolerance(this.game));
  }

  /** Smallest and largest threat along the way, so that the bars keep their scale from step to step. */
  private axisOf({ transfers, x }: KernelSteps): Range {
    const splits = [this.allocation, ...transfers.map(({ after }) => after), x];
    const all = splits.flatMap((split) =>
      PAIRS.flatMap(([a, b]) => [threatOf(this.game, split, a, b).excess, threatOf(this.game, split, b, a).excess])
    );
    return [Math.min(0, ...all), Math.max(0, ...all)];
  }

  private gapOf(split: number[], a: number, b: number): number {
    return Math.abs(threatOf(this.game, split, a, b).excess - threatOf(this.game, split, b, a).excess);
  }

  /** The threats of each pair, one under the other. */
  private renderThreats({ transfer, path }: Frame, axis: Range, format: Format): void {
    const { text } = this.panel;
    const { players } = this.game;
    const split = path.at(-1)!;
    this.imbalance.textContent = format(Math.max(...PAIRS.map(([a, b]) => this.gapOf(split, a, b))));
    this.threats.replaceChildren();
    for (const pair of PAIRS) {
      const isActive = transfer && pair.every((player) => player === transfer.from || player === transfer.to);
      for (const [player, against] of [pair, [pair[1], pair[0]]]) {
        const { excess, group } = threatOf(this.game, split, player, against);
        const name = html("span", "", text.against(players[player], players[against]));
        name.title = namesOf(this.game, text, group);
        this.threats.append(
          name,
          excessBar(axis, [Math.min(0, excess), Math.max(0, excess)], isActive ? "active" : ""),
          html("span", "", format(excess))
        );
      }
    }
  }

  private renderTransfers({ transfers, x, isComplete }: KernelSteps, format: Format): void {
    const { text } = this.panel;
    const { players } = this.game;
    const { position } = this.timeline;
    const entry = (name: string, isDone: boolean, detail: string) => {
      const item = html("li", isDone ? "" : "later");
      item.append(html("strong", "", name));
      if (isDone) item.append(html("div", "", detail));
      return item;
    };
    const entries = transfers.map(({ from, to, amount }, k) =>
      entry(text.step(k + 1), position >= k + 1, text.passes(players[from], players[to], format(amount)))
    );
    if (!isComplete) entries.push(entry(text.andSoOn, this.isFinished, text.smaller));
    if (this.isFinished) entries.push(entry(text.kernel, true, describeSplit(this.game, format, x, " · ")));
    this.list.replaceChildren(...entries);
  }
}
