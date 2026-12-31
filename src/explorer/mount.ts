/** Drawings written in the HTML of a page: `<div data-drawing="nucleolus" data-game='{ "v": { "AB": 1 } }'></div>`. */

import { draw } from "./draw.js";
import { drawFour } from "./four.js";
import { drawIncomplete } from "./incomplete-drawing.js";
import { drawNegotiation } from "./negotiation.js";
import { drawNucleolus } from "./nucleolus-tutorial.js";
import { drawShapley } from "./shapley-tutorial.js";

/** Functions that can be named in `data-drawing`. */
const drawings = {
  core: draw,
  negotiation: drawNegotiation,
  shapley: drawShapley,
  nucleolus: drawNucleolus,
  incomplete: drawIncomplete,
  four: drawFour,
};

/**
 * Makes the drawings described in the HTML. Elements that already have one are skipped.
 *
 * - `data-drawing`: `core`, `negotiation`, `shapley`, `nucleolus`, `incomplete` or `four`.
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
      drawings[drawing as keyof typeof drawings](element, JSON.parse(game), JSON.parse(options));
    } catch (error) {
      console.error(error);
      element.textContent = String(error);
    }
  }
}
