/**
 * Script for pages: `<script type="module" src="page.js"></script>` makes every drawing described in the HTML.
 *
 * See `mountDrawings` and `mountPython` for the attributes.
 */

import { mountDrawings } from "./mount.js";
import { mountPython } from "./python.js";

declare global {
  /** Stream of pages of Material for MkDocs, which changes the content without loading a new page. */
  var document$: { subscribe(action: () => void): void } | undefined;
}

/** Runs an action when the page is ready and, in Material for MkDocs, whenever its content changes. */
export function onEveryPage(action: () => void): void {
  if (globalThis.document$) globalThis.document$.subscribe(action);
  else action(); // modules run after the HTML is read
}

onEveryPage(() => {
  mountDrawings();
  mountPython();
});
