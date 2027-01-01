/** What the step-by-step drawings have in common. */

import { html, svg } from "./dom.js";
import type { Game, GameSource } from "./game.js";
import { withValue } from "./game.js";
import type { CommonOptions } from "./panel.js";
import { createPanel, exportSVG, parseDrawable, valueFields } from "./panel.js";
import { Timeline } from "./timeline.js";

/** A step-by-step drawing on the page. */
export type TutorialDrawing = {
  readonly game: Game;
  /** Shows another game. */
  setGame(game: GameSource): void;
  /** Goes to the end of a step: 0 is the start. */
  goTo(position: number): void;
  /** The current drawing as a standalone SVG file. */
  toSVG(): string;
  /** Removes the drawing from the page. */
  destroy(): void;
};

/** Page with the drawing, the timeline and a text that explains each step. */
export abstract class Tutorial implements TutorialDrawing {
  protected readonly panel;
  protected readonly scene = svg("g");
  protected readonly timeline: Timeline;
  private readonly note = html("p", "note");
  private readonly fields = html("div");

  protected constructor(
    target: HTMLElement | string,
    private current: Game,
    private readonly options: CommonOptions,
    timing: { stepDuration: number; smooth: boolean }
  ) {
    this.panel = createPanel(target, options);
    this.timeline = new Timeline(this.panel.text, { ...timing, onChange: () => this.render() });
    this.note.setAttribute("aria-live", "polite");
    this.panel.drawing.append(this.scene);
    this.panel.figure.append(this.timeline.element, this.note);
    if (options.controls !== false) this.panel.side.append(html("h3", "", this.panel.text.values), this.fields);
  }

  /** Draws the current position of the timeline. */
  protected abstract render(): void;

  /** Computes what is needed to draw a game, and returns its number of steps. */
  protected abstract prepare(game: Game): number;

  /** Called after every change of the game. */
  protected notify(): void {}

  get game(): Game {
    return this.current;
  }

  setGame(input: GameSource): void {
    this.changeGame(parseDrawable(input));
    this.buildFields();
  }

  goTo(position: number): void {
    if (!Number.isFinite(position)) throw new Error("goTo: expected a finite number");
    this.timeline.goTo(position);
  }

  toSVG(): string {
    return exportSVG(this.panel.drawing);
  }

  destroy(): void {
    this.timeline.stop();
    this.panel.root.replaceChildren();
  }

  /** Shows the first game. The subclass calls it at the end of its constructor. */
  protected start(): void {
    this.timeline.setLast(this.prepare(this.current));
    this.buildFields();
  }

  /** Computes the steps again, after a change. */
  protected restart(): void {
    this.timeline.setLast(this.prepare(this.current));
    this.notify();
  }

  protected say(message: string): void {
    // Screen readers read the text again whenever it is set, even if it is the same.
    if (this.note.textContent !== message) this.note.textContent = message;
  }

  private changeGame(game: Game): void {
    this.current = game;
    this.restart();
  }

  private buildFields(): void {
    this.fields.replaceChildren(
      valueFields(this.current, this.panel.text, (mask, value) => this.changeGame(withValue(this.current, mask, value)))
    );
  }
}
