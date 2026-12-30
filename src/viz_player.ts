/**
 * Module: viz_player
 *
 * High-level Canvas 2D player for the browser.
 * - CanvasVizPlayer: handles resize, hover picking, optional blocking-region overlay (n=3), and playback.
 * Uses AnimationPlayer (player.ts) and the low-level drawing in viz_draw.ts.
 */

import type { AnimationSpec } from "./types.js";
import { AnimationPlayer } from "./player.js";
import { drawTU, type DrawHit, type DrawOptions } from "./viz_draw.js";
import { baryToAllocation, excessForCoalition, formatCoalition, maxExcess, playerLabels } from "./viz_math.js";
import { buildLayout, pointToBarycentricIfInside } from "./viz_layout.js";

/**
 * Hover information returned by `CanvasVizPlayer`.
 *
 * `blockingCoalition*` is computed via maximum excess (v(S) - x(S)):
 * the coalition with highest excess is an intuitive stability “certificate”.
 */

export type HoverInfo = {
  kind: "solution" | "core_vertex" | "frame" | "cursor";
  id: string;
  allocation: number[];
  maxExcess: number;
  blockingCoalitionMask: number;
  blockingCoalitionLabel: string;
  vS: number;
  xS: number;
};

/**
 * Options for `CanvasVizPlayer` (Canvas 2D).
 */

export type CanvasVizOptions = {
  /** Initial series to play. If omitted, uses the first series in the spec. */
  seriesId?: string;
  /** If true, loops when time passes the end. */
  loop?: boolean;
  /** Drawing options (padding, colors, camera, etc.). */
  draw?: DrawOptions;
  // Pick radius in CSS pixels.
  hoverRadiusPx?: number;
  // Called when hover target changes.
  onHover?: (info: HoverInfo | null) => void;
  /**
   * Optional built-in hover tooltip UI (does not replace `onHover`).
   *
   * When enabled, the player creates a `<div>` and positions it near the cursor on hover.
   * Users can still use `onHover` to drive any other UI (tables, side panels, etc.).
   */
  hoverTooltip?:
    | boolean
    | {
        enabled?: boolean;
        followCursor?: boolean;
        offsetX?: number;
        offsetY?: number;
        className?: string;
        container?: HTMLElement;
        formatter?: (info: HoverInfo) => string;
      };
  // Enable click-and-drag camera rotation for n=4 projections.
  enableCameraDrag?: boolean;
  // Enable blocking-region overlay (n=3). You can also toggle later via setter.
  enableBlockingRegionOverlay?: boolean;
};

/**
 * High-level Canvas 2D player (DOM):
 * - auto resize (ResizeObserver)
 * - hover picking (targets + cursor->allocation for n=2/3)
 * - playback via `requestAnimationFrame`
 */

