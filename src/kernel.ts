/**
 * Kernel of games with 3 players, reached by transfers between two players (Stearns, 1968).
 *
 * The threat of a player against another is the largest dissatisfaction of a group with the first and
 * without the second. In the kernel the threats of each pair are equal, unless the player who is under
 * the larger one already receives only what they are worth alone.
 */

import type { Game } from "./game.js";
import { coalitions, received } from "./game.js";
import { clip, tolerance } from "./solutions.js";

/** The strongest group that a player can form without another player. */
export type Threat = { player: number; against: number; group: number; excess: number };

/** An amount that goes from one player to another, and the splits before and after it. */
export type Transfer = {
  /** The player who pays, and whose threat is smaller. */
  from: number;
  to: number;
  amount: number;
  before: number[];
  after: number[];
};

export type KernelSteps = {
  /** Transfers, in order. Each one is the largest that some pair needs to balance its threats. */
  transfers: Transfer[];
  /** A split in the kernel. If the transfers go on forever, it is where they lead. */
  x: number[];
  /** Whether the transfers in the list reach `x`. If not, others follow, smaller and smaller. */
  isComplete: boolean;
};

/** The largest threat of `player` against `against` in a split. */
export function threatOf(game: Game, split: readonly number[], player: number, against: number): Threat {
  const threats = coalitions(game)
    .filter((S) => S & (1 << player) && !(S & (1 << against)))
    .map((group) => ({ player, against, group, excess: game.values[group] - received(split, group) }));
  return threats.reduce((a, b) => (b.excess > a.excess ? b : a));
}

/** The largest transfer that some pair needs, or null if the split is in the kernel. */
function nextTransfer(game: Game, before: number[], margin: number): Transfer | null {
  let largest: Transfer | null = null;
  for (const to of game.players.keys()) {
    for (const from of game.players.keys()) {
      if (from === to) continue;
      const gap = threatOf(game, before, to, from).excess - threatOf(game, before, from, to).excess;
      // No one goes below what they are worth alone.
      const amount = Math.min(gap / 2, before[from] - game.values[1 << from]);
      if (amount <= (largest?.amount ?? margin)) continue;
      const after = before.map((xi, i) => xi + (i === to ? amount : i === from ? -amount : 0));
      largest = { from, to, amount, before, after };
    }
  }
  return largest;
}

const MAX_TRANSFERS = 2000;

/**
 * Transfers that lead from a split to the kernel.
 *
 * @param start A split in which every player receives at least what they are worth alone.
 * @param maxShown Number of transfers to keep. The others only serve to find the end.
 */
export function kernelSteps(game: Game, start: readonly number[], maxShown = 8): KernelSteps {
  const margin = 10 * tolerance(game);
  const transfers: Transfer[] = [];
  let x = [...start];
  let count = 0;
  for (; count < MAX_TRANSFERS; count++) {
    const transfer = nextTransfer(game, x, margin);
    if (!transfer) break;
    if (transfers.length < maxShown) transfers.push(transfer);
    x = transfer.after;
  }
  return { transfers, x, isComplete: count <= transfers.length };
}

/** The segments of the triangle in which the threats of two players against each other are equal. */
export function balanceLines(game: Game, a: number, b: number, triangle: number[][]): number[][][] {
  const margin = tolerance(game);
  const excess = (S: number) => (split: number[]) => game.values[S] - received(split, S);
  const groupsOf = (player: number, against: number) =>
    coalitions(game).filter((S) => S & (1 << player) && !(S & (1 << against)));
  /** Part of the triangle in which a group is the strongest of a list. */
  const whereStrongest = (area: number[][], group: number, groups: number[]) =>
    groups.reduce((rest, other) => clip(rest, (x) => excess(group)(x) - excess(other)(x), margin), area);

  const lines: number[][][] = [];
  const [ofA, ofB] = [groupsOf(a, b), groupsOf(b, a)];
  for (const first of ofA) {
    for (const second of ofB) {
      const gap = (split: number[]) => excess(first)(split) - excess(second)(split);
      const area = whereStrongest(whereStrongest(triangle, first, ofA), second, ofB);
      const ends = clip(area, gap, margin).filter((split) => Math.abs(gap(split)) <= 10 * margin);
      if (ends.length === 2) lines.push(ends);
    }
  }
  return lines;
}
