/** Drawings written in the HTML of a page: `<div data-drawing="nucleolus" data-game='{ "v": { "AB": 1 } }'></div>`. */

import { drawBargaining } from "./bargaining-drawing.js";
import { draw } from "./draw.js";
import { drawFour } from "./four.js";
import type { GameSource } from "./game.js";
import { drawIncomplete } from "./incomplete-drawing.js";
import { drawKernel } from "./kernel-tutorial.js";
import { drawModiclus } from "./modiclus-tutorial.js";
import { drawNegotiation } from "./negotiation.js";
import { drawNucleolus } from "./nucleolus-tutorial.js";
import { drawShapley } from "./shapley-tutorial.js";

/** Functions that can be named in `data-drawing`. */
const drawings = {
  core: draw,
  negotiation: drawNegotiation,
  shapley: drawShapley,
  nucleolus: drawNucleolus,
  kernel: drawKernel,
  bargaining: drawBargaining,
  modiclus: drawModiclus,
  incomplete: drawIncomplete,
  four: drawFour,
};

/** The drawings made from the HTML, to change them later. */
const mounted = new WeakMap<Element, { setGame(game: GameSource): void }>();

/**
 * Makes the drawings described in the HTML. Elements that already have one are skipped.
 *
 * - `data-drawing`: `core`, `negotiation`, `shapley`, `nucleolus`, `kernel`, `bargaining`, `modiclus`,
 *   `incomplete` or `four`.
 * - `data-game`: the game, in JSON, as the drawing functions receive it.
 * - `data-options`: the options, in JSON. Optional.
 *
 * A mistake in one element is shown in its place and does not stop the others.
 */
export function mountDrawings(page: ParentNode = document): void {
  for (const element of page.querySelectorAll<HTMLElement>("[data-drawing]")) {
    if (element.shadowRoot) continue;
    try {
      const { drawing = "", game = "", options = "{}" } = element.dataset;
      if (!Object.hasOwn(drawings, drawing)) {
        throw new Error(`Unknown drawing "${drawing}": expected ${Object.keys(drawings).join(", ")}`);
      }
      const make = drawings[drawing as keyof typeof drawings];
      const handle = make(element, JSON.parse(game), JSON.parse(options));
      // The drawing of incomplete games does not accept a complete one.
      if (!("assume" in handle)) mounted.set(element, handle);
    } catch (error) {
      console.error(error);
      element.textContent = String(error);
    }
  }
}

/**
 * Changes the game of a drawing made by `mountDrawings`.
 *
 * @throws If the game does not suit the drawing, for example because of the number of players.
 */
export function redraw(element: Element, game: GameSource): void {
  mounted.get(element)?.setGame(game);
}
