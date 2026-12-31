/** Animations with `requestAnimationFrame`. */

/** Something that can be interrupted. */
export type Animation = { cancel(): void };

/** Whether the person asked the system for less motion. */
export const prefersStillness = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Calls `onFrame` with the progress of the animation, from 0 to 1.
 *
 * The last call always has progress 1, unless the animation is cancelled.
 */
export function animate(milliseconds: number, onFrame: (progress: number) => void): Animation {
  const start = performance.now();
  let request = requestAnimationFrame(function frame(now) {
    const progress = milliseconds > 0 ? Math.min(1, Math.max(0, (now - start) / milliseconds)) : 1;
    if (progress < 1) request = requestAnimationFrame(frame);
    onFrame(progress);
  });
  return { cancel: () => cancelAnimationFrame(request) };
}
