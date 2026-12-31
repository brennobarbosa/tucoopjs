/** Games written by tucoopy, in its JSON format: https://brennobarbosa.github.io/tucoopy/guides/animation_spec/ */

import type { Game } from "./game.js";

/**
 * A file of tucoopy, as `JSON.parse` returns it. Only the game is read, so results and animations can be there too.
 */
export type GameFile = {
  /** Version of the format, such as "0.2.0". */
  schema_version: string;
  game: {
    n_players: number;
    /** Default: P1, P2, P3... */
    player_labels?: string[] | null;
    /** Coalitions left out are worth 0. Player `i` is bit `i` of the mask. */
    characteristic_function: { coalition_mask: number; value: number }[];
  };
};

/** Latest version of the format that can be read: files with the same major version and up to this minor version. */
const [MAJOR, MINOR] = [0, 2];
const MOST_PLAYERS = 12;

export const isGameFile = (input: object): input is GameFile => "schema_version" in input;

/** Reads the game of a file. Throws an error that explains the problem if it is not valid. */
export function readGameFile({ schema_version: version, game }: GameFile): Game {
  const check = (isValid: boolean, message: string) => {
    if (!isValid) throw new Error(`Invalid file: ${message}`);
  };

  const [, major, minor] = /^(\d+)\.(\d+)(\.\d+)?$/.exec(String(version)) ?? [];
  check(major !== undefined, `schema_version must look like "${MAJOR}.${MINOR}.0"`);
  check(
    Number(major) === MAJOR && Number(minor) <= MINOR,
    `schema_version ${version} is not supported (up to ${MAJOR}.${MINOR})`
  );

  check(typeof game === "object" && game !== null, "it has no game");
  const { n_players: n, player_labels: labels, characteristic_function: entries } = game;
  check(Number.isInteger(n) && n >= 1 && n <= MOST_PLAYERS, `n_players must be from 1 to ${MOST_PLAYERS}`);
  const players = labels ?? Array.from({ length: n }, (_, i) => `P${i + 1}`);
  check(Array.isArray(players) && players.length === n, "player_labels must have one name per player");
  check(new Set(players).size === n, "repeated player name");

  check(Array.isArray(entries), "characteristic_function must be a list");
  const values = new Array<number>(2 ** n).fill(0);
  const seen = new Set<number>();
  for (const entry of entries) {
    const { coalition_mask: mask, value } = entry ?? {};
    check(Number.isInteger(mask) && mask >= 0 && mask < values.length, `there is no coalition ${mask}`);
    check(!seen.has(mask), `coalition ${mask} appears twice`);
    check(Number.isFinite(value), `the value of coalition ${mask} must be a finite number`);
    check(mask !== 0 || value === 0, "the empty coalition must be worth 0");
    seen.add(mask);
    values[mask] = value;
  }
  return { players: [...players], values };
}
