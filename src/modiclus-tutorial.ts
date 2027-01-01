/** The modiclus step by step: `drawModiclus(element, { v: { AC: 1, BC: 1, ABC: 1 } })`. */

import type { Game, GameSource } from "./game.js";
import type { Comparison, ModiclusSteps } from "./modiclus.js";
import { differenceOf, modiclusSteps } from "./modiclus.js";
import type { Format, Range } from "./panel.js";
import { describeSplit, namesOf, parseDrawable } from "./panel.js";
import type { Round } from "./rounds.js";
import type { RoundsDrawing, RoundsOptions } from "./rounds-tutorial.js";
import { RoundsTutorial } from "./rounds-tutorial.js";
import { clip, imputationVertices, tolerance } from "./solutions.js";

export type ModiclusOptions = RoundsOptions<Comparison>;

/**
 * In `steps`, each item compares two coalitions. It is null if the modiclus gives a player less than they
 * are worth alone, because it is then outside the triangle.
 */
export type ModiclusDrawing = RoundsDrawing<Comparison>;

/**
 * Shows how the modiclus of a game with 3 players is found, round by round.
 *
 * Each round lowers the largest difference allowed between the dissatisfactions of two groups. In
 * `goTo`, fractions are the way to the end of the next round.
 *
 * @param target Element of the page, or a CSS selector.
 * @param input The game, such as `{ v: { AC: 1, BC: 1, ABC: 1 } }`.
 * @throws If the element is not found, the game is not valid, or it does not have 3 players.
 */
export function drawModiclus(
  target: HTMLElement | string,
  input: GameSource,
  options: ModiclusOptions = {}
): ModiclusDrawing {
  return new ModiclusTutorial(target, parseDrawable(input), options);
}

class ModiclusTutorial extends RoundsTutorial<Comparison> {
  constructor(target: HTMLElement | string, game: Game, options: ModiclusOptions) {
    super(target, game, "modiclus", options);
    this.ranges.classList.add("tall"); // the names of two groups need a line of their own
    this.start();
  }

  protected solve(game: Game): ModiclusSteps | null {
    const { x, rounds } = modiclusSteps(game);
    const margin = 1e3 * tolerance(game);
    const surplus = (split: readonly number[], player: number) => split[player] - game.values[1 << player];
    const triangle = imputationVertices(game);
    if (triangle.length === 0 || x.some((_, player) => surplus(x, player) < -margin)) return null;
    // The triangle is a single point, and there is nothing to lower.
    if (surplus(triangle[0], 0) <= margin) return { x, rounds: [] };
    // The modiclus does not require each player to receive what they are worth alone, but the drawing ends there.
    const inTriangle = (region: number[][]) =>
      game.players.reduce((rest, _, player) => clip(rest, (split) => surplus(split, player), margin), region);
    return { x, rounds: rounds.map((round) => ({ ...round, region: inTriangle(round.region) })) };
  }

  protected override explainMissing(format: Format): string {
    const { text } = this.panel;
    if (imputationVertices(this.game).length === 0) return text.noSplit;
    return text.outside(describeSplit(this.game, format, modiclusSteps(this.game).x));
  }

  protected quantityOf(comparison: Comparison, split: readonly number[]): number {
    return differenceOf(this.game, comparison, split);
  }

  protected nameOf({ more, less }: Comparison): string {
    const { text } = this.panel;
    const [first, second] = [more, less].map((mask) => (mask ? namesOf(this.game, text, mask) : text.nobody));
    return text.against(first, second);
  }

  /** There are too many comparisons to show, so only the ones that decide the round have a bar. */
  protected itemsWithBar(round: Round<Comparison> | null): Comparison[] {
    return round?.settled ?? [];
  }

  /** The same axis in every round, so that the bars can be compared. */
  protected axisOf(triangle: number[][]): Range {
    const items = this.steps?.rounds.flatMap(({ settled }) => settled) ?? [];
    const all = items.flatMap((item) => triangle.map((split) => this.quantityOf(item, split)));
    return [Math.min(0, ...all), Math.max(0, ...all)];
  }

  protected describeSettled(comparison: Comparison): string {
    return this.nameOf(comparison);
  }
}
