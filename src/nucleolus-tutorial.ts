/** The nucleolus step by step: `drawNucleolus(element, { v: { A: 1, AB: 3, ABC: 6 } })`. */

import type { Game, GameSource } from "./game.js";
import { bySize, coalitions, members, received } from "./game.js";
import type { Labels } from "./labels.js";
import type { NucleolusSteps } from "./nucleolus.js";
import { nucleolusSteps } from "./nucleolus.js";
import type { Format, Range } from "./panel.js";
import { excessRange, namesOf, parseDrawable } from "./panel.js";
import type { RoundsDrawing, RoundsOptions } from "./rounds-tutorial.js";
import { RoundsTutorial } from "./rounds-tutorial.js";
import { toPoint } from "./simplex.js";

export type NucleolusOptions = RoundsOptions<number>;

/** In `steps`, each item is a coalition. It is null if no split satisfies every player. */
export type NucleolusDrawing = RoundsDrawing<number>;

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

const isSingle = (mask: number) => members(mask, 3).length === 1;

class NucleolusTutorial extends RoundsTutorial<number> {
  constructor(target: HTMLElement | string, game: Game, options: NucleolusOptions) {
    super(target, game, "nucleolus", options);
    this.start();
  }

  protected solve(game: Game): NucleolusSteps | null {
    const steps = nucleolusSteps(game);
    steps?.rounds.forEach(({ settled }) => settled.sort(bySize(game)));
    return steps;
  }

  protected quantityOf(mask: number, split: readonly number[]): number {
    return this.game.values[mask] - received(split, mask);
  }

  protected nameOf(mask: number): string {
    return namesOf(this.game, this.panel.text, mask);
  }

  protected itemsWithBar(): number[] {
    return coalitions(this.game).sort(bySize(this.game));
  }

  protected axisOf(triangle: number[][]): Range {
    return excessRange(this.game, triangle);
  }

  protected describeSettled(mask: number, level: number, format: Format): string {
    return this.panel.text.gets(this.nameOf(mask), isSingle(mask), format(this.game.values[mask] - level));
  }

  /** At the end of the round, a pair and the player left out share the line, so they use opposite ends. */
  protected override labelLine(labels: Labels, mask: number, [left, right]: [number[], number[]]): void {
    labels.beside(this.nameOf(mask), toPoint(this.game, isSingle(mask) ? left : right));
  }
}
