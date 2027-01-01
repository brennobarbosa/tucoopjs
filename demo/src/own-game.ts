/** The part of the demo page in which people build a game, and take its code or a link to it. */

import {
  draw,
  drawBargaining,
  drawIncomplete,
  drawKernel,
  drawModiclus,
  drawNucleolus,
  drawShapley,
  parseGame,
  parseIncompleteGame,
} from "../../src/index.js";
import type { Assumption, IncompleteGame } from "../../src/index.js";
import { chip, element, setActive, write } from "./dom.js";
import { factsOf } from "./facts.js";
import { exampleGame, exampleIds } from "./games.js";
import type { Example } from "./games.js";
import type { Lang } from "./texts.js";
import { texts } from "./texts.js";

/** Functions that the person can choose. The name is written in the code to copy. */
const views = {
  explore: { name: "draw", make: draw },
  shapley: { name: "drawShapley", make: drawShapley },
  nucleolus: { name: "drawNucleolus", make: drawNucleolus },
  kernel: { name: "drawKernel", make: drawKernel },
  bargaining: { name: "drawBargaining", make: drawBargaining },
  modiclus: { name: "drawModiclus", make: drawModiclus },
  unknown: { name: "drawIncomplete", make: drawIncomplete },
} as const;
type View = keyof typeof views;

const isView = (name: string | null): name is View => name !== null && Object.hasOwn(views, name);
const isAssumption = (name: string | null): name is Assumption => name === "superadditive" || name === "convex";
const keysOf = <Key extends string>(object: Record<Key, unknown>) => Object.keys(object) as Key[];

/** The pairs of the last player, which are the first to be hidden. */
const lastPairs = ([a, b, c]: readonly string[]): string[] => [`${a},${c}`, `${b},${c}`];

export class OwnGame {
  readonly element: HTMLElement;
  /** Whether the address of the page had a game. */
  readonly isFromAddress: boolean;

  private view: View = "explore";
  /** Example on the screen, or null if its values were changed. */
  private example: Example | null = null;
  private players: string[] = [];
  /** Values of the game. Coalitions left out are worth 0. */
  private v: Record<string, number> = {};
  /** Pairs whose value is hidden in the drawing with unknown values. */
  private hidden: string[] = [];
  /** What is assumed about the hidden pairs. */
  private assume: Assumption = "convex";
  private drawing: { destroy(): void } | null = null;

  private readonly text;
  private readonly about = element("p", { className: "text" });
  private readonly place = element("div", { className: "drawing" });
  private readonly code = element("code");
  private readonly shared = element("span", { role: "status" });
  private readonly exampleChips = new Map<Example, HTMLElement>();
  private readonly viewChips = new Map<View, HTMLElement>();

  constructor(private readonly lang: Lang) {
    this.text = texts[lang];
    this.isFromAddress = this.readAddress();
    if (!this.isFromAddress) this.useExample("water");
    this.element = this.createSection();
    this.show();
  }

  private createSection(): HTMLElement {
    const { text } = this;
    for (const id of exampleIds) {
      this.exampleChips.set(
        id,
        chip(text.examples[id].name, () => {
          this.useExample(id);
          this.show();
        })
      );
    }
    for (const id of keysOf(views)) {
      this.viewChips.set(
        id,
        chip(text.views[id], () => {
          this.view = id;
          this.show();
        })
      );
    }
    return element(
      "section",
      {},
      element("h2", { textContent: text.yours }),
      element("p", { className: "text", textContent: text.yoursText }),
      element("div", { className: "chips" }, text.start, ...this.exampleChips.values()),
      this.about,
      element("div", { className: "chips" }, text.see, ...this.viewChips.values()),
      this.place,
      element("h3", { textContent: text.use }),
      element("p", { className: "text", textContent: text.useText }),
      element("pre", {}, this.code),
      chip(text.share, () => void this.share()),
      " ",
      this.shared
    );
  }

  // ---- game ----

  /** The game on the screen, in the format of the library. */
  private get input() {
    const unknown = this.view === "unknown" ? this.hidden.map((pair) => [pair, null]) : [];
    return { players: this.players, v: { ...this.v, ...Object.fromEntries(unknown) } };
  }

