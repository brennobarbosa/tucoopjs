/** Demo page: one story for each drawing, and a place to build a game and take its code. */

import {
  draw,
  drawIncomplete,
  drawNegotiation,
  drawNucleolus,
  drawShapley,
  parseGame,
  parseIncompleteGame,
} from "./dist/index.js";
import { factsOf, negotiationFactsOf } from "./facts.js";
import { PLAYERS, exampleGames, storyGames, variants } from "./games.js";
import { texts } from "./texts.js";

/** The function that makes each drawing of a game with 3 players. */
const drawings = { explore: draw, shapley: drawShapley, nucleolus: drawNucleolus, unknown: drawIncomplete };
/** The stories, in order. */
const storyDrawings = {
  negotiation: drawNegotiation,
  explore: draw,
  shapley: drawShapley,
  power: drawShapley,
  model: drawShapley,
  nucleolus: drawNucleolus,
  unknown: drawIncomplete,
};

const $ = (id) => document.getElementById(id);

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

/** Writes a text with its numbers in bold, because they change with the drawing. */
function write(node, text) {
  if (node.textContent === text) return;
  // The split keeps the numbers at the odd positions.
  const parts = text.split(/([-−]?\d(?:[\d.,]*\d)?%?)/);
  node.replaceChildren(...parts.map((part, k) => (k % 2 ? element("b", { textContent: part }) : part)));
}

// ---- state of the page ----

const state = {
  lang: navigator.language.toLowerCase().startsWith("pt") ? "pt" : "en",
  view: "explore",
  example: "water",
  players: PLAYERS,
  /** Values of the game. Coalitions left out are worth 0. */
  v: exampleGames.water,
  /** Pairs whose value is hidden in the drawing with unknown values. */
  hidden: ["Ana,Caio", "Bia,Caio"],
  /** What is assumed about the hidden pairs. */
  assume: "convex",
};

/** Reads the part of the state that is in the address, so that a link opens the same game. */
function readAddress() {
  const address = new URLSearchParams(location.hash.slice(1));
  if (Object.hasOwn(texts, address.get("lang"))) state.lang = address.get("lang");
  if (Object.hasOwn(drawings, address.get("view"))) state.view = address.get("view");
  if (["superadditive", "convex"].includes(address.get("assume"))) state.assume = address.get("assume");
  if (!address.has("game")) return false;
  try {
    const { players, v } = JSON.parse(address.get("game"));
    const game = parseGame({ players, v });
    if (game.players.length !== 3) return false;
    const [a, b, c] = game.players;
    const hidden = address.has("hidden") ? JSON.parse(address.get("hidden")) : [`${a},${c}`, `${b},${c}`];
    Object.assign(state, { players: [a, b, c], v, hidden, example: null });
    return true;
  } catch (error) {
    console.warn("The game in the link could not be read:", error);
    return false;
  }
}

function writeAddress() {
  const address = new URLSearchParams({
    lang: state.lang,
    view: state.view,
    game: JSON.stringify({ players: state.players, v: state.v }),
  });
  if (state.view === "unknown") {
    address.set("hidden", JSON.stringify(state.hidden));
    address.set("assume", state.assume);
  }
  history.replaceState(null, "", `#${address}`);
}

// ---- stories ----

let shownStories = [];

/** Section with the title, the text and the drawing of a story. The text follows the values of the drawing. */
function createStory(name) {
  const { lang } = state;
  const story = texts[lang].stories[name];
  const facts = name === "negotiation" ? negotiationFactsOf : factsOf;
  const versions = (variants[name] ?? []).map((variant) => ({ ...variant, values: parseGame(variant.game).values }));

  const text = element("p", { className: "text" });
  const chips = versions.map((variant) => {
    const chip = element("button", { type: "button", textContent: variant.name });
    chip.addEventListener("click", () => drawing.setGame(variant.game));
    return chip;
  });
  const place = element("div", { className: "drawing" });
  const section = element("section", { id: name }, element("h2", { textContent: story.title }), text);
  if (chips.length > 0) section.append(element("div", { className: "chips" }, story.choose, ...chips));
  section.append(place);

  const tell = ({ game, assume }) => {
    const variant = versions.find(({ values }) => values.join() === game.values.join()) ?? null;
    chips.forEach((chip, k) => chip.setAttribute("aria-pressed", String(versions[k] === variant)));
    write(text, story.text(facts(game, lang), { assume, variant }));
  };
  const drawing = storyDrawings[name](place, storyGames[name][lang] ?? storyGames[name], {
    lang,
    assume: "convex",
    // The values of a vote come from the seats, so they are not edited one by one.
    controls: name !== "power",
    onChange: tell,
  });
  tell(drawing);
  return { section, drawing };
}

