/** What the texts of the demo page say about a game: names, amounts and whether there is a stable split. */

import { nucleolusSteps } from "./dist/index.js";

/** Pairs of players, each with the player who is left out. */
const PAIRS = [
  { mask: 0b011, absent: 2 },
  { mask: 0b101, absent: 1 },
  { mask: 0b110, absent: 0 },
];
const ALL = 0b111;

const received = (split, mask) => split.reduce((sum, amount, i) => (mask & (1 << i) ? sum + amount : sum), 0);

/** The Shapley value of a game with 3 players, from the values indexed by bitmask. */
const shapley = (values) =>
  [0b001, 0b010, 0b100].map((i) => {
    const [j, k] = [0b001, 0b010, 0b100].filter((other) => other !== i);
    const adds = (others) => values[i | others] - values[others];
    // Each player is the first in 2 orders, the last in 2, and arrives after each of the others in 1.
    return (2 * adds(0) + adds(j) + adds(k) + 2 * adds(j | k)) / 6;
  });

/** Facts about an agreement between two players, in the terms of a negotiation. */
export function negotiationFactsOf({ players, values }, lang) {
  const { format } = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
  const [, first, second, together] = values;
  return {
    players,
    total: format(together),
    batnas: [format(first), format(second)],
    apart: format(first + second),
    /** Least and most that the first player can receive, or null if there is no zone of agreement. */
    zone: first + second <= together ? [format(first), format(together - second)] : null,
  };
}

/**
 * Facts about a game with 3 players, with the numbers and the names ready to be shown.
 *
 * @param game `{ players, values }`, as the drawings give to `onChange`. `null` is a value that is not known.
 * @param lang "en" or "pt".
 */
export function factsOf(game, lang) {
  const { players, values } = game;
  const number = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
  const percent = new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 1 });
  const list = new Intl.ListFormat(lang, { type: "conjunction" });
  const namesOf = (mask) => list.format(players.filter((_, i) => mask & (1 << i)));
  const amount = (value) => number.format(value);
  const pairs = PAIRS.map(({ mask, absent }) => ({
    who: namesOf(mask),
    without: players[absent],
    value: values[mask],
  }));

  return {
    players,
    everyone: namesOf(ALL),
    total: amount(values[ALL]),
    /** Players who are worth something on their own. */
    alone: players.map((who, i) => ({ who, worth: amount(values[1 << i]) })).filter((_, i) => values[1 << i] !== 0),
    known: pairs.filter(({ value }) => value !== null).map((pair) => ({ ...pair, worth: amount(pair.value) })),
    unknown: pairs.filter(({ value }) => value === null).map(({ who }) => who),
    /** What the first player is worth alone. */
    first: amount(values[1]),
    /** What each player adds when they arrive in the order of `players`. Requires every value to be known. */
    added: players.map((_, i) => amount(values[(2 << i) - 1] - values[(1 << i) - 1])),
    /** What each player adds on average, over the 6 orders of arrival. Requires every value to be known. */
    average: shapley(values).map(amount),
    /** The same, as a part of the total. */
    shares: shapley(values).map((x) => percent.format(x / values[ALL])),
    /** Joins sentences or names, as in "a, b and c". */
    list: (items) => list.format(items),

    /** The nucleolus, or null if no split satisfies every player. Computed only when a text needs it. */
    get nucleolus() {
      return nucleolusSteps(game)?.x ?? null;
    },
    get nucleolusAmounts() {
      return this.nucleolus?.map(amount) ?? null;
    },
    /** Whether some split gives no group a reason to leave. If there is one, the nucleolus is one of them. */
    get isStable() {
      const split = this.nucleolus;
      const margin = 1e-7 * Math.max(...values.map(Math.abs));
      return split !== null && values.every((value, mask) => received(split, mask) >= value - margin);
    },
  };
}
