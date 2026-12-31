/** What the texts of the demo page say about a game: names, amounts and whether there is a stable split. */

import { nucleolusSteps } from "../../src/explorer/index.js";
import type { FourDrawing, Game, IncompleteGame } from "../../src/explorer/index.js";
import type { Lang } from "./texts.js";

/** Pairs of players, each with the player who is left out. */
const PAIRS = [
  { mask: 0b011, absent: 2 },
  { mask: 0b101, absent: 1 },
  { mask: 0b110, absent: 0 },
];
const ALL = 0b111;

const received = (split: number[], mask: number): number =>
  split.reduce((sum, amount, i) => (mask & (1 << i) ? sum + amount : sum), 0);

/** The Shapley value of a game with 3 players, from the values indexed by bitmask. */
const shapley = (values: readonly number[]): number[] =>
  [0b001, 0b010, 0b100].map((i) => {
    const [j, k] = [0b001, 0b010, 0b100].filter((other) => other !== i);
    const adds = (others: number) => values[i | others] - values[others];
    // Each player is the first in 2 orders, the last in 2, and arrives after each of the others in 1.
    return (2 * adds(0) + adds(j) + adds(k) + 2 * adds(j | k)) / 6;
  });

/** Facts about an agreement between two players, in the terms of a negotiation. */
export function negotiationFactsOf({ players, values }: IncompleteGame, lang: Lang) {
  const { format } = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
  const [, first, second, together] = values as number[];
  return {
    players,
    total: format(together),
    batnas: [format(first), format(second)],
    apart: format(first + second),
    /** Least and most that the first player can receive, or null if there is no zone of agreement. */
    zone: first + second <= together ? [format(first), format(together - second)] : null,
  };
}

/** Facts about the cut of a game with 4 players: who has the amount fixed, and what is left for the others. */
export function cutFactsOf(
  { game: { players, values }, allocation, fixed }: Pick<FourDrawing, "game" | "allocation" | "fixed">,
  lang: Lang
) {
  const { format } = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
  const list = new Intl.ListFormat(lang, { type: "conjunction" });
  const total = values.at(-1)!;
  const amount = allocation[players.indexOf(fixed)];
  return {
    newcomer: players[3],
    everyone: list.format(players),
    total: format(total),
    fixed,
    amount: format(amount),
    others: list.format(players.filter((player) => player !== fixed)),
    rest: format(total - amount),
  };
}

/**
 * Facts about a game with 3 players, with the numbers and the names ready to be shown.
 *
 * What depends on unknown values is computed as if they were 0, and is not mentioned by the texts in that case.
 */
export function factsOf({ players, values: known }: IncompleteGame, lang: Lang) {
  const values = known.map((value) => value ?? 0);
  const game: Game = { players, values };
  const number = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
  const percent = new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 1 });
  const list = new Intl.ListFormat(lang, { type: "conjunction" });
  const namesOf = (mask: number) => list.format(players.filter((_, i) => mask & (1 << i)));
  const amount = (value: number) => number.format(value);
  const pairs = PAIRS.map(({ mask, absent }) => ({
    who: namesOf(mask),
    without: players[absent],
    worth: amount(values[mask]),
    isKnown: known[mask] !== null,
  }));

  return {
    players,
    everyone: namesOf(ALL),
    total: amount(values[ALL]),
    /** Players who are worth something on their own. */
    alone: players.map((who, i) => ({ who, worth: amount(values[1 << i]) })).filter((_, i) => values[1 << i] !== 0),
    known: pairs.filter(({ isKnown }) => isKnown),
    unknown: pairs.filter(({ isKnown }) => !isKnown).map(({ who }) => who),
    /** What the first player is worth alone. */
    first: amount(values[1]),
    /** What each player adds when they arrive in the order of `players`. */
    added: players.map((_, i) => amount(values[(2 << i) - 1] - values[(1 << i) - 1])),
    /** What each player adds on average, over the 6 orders of arrival. */
    average: shapley(values).map(amount),
    /** The same, as a part of the total. */
    shares: shapley(values).map((x) => percent.format(x / values[ALL])),
    /** Joins sentences or names, as in "a, b and c". */
    list: (items: string[]) => list.format(items),

    /** The nucleolus, or null if no split satisfies every player. Computed only when a text needs it. */
    get nucleolus(): number[] | null {
      return nucleolusSteps(game)?.x ?? null;
    },
    get nucleolusAmounts(): string[] | null {
      return this.nucleolus?.map(amount) ?? null;
    },
    /** Whether some split gives no group a reason to leave. If there is one, the nucleolus is one of them. */
    get isStable(): boolean {
      const split = this.nucleolus;
      const margin = 1e-7 * Math.max(...values.map(Math.abs));
      return split !== null && values.every((value, mask) => received(split, mask) >= value - margin);
    },
  };
}

export type Facts = ReturnType<typeof factsOf>;
export type CutFacts = ReturnType<typeof cutFactsOf>;
export type NegotiationFacts = ReturnType<typeof negotiationFactsOf>;