  private useExample(example: Example): void {
    const { players } = this.text.examples[example];
    this.example = example;
    this.players = [...players];
    // Groups worth 0 are left out, to keep the code to copy short.
    const values = Object.entries(exampleGame(example, players).v);
    this.v = Object.fromEntries(values.filter(([, value]) => value !== 0));
    this.hidden = lastPairs(players);
  }

  /** Keeps the changes made in the drawing. */
  private keep({ players, values }: IncompleteGame): void {
    const v: Record<string, number> = {};
    const hidden: string[] = [];
    values.forEach((value, mask) => {
      const names = players.filter((_, i) => mask & (1 << i)).join(",");
      if (value === null) hidden.push(names);
      // A hidden value stays in `v`, to come back in the other drawings.
      const kept = value ?? this.v[names] ?? 0;
      if (kept !== 0) v[names] = Number(kept.toPrecision(12));
    });
    this.v = v;
    // The complete drawings know nothing about hidden pairs, so the list is kept for later.
    if (this.view === "unknown") this.hidden = hidden;
    if (this.example && !this.isExample(this.example)) this.example = null;
  }

  private isExample(example: Example): boolean {
    const original = parseGame(exampleGame(example, this.players));
    return parseGame({ players: this.players, v: this.v }).values.join() === original.values.join();
  }

  // ---- page ----

  private show(): void {
    this.drawing?.destroy();
    this.drawing = views[this.view].make(this.place, this.input, {
      lang: this.lang,
      assume: this.assume,
      onChange: ({ game, assume }: { game: IncompleteGame; assume?: Assumption }) => {
        this.assume = assume ?? this.assume;
        this.keep(game);
        this.describe();
        this.writeAddress();
      },
    });
    this.describe();
  }

  /** Updates everything around the drawing. */
  private describe(): void {
    const { text, example } = this;
    this.exampleChips.forEach((button, id) => setActive(button, id === example));
    this.viewChips.forEach((button, id) => setActive(button, id === this.view));
    const about = example
      ? text.examples[example].about
      : text.describe(factsOf(parseIncompleteGame(this.input), this.lang));
    write(this.about, about);
    this.code.textContent = this.sourceCode();
    this.shared.textContent = "";
  }

  private sourceCode(): string {
    const { name } = views[this.view];
    const { players, v } = this.input;
    return [
      `import { ${name} } from "tucoopjs";`,
      "",
      `${name}("#game", {`,
      `  players: ${JSON.stringify(players)},`,
      "  v: {",
      ...Object.entries(v).map(([names, value]) => `    ${JSON.stringify(names)}: ${value},`),
      "  },",
      this.view === "unknown" ? `}, { assume: "${this.assume}" });` : "});",
    ].join("\n");
  }

  // ---- link ----

  /** Reads the game that is in the address, so that a link opens it. Returns whether there was one. */
  private readAddress(): boolean {
    const address = new URLSearchParams(location.hash.slice(1));
    const [view, assume, game] = [address.get("view"), address.get("assume"), address.get("game")];
    if (game === null) return false;
    try {
      const { players, v } = JSON.parse(game);
      const parsed = parseGame({ players, v });
      if (parsed.players.length !== 3) return false;
      this.players = [...parsed.players];
      this.v = v;
      this.hidden = JSON.parse(address.get("hidden") ?? JSON.stringify(lastPairs(parsed.players)));
      this.example = null;
      if (isView(view)) this.view = view;
      if (isAssumption(assume)) this.assume = assume;
      return true;
    } catch (error) {
      console.warn("The game in the link could not be read:", error);
      return false;
    }
  }

  private writeAddress(): void {
    const address = new URLSearchParams({
      view: this.view,
      game: JSON.stringify({ players: this.players, v: this.v }),
    });
    if (this.view === "unknown") {
      address.set("hidden", JSON.stringify(this.hidden));
      address.set("assume", this.assume);
    }
    history.replaceState(history.state, "", `#${address}`);
  }

  private async share(): Promise<void> {
    this.writeAddress();
    try {
      await navigator.clipboard.writeText(location.href);
      this.shared.textContent = this.text.copied;
    } catch {
      this.shared.textContent = this.text.failed;
    }
  }
}
