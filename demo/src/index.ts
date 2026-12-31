/** The demo page, inside the documentation: `<div data-demo></div>`. */

import { onEveryPage } from "../../src/page.js";
import { element } from "./dom.js";
import { OwnGame } from "./own-game.js";
import css from "./page.css";
import { createStories } from "./stories.js";

/** Fills an element with the stories and the place to build a game, in the language of the page. */
function mountDemo(host: HTMLElement): void {
  if (host.shadowRoot) return;
  const lang = document.documentElement.lang.toLowerCase().startsWith("pt") ? "pt" : "en";
  const ownGame = new OwnGame(lang);
  const sections = [...createStories(lang), ownGame.element];

  const links = sections.map((section) => {
    const link = element("a", { href: "#", textContent: section.querySelector("h2")!.textContent });
    link.addEventListener("click", (event) => {
      // The address keeps the game, so the links scroll without changing it.
      event.preventDefault();
      section.scrollIntoView({ behavior: "smooth" });
    });
    return link;
  });

  // The styles of the page and of the documentation do not mix.
  const root = host.attachShadow({ mode: "open" });
  root.append(element("style", { textContent: css }), element("nav", {}, ...links), ...sections);
  if (ownGame.isFromAddress) ownGame.element.scrollIntoView();
}

onEveryPage(() => document.querySelectorAll<HTMLElement>("[data-demo]").forEach(mountDemo));
