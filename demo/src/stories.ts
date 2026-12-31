/** The stories of the demo page: a title, a text that follows the values, and a drawing. */

import {
  draw,
  drawFour,
  drawIncomplete,
  drawNegotiation,
  drawNucleolus,
  drawShapley,
  parseGame,
} from "../../src/explorer/index.js";
import type { Assumption, FourDrawing, GameInput, IncompleteGame } from "../../src/explorer/index.js";
import { chip, element, setActive, write } from "./dom.js";
import { cutFactsOf, factsOf, negotiationFactsOf } from "./facts.js";
import { company, companyWithUnknowns, estates, houseGame, largerCompany, partnership, votes } from "./games.js";
import type { Lang } from "./texts.js";
import { texts } from "./texts.js";

/** Creates every story, in order. */
export function createStories(lang: Lang): HTMLElement[] {
  const stories = texts[lang].stories;

  return [
    createStory(stories.negotiation, (place, tell) => {
      const show = ({ game }: { game: IncompleteGame }) =>
        tell(stories.negotiation.text(negotiationFactsOf(game, lang)));
      show(drawNegotiation(place, partnership, { lang, onChange: show }));
    }),

    createStory(stories.explore, (place, tell) => {
      const show = ({ game }: { game: IncompleteGame }) => tell(stories.explore.text(factsOf(game, lang)));
      show(draw(place, company, { lang, onChange: show }));
    }),

    createStory(stories.shapley, (place, tell) => {
      const show = ({ game }: { game: IncompleteGame }) => tell(stories.shapley.text(factsOf(game, lang)));
      show(drawShapley(place, company, { lang, onChange: show }));
    }),

    createStory(stories.power, (place, tell) => {
      const [first] = votes;
      // The values come from the seats, so they are not edited one by one.
      const drawing = drawShapley(place, first.game, { lang, controls: false });
      const versions = createVersions(stories.power.choose, votes, ({ seats, game }) => {
        drawing.setGame(game);
        tell(stories.power.text(factsOf(drawing.game, lang), seats));
      });
      place.before(versions.element);
      versions.choose(first);
    }),

    createStory(stories.model, (place, tell) => {
      const show = ({ game }: { game: IncompleteGame }) => tell(stories.model.text(factsOf(game, lang)));
      show(drawShapley(place, houseGame(stories.model.features), { lang, onChange: show }));
    }),

    createStory(stories.nucleolus, (place, tell) => {
      const [first] = estates;
      const show = ({ game }: { game: IncompleteGame }) => {
        const estate = estates.find((version) => isSameGame(version.game, game)) ?? null;
        versions.mark(estate);
        tell(stories.nucleolus.text(factsOf(game, lang), estate !== null));
      };
      const drawing = drawNucleolus(place, first.game, { lang, onChange: show });
      const versions = createVersions(stories.nucleolus.choose, estates, ({ game }) => drawing.setGame(game));
      place.before(versions.element);
      show(drawing);
    }),

    createStory(stories.four, (place, tell) => {
      const show = (state: Pick<FourDrawing, "game" | "allocation" | "fixed">) =>
        tell(stories.four.text(cutFactsOf(state, lang)));
      show(drawFour(place, largerCompany, { lang, onChange: show }));
    }),

    createStory(stories.unknown, (place, tell) => {
      const show = ({ game, assume }: { game: IncompleteGame; assume: Assumption }) =>
        tell(stories.unknown.text(factsOf(game, lang), assume));
      show(drawIncomplete(place, companyWithUnknowns, { lang, assume: "convex", onChange: show }));
    }),
  ];
}

const isSameGame = (input: GameInput, { values }: IncompleteGame): boolean =>
  parseGame(input).values.every((value, mask) => value === values[mask]);

/**
 * Section with the title and the text of a story.
 *
 * @param fill Makes the drawing in `place`, and calls `tell` with the text whenever it changes.
 */
function createStory(
  { title }: { title: string },
  fill: (place: HTMLElement, tell: (text: string) => void) => void
): HTMLElement {
  const text = element("p", { className: "text" });
  const place = element("div", { className: "drawing" });
  const section = element("section", {}, element("h2", { textContent: title }), text, place);
  fill(place, (message) => write(text, message));
  return section;
}

/** Buttons with the versions of a story. */
function createVersions<Version extends { name: string }>(
  label: string,
  versions: readonly Version[],
  onChoose: (version: Version) => void
) {
  const mark = (active: Version | null) => versions.forEach((version, k) => setActive(chips[k], version === active));
  const choose = (version: Version) => {
    mark(version);
    onChoose(version);
  };
  const chips = versions.map((version) => chip(version.name, () => choose(version)));
  return { element: element("div", { className: "chips" }, label, ...chips), mark, choose };
}
