/** The point that the person drags in the drawing. */

import { svg } from "./dom.js";
import type { Point } from "./simplex.js";

/** Movement of each arrow key. */
const DIRECTIONS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** A point that follows the pointer and the arrow keys. */
export class DraggablePoint {
  readonly element: SVGGElement;
  private position: Point = { x: 0, y: 0 };
  private isHidden = false;

  /**
   * @param drawing Drawing in which the point moves. A click anywhere brings the point there.
   * @param label Name of the point, for screen readers.
   * @param onMove Called with the position that the person chose. It is up to the caller to `show` the point there.
   */
  constructor(
    private readonly drawing: SVGSVGElement,
    label: string,
    private readonly onMove: (position: Point) => void
  ) {
    this.element = svg("g", { class: "handle", tabindex: 0, role: "slider", "aria-label": label });
    this.element.append(
      svg("circle", { r: 22, fill: "transparent" }), // larger area to touch
      svg("circle", { r: 16, class: "ring" }),
      svg("circle", { r: 10.5, class: "rim" }),
      svg("circle", { r: 10.5, class: "knob" })
    );
    this.element.addEventListener("keydown", (event) => this.moveWithKeyboard(event));
    this.listenToPointer();
  }

  /** Puts the point at a position. The description is read by screen readers. */
  show(position: Point, description: string): void {
    this.position = position;
    this.isHidden = false;
    this.element.style.display = "";
    this.element.setAttribute("transform", `translate(${position.x} ${position.y})`);
    this.element.setAttribute("aria-valuetext", description);
  }

  hide(): void {
    this.isHidden = true;
    this.element.style.display = "none";
  }

  private listenToPointer(): void {
    const { drawing } = this;
    const follow = (event: PointerEvent) => {
      const area = drawing.getBoundingClientRect();
      const { width, height } = drawing.viewBox.baseVal;
      this.onMove({
        x: ((event.clientX - area.left) / area.width) * width,
        y: ((event.clientY - area.top) / area.height) * height,
      });
    };
    let isDragging = false;
    drawing.addEventListener("pointerdown", (event) => {
      if (this.isHidden) return;
      isDragging = true;
      drawing.setPointerCapture(event.pointerId);
      this.element.focus({ preventScroll: true });
      follow(event);
      event.preventDefault();
    });
    drawing.addEventListener("pointermove", (event) => {
      if (isDragging) follow(event);
    });
    const stop = () => {
      isDragging = false;
    };
    drawing.addEventListener("pointerup", stop);
    drawing.addEventListener("pointercancel", stop);
  }

  /** The arrow keys move the point, and with Shift it goes faster. */
  private moveWithKeyboard(event: KeyboardEvent): void {
    const direction = DIRECTIONS[event.key];
    if (!direction) return;
    event.preventDefault();
    const distance = event.shiftKey ? 20 : 4;
    const { x, y } = this.position;
    this.onMove({ x: x + distance * direction.x, y: y + distance * direction.y });
  }
}