function showStories() {
  shownStories.forEach(({ drawing }) => drawing.destroy());
  shownStories = Object.keys(storyDrawings).map(createStory);
  const sections = shownStories.map(({ section }) => section);
  $("stories").replaceChildren(...sections);

  // The address keeps the game, so these links scroll without changing it.
  const links = [...sections, $("yours")].map((section) => {
    const link = element("a", { href: `#${section.id}`, textContent: section.querySelector("h2").textContent });
    link.addEventListener("click", (event) => {
      event.preventDefault();
      section.scrollIntoView({ behavior: "smooth" });
    });
    return link;
  });
  $("contents").replaceChildren(...links);
}

// ---- the game of the person ----

let ownDrawing = null;

/** The game on the screen, in the format of the library. */
function ownGame() {
  if (state.view !== "unknown") return { players: state.players, v: state.v };
  const unknown = Object.fromEntries(state.hidden.map((pair) => [pair, null]));
  return { players: state.players, v: { ...state.v, ...unknown } };
}

/** Keeps the changes made in the drawing. A hidden value stays in `v`, to come back in the other drawings. */
function keep(game) {
  const v = {};
  state.hidden = [];
  game.values.forEach((value, mask) => {
    const names = game.players.filter((_, i) => mask & (1 << i)).join(",");
    if (value === null) state.hidden.push(names);
    const kept = value ?? state.v[names] ?? 0;
    if (kept !== 0) v[names] = Number(kept.toPrecision(12));
  });
  state.v = v;
}

function showCode() {
  const call = drawings[state.view].name;
  const { players, v } = ownGame();
  const values = Object.entries(v).map(([names, value]) => `    ${JSON.stringify(names)}: ${value},`);
  $("code").textContent = [
    `import { ${call} } from "tucoopjs";`,
    "",
    `${call}("#game", {`,
    `  players: ${JSON.stringify(players)},`,
    "  v: {",
    ...values,
    "  },",
    state.view === "unknown" ? `}, { assume: "${state.assume}" });` : "});",
  ].join("\n");
  $("shared").textContent = "";
}

/** Buttons in which only one is active. */
function chips(names, active, choose) {
  return Object.entries(names).map(([id, name]) => {
    const chip = element("button", { type: "button", textContent: name });
    chip.setAttribute("aria-pressed", String(id === active));
    chip.addEventListener("click", () => {
      choose(id);
      showOwn();
    });
    return chip;
  });
}

/** What the example is about or, once its values change, what each group is worth. */
function showAbout() {
  const t = texts[state.lang];
  const facts = factsOf(parseIncompleteGame(ownGame()), state.lang);
  write($("about"), state.example ? t.examples[state.example][1] : t.describe(facts));
}

/** Forgets the example if its values have changed. */
function checkExample() {
  if (!state.example) return;
  const valuesOf = (v) => parseGame({ players: state.players, v }).values.join();
  if (valuesOf(state.v) === valuesOf(exampleGames[state.example])) return;
  state.example = null;
  for (const chip of $("examples").children) chip.setAttribute("aria-pressed", "false");
}

function showOwn() {
  const t = texts[state.lang];
  const exampleNames = Object.fromEntries(Object.entries(t.examples).map(([id, [name]]) => [id, name]));
  const chooseExample = (id) =>
    Object.assign(state, {
      example: id,
      players: PLAYERS,
      v: exampleGames[id],
      hidden: ["Ana,Caio", "Bia,Caio"],
    });
  $("examples").replaceChildren(...chips(exampleNames, state.example, chooseExample));
  $("views").replaceChildren(...chips(t.views, state.view, (id) => (state.view = id)));
  showAbout();

  ownDrawing?.destroy();
  ownDrawing = drawings[state.view]("#game", ownGame(), {
    lang: state.lang,
    assume: state.assume,
    onChange: ({ game, assume = state.assume }) => {
      state.assume = assume;
      // The complete drawings know nothing about hidden pairs, so the list is kept for later.
      const { hidden } = state;
      keep(game);
      if (state.view !== "unknown") state.hidden = hidden;
      checkExample();
      showAbout();
      showCode();
      writeAddress();
    },
  });
  showCode();
}

// ---- page ----

function show() {
  const t = texts[state.lang];
  document.documentElement.lang = state.lang === "pt" ? "pt-BR" : "en";
  for (const node of document.querySelectorAll("[data-text]")) node.textContent = t[node.dataset.text];
  $("lang").textContent = t.other;
  showStories();
  showOwn();
}

$("lang").addEventListener("click", (event) => {
  event.preventDefault();
  state.lang = state.lang === "pt" ? "en" : "pt";
  show();
  writeAddress();
});
$("share").addEventListener("click", async () => {
  const t = texts[state.lang];
  writeAddress();
  try {
    await navigator.clipboard.writeText(location.href);
    $("shared").textContent = t.copied;
  } catch {
    $("shared").textContent = t.failed;
  }
});

const hasOwnGame = readAddress();
show();
if (hasOwnGame) $("yours").scrollIntoView();