export class CanvasVizPlayer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private spec: AnimationSpec;
  private player: AnimationPlayer;
  private opts: CanvasVizOptions;
  private raf: number | null = null;
  private lastTs: number | null = null;
  private running = false;
  private lastHits: DrawHit[] = [];
  private hoverActive = false;
  private currentT = 0;
  private hoverBlockingMask: number | null = null;
  private blockingOverlayEnabled: boolean;
  private cleanup: Array<() => void> = [];
  private tooltipEl: HTMLDivElement | null = null;
  private tooltipFollowCursor = true;
  private tooltipOffsetX = 14;
  private tooltipOffsetY = 14;
  private tooltipFormatter: ((info: HoverInfo) => string) | null = null;
  private lastClientX = 0;
  private lastClientY = 0;

  // Camera state (used for n=4 projection).
  private yaw = -0.7;
  private pitch = 0.6;

  /**
   * Creates the player and performs an initial render.
   *
   * Tip: call `parseAnimationSpec(raw)` before passing the spec here to get
   * runtime validation with readable error messages.
   */

  constructor(canvas: HTMLCanvasElement, spec: AnimationSpec, opts: CanvasVizOptions = {}) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context not available");
    this.canvas = canvas;
    this.ctx = ctx;
    this.spec = spec;
    this.opts = opts;
    this.player = new AnimationPlayer(spec, { seriesId: opts.seriesId, loop: opts.loop });
    this.blockingOverlayEnabled = opts.enableBlockingRegionOverlay ?? true;
    this.applyCamera(opts.draw?.camera);

    this.initTooltip();
    this.attachResize();
    this.attachHover();
    this.attachCameraDrag();
    this.renderFrame(0);
  }

  private applyCamera(camera: DrawOptions["camera"]): void {
    if (camera?.yaw !== undefined) this.yaw = camera.yaw;
    if (camera?.pitch !== undefined) this.pitch = camera.pitch;
  }

  private initTooltip(): void {
    const cfg = this.opts.hoverTooltip;
    const enabled = typeof cfg === "boolean" ? cfg : (cfg?.enabled ?? false);
    if (!enabled) return;

    const container = typeof cfg === "object" && cfg.container ? cfg.container : document.body;
    if (!container) return;

    this.tooltipFollowCursor = typeof cfg === "object" ? (cfg.followCursor ?? true) : true;
    this.tooltipOffsetX = typeof cfg === "object" ? (cfg.offsetX ?? 14) : 14;
    this.tooltipOffsetY = typeof cfg === "object" ? (cfg.offsetY ?? 14) : 14;
    this.tooltipFormatter = typeof cfg === "object" ? (cfg.formatter ?? null) : null;
    const className = typeof cfg === "object" ? (cfg.className ?? "tucoopjs-tooltip") : "tucoopjs-tooltip";

    const el = document.createElement("div");
    el.className = className;
    el.style.position = "fixed";
    el.style.display = "none";
    el.style.zIndex = "50";
    el.style.pointerEvents = "none";
    el.style.whiteSpace = "pre";
    // Default styling (override via CSS using `className`).
    el.style.padding = "8px 10px";
    el.style.borderRadius = "10px";
    el.style.border = "1px solid rgba(255,255,255,0.12)";
    el.style.background = "rgba(0,0,0,0.55)";
    el.style.color = "#fff";
    el.style.backdropFilter = "blur(8px)";
    el.style.fontSize = "12px";
    el.style.lineHeight = "1.25";

    container.appendChild(el);
    this.tooltipEl = el;
    this.cleanup.push(() => el.remove());
  }

  private setTooltipVisible(visible: boolean): void {
    if (!this.tooltipEl) return;
    this.tooltipEl.style.display = visible ? "block" : "none";
  }

  private setTooltipText(text: string): void {
    if (!this.tooltipEl) return;
    this.tooltipEl.textContent = text;
  }

  private moveTooltip(clientX: number, clientY: number): void {
    if (!this.tooltipEl) return;
    this.tooltipEl.style.left = clientX + this.tooltipOffsetX + "px";
    this.tooltipEl.style.top = clientY + this.tooltipOffsetY + "px";
  }

  destroy(): void {
    // Stop any scheduled animation and detach DOM listeners/observers.
    this.pause();
    for (const fn of this.cleanup.splice(0)) {
      try {
        fn();
      } catch {
        // ignore
      }
    }
  }

  getSeriesIds(): string[] {
    return this.player.getSeriesIds();
  }

  setSeries(seriesId: string): void {
    this.player.setSeries(seriesId);
    this.renderFrame(0);
  }

  setDrawOptions(patch: Partial<DrawOptions>): void {
    this.opts = { ...this.opts, draw: { ...(this.opts.draw ?? {}), ...patch } };
    this.applyCamera(patch.camera);
    this.renderFrame(this.currentT);
  }

  setBlockingRegionOverlayEnabled(enabled: boolean): void {
    this.blockingOverlayEnabled = enabled;
    if (!enabled) this.hoverBlockingMask = null;
    this.renderFrame(this.currentT);
  }

  /** Whether playback is running (it stops by itself at the end when `loop` is false). */
  isPlaying(): boolean {
    return this.running;
  }

  /** Current playback time in seconds. */
  getCurrentTime(): number {
    return this.currentT;
  }

  /** Starts or resumes playback from the current time. Restarts if a non-looping series has ended. */
  play(): void {
    if (this.running) return;
    const loop = this.opts.loop ?? true;
    if (!loop && this.currentT >= this.player.getDuration()) this.currentT = 0;
    this.running = true;
    this.lastTs = null;
    const tick = (ts: number) => {
      if (!this.running) return;
      // Advance incrementally so that pausing, seeking (renderFrame) and setSeries just work.
      const dt = this.lastTs === null ? 0 : Math.max(0, ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const duration = this.player.getDuration();
      const t = this.currentT + dt;
      if (!loop && t >= duration) {
        this.renderFrame(duration);
        this.pause();
        return;
      }
      this.renderFrame(t);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  pause(): void {
    this.running = false;
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  renderFrame(t: number): void {
    this.currentT = t;
    const frame = this.player.frameAt(t);
    const drawOpts: DrawOptions = {
      ...(this.opts.draw ?? {}),
      activeSeriesId: this.player.getActiveSeriesId(),
      camera: { ...(this.opts.draw?.camera ?? {}), yaw: this.yaw, pitch: this.pitch },
      blockingRegionMask: this.hoverBlockingMask ?? undefined,
    };
    const res = drawTU(this.ctx, this.spec, frame, drawOpts);
    this.lastHits = res.hits;
  }

  private attachResize(): void {
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
        this.renderFrame(this.currentT);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(this.canvas);
    this.cleanup.push(() => ro.disconnect());
  }

  private attachHover(): void {
    const labels = playerLabels(this.spec);
    const hoverRadius = this.opts.hoverRadiusPx ?? 12;
    // Avoid flicker around stability boundaries by using hysteresis on the overlay toggle.
    // (These values are in the same units as `maxExcess`: payoffs.)
    const overlayTolOn = 5e-3;
    const overlayTolOff = 2e-3;
    // Avoid rapid switching between different blocking coalitions near boundaries.
    const maskSwitchTol = 5e-3;
    let stableMask: number | null = null;

    const toCanvas = (evt: PointerEvent): { x: number; y: number } => {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      return { x: (evt.clientX - rect.left) * dpr, y: (evt.clientY - rect.top) * dpr };
    };

    const computeInfoFromAllocation = (kind: HoverInfo["kind"], id: string, allocation: number[]): HoverInfo => {
      let ex = maxExcess(this.spec, allocation);

      if (stableMask === null) {
        stableMask = ex.mask;
      } else if (stableMask !== ex.mask) {
        const exStable = excessForCoalition(this.spec, allocation, stableMask);
        if (ex.excess < exStable.excess + maskSwitchTol) {
          ex = exStable;
        } else {
          stableMask = ex.mask;
        }
      }
      return {
        kind,
        id,
        allocation,
        maxExcess: ex.excess,
        blockingCoalitionMask: ex.mask,
        blockingCoalitionLabel: formatCoalition(ex.mask, labels),
        vS: ex.vS,
        xS: ex.xS,
      };
    };

    const computeInfo = (hit: DrawHit): HoverInfo => {
      return computeInfoFromAllocation(hit.kind, hit.id, hit.allocation);
    };

    let lastKey = "";

    const onMove = (evt: PointerEvent) => {
      this.lastClientX = evt.clientX;
      this.lastClientY = evt.clientY;
      const p = toCanvas(evt);
      let best: DrawHit | null = null;
      let bestD2 = Infinity;
      const r2 = hoverRadius * hoverRadius * (window.devicePixelRatio || 1) * (window.devicePixelRatio || 1);
      for (const h of this.lastHits) {
        const dx = h.point.x - p.x;
        const dy = h.point.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2 && d2 <= r2) {
          bestD2 = d2;
          best = h;
        }
      }
      // If not hovering a known target, treat the cursor as an allocation in the imputation simplex (n=2/3).
      let info: HoverInfo | null = null;
      if (best) {
        info = computeInfo(best);
      } else {
        try {
          const drawOpts: DrawOptions = {
            ...(this.opts.draw ?? {}),
            camera: { ...(this.opts.draw?.camera ?? {}), yaw: this.yaw, pitch: this.pitch },
          };
          const pad = drawOpts.padding ?? 40;
          const layout = buildLayout(this.spec, this.canvas.width, this.canvas.height, pad, drawOpts.camera);
          if (layout.imp.feasible && (layout.n === 2 || layout.n === 3)) {
            const bary = pointToBarycentricIfInside(layout, { x: p.x, y: p.y }, 1e-3);
            if (bary) {
              const alloc = baryToAllocation(bary, layout.imp);
              info = computeInfoFromAllocation("cursor", "cursor", alloc);
            }
          }
        } catch {
          info = null;
        }
      }

      const key = info
        ? `${info.kind}:${info.id}:${info.blockingCoalitionMask}:${info.maxExcess.toFixed(6)}:${info.allocation.map((z) => z.toFixed(4)).join(",")}`
        : "";
      if (key !== lastKey) {
        lastKey = key;
        this.hoverActive = info !== null;

        // Show blocking region overlay only when the point is actually unstable (max excess > 0),
        // but apply hysteresis to avoid rapid toggling near the boundary.
        const prev = this.hoverBlockingMask;
        let next: number | null = prev;
        if (!this.blockingOverlayEnabled || !info) {
          next = null;
        } else if (prev === null) {
          next = info.maxExcess > overlayTolOn ? info.blockingCoalitionMask : null;
        } else {
          next = info.maxExcess < overlayTolOff ? null : info.blockingCoalitionMask;
        }

        if (next !== prev) {
          this.hoverBlockingMask = next;
          this.renderFrame(this.currentT);
        }

        if (this.tooltipEl) {
          if (info) {
            const fmt =
              this.tooltipFormatter ??
              ((h: HoverInfo) =>
                `${h.kind}  x=[${h.allocation.map((z) => (Number.isFinite(z) ? z.toFixed(2) : "NaN")).join(", ")}]\n` +
                `maxExcess=${h.maxExcess.toFixed(2)}  blocker=${h.blockingCoalitionLabel}`);
            this.setTooltipText(fmt(info));
            this.setTooltipVisible(true);
            this.moveTooltip(this.lastClientX, this.lastClientY);
          } else {
            this.setTooltipVisible(false);
          }
        }
        this.opts.onHover?.(info);
      }

      // Follow cursor even if the hovered object didn't change.
      if (this.tooltipEl && this.tooltipFollowCursor && this.tooltipEl.style.display !== "none") {
        this.moveTooltip(this.lastClientX, this.lastClientY);
      }
    };

    const onLeave = () => {
      this.setTooltipVisible(false);
      if (this.hoverActive) {
        this.hoverActive = false;
        this.opts.onHover?.(null);
      }
      stableMask = null;
      this.hoverBlockingMask = null;
      this.renderFrame(this.currentT);
      lastKey = "";
    };

    this.canvas.addEventListener("pointermove", onMove);
    this.canvas.addEventListener("pointerleave", onLeave);
    this.cleanup.push(() => this.canvas.removeEventListener("pointermove", onMove));
    this.cleanup.push(() => this.canvas.removeEventListener("pointerleave", onLeave));
  }

  private attachCameraDrag(): void {
    const enable = this.opts.enableCameraDrag ?? true;
    if (!enable) return;

    const n = this.spec.game.n_players;
    if (n !== 4) return;

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (evt: PointerEvent) => {
      dragging = true;
      lastX = evt.clientX;
      lastY = evt.clientY;
      this.canvas.setPointerCapture(evt.pointerId);
    };

    const onUp = (evt: PointerEvent) => {
      dragging = false;
      try {
        this.canvas.releasePointerCapture(evt.pointerId);
      } catch {
        // ignore
      }
    };

    const onMove = (evt: PointerEvent) => {
      if (!dragging) return;
      const dx = evt.clientX - lastX;
      const dy = evt.clientY - lastY;
      lastX = evt.clientX;
      lastY = evt.clientY;

      // Sensitivity tuned for typical trackpads.
      this.yaw += dx * 0.01;
      this.pitch += dy * 0.01;
      // Clamp pitch to avoid flipping upside-down.
      const lim = Math.PI / 2 - 0.05;
      this.pitch = Math.max(-lim, Math.min(lim, this.pitch));

      this.renderFrame(this.currentT);
    };

    this.canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    this.canvas.addEventListener("pointermove", onMove);
    this.cleanup.push(() => this.canvas.removeEventListener("pointerdown", onDown));
    this.cleanup.push(() => window.removeEventListener("pointerup", onUp));
    this.cleanup.push(() => this.canvas.removeEventListener("pointermove", onMove));
  }
}
