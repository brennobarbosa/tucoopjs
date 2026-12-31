/** Buttons and slider that move a drawing from one step to the next. */

import type { Animation } from "./animation.js";
import { animate, prefersStillness } from "./animation.js";
import { button, html } from "./dom.js";
import type { Text } from "./text.js";

export type TimelineOptions = {
  /** Time that each step takes when playing, in milliseconds. */
  stepDuration: number;
  /** Whether there is something to see between two steps. If not, positions are always integers. */
  smooth: boolean;
  /** Called whenever the position changes, or the animation starts or stops. */
  onChange: () => void;
};

/** Position in a sequence of steps: 0 is the start, and `last` is the end of the last step. */
export class Timeline {
  readonly element = html("div", "controls");
  private readonly playButton: HTMLButtonElement;
  private readonly backButton: HTMLButtonElement;
  private readonly nextButton: HTMLButtonElement;
  private readonly slider = html("input");
  private animation: Animation | null = null;
  private current = 0;
  private end = 0;

  constructor(
    private readonly text: Text,
    private readonly options: TimelineOptions
  ) {
    this.playButton = button(text.play, () => this.togglePlay());
    this.playButton.className = "primary";
    this.backButton = button(text.previous, () => this.travel(Math.ceil(this.current) - 1, 0.25));
    this.nextButton = button(text.next, () => this.travel(Math.floor(this.current) + 1, 0.6));
    this.slider.type = "range";
    this.slider.min = "0";
    this.slider.step = options.smooth ? "0.01" : "1";
    this.slider.setAttribute("aria-label", text.progress);
    this.slider.addEventListener("input", () => this.goTo(this.slider.valueAsNumber));
    this.element.append(this.playButton, this.backButton, this.nextButton, this.slider);
  }

  get position(): number {
    return this.current;
  }

  get last(): number {
    return this.end;
  }

  /** Changes the number of steps. Someone who was at the end stays at the end. */
  setLast(last: number): void {
    const wasAtEnd = this.current > 0 && this.current >= this.end;
    this.end = last;
    this.goTo(wasAtEnd ? last : this.current);
  }

  /** Goes straight to a position, and stops any animation. */
  goTo(position: number): void {
    this.stop();
    this.show(position);
  }

  /** Interrupts the animation, without calling `onChange`. */
  stop(): void {
    this.animation?.cancel();
    this.animation = null;
  }

  private togglePlay(): void {
    if (this.animation) {
      this.goTo(this.current);
      return;
    }
    if (this.current >= this.end) this.current = 0;
    this.travel(this.end, 1);
  }

  /** Moves to a position. `slowness` 1 is the pace of the whole animation. */
  private travel(to: number, slowness: number): void {
    const from = this.current;
    const nothingBetween = !this.options.smooth && Math.abs(to - from) <= 1;
    if (nothingBetween || prefersStillness()) {
      this.goTo(to);
      return;
    }
    this.stop();
    const duration = Math.abs(to - from) * this.options.stepDuration * slowness;
    this.animation = animate(duration, (progress) => {
      if (progress === 1) this.animation = null;
      this.show(progress === 1 ? to : from + progress * (to - from));
    });
    this.show(from);
  }

  private show(position: number): void {
    const inside = Math.min(this.end, Math.max(0, position));
    this.current = this.options.smooth ? inside : Math.floor(inside);
    this.slider.max = String(this.end);
    this.slider.value = String(this.current);
    this.slider.disabled = this.playButton.disabled = this.end === 0;
    this.backButton.disabled = this.current <= 0;
    this.nextButton.disabled = this.current >= this.end;
    this.playButton.textContent = this.animation ? this.text.pause : this.text.play;
    this.options.onChange();
  }
}
