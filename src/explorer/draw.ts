/** Interactive drawing of a cooperative game: `draw(element, { v: { A: 1, AB: 3, ABC: 6 } })`. */

import type { Game, GameInput } from "./game.js";
import { members, withValue } from "./game.js";
import { sizeThenOrder } from "./nucleolus.js";
import { clip, complaints, corePolygon, equalSurplus, imputationVertices, isUnhappy, shapley } from "./solutions.js";
import type { CommonOptions, Point } from "./stage.js";
import { CORNERS, HEIGHT, WIDTH, box, checked, drawCorners, excessBar, excessRange, exportSVG, html, label, mount, namesOf, numberFormat, outline, overlap, svg, valueFields } from "./stage.js";
import * as stage from "./stage.js";

export type DrawOptions = CommonOptions & {
  /** Initial split. Default: the Shapley value. */
  allocation?: number[];
  /** Called after every change of the game or of the split. */
  onChange?: (state: { game: Game; allocation: number[] }) => void;
};

export type Drawing = {
  readonly game: Game;
  readonly allocation: number[];
  setGame(game: GameInput): void;
  setAllocation(x: number[]): void;
  /** The current drawing as a standalone SVG file. */
  toSVG(): string;
  destroy(): void;
};

export function draw(target: HTMLElement | string, input: GameInput, options: DrawOptions = {}): Drawing {
  const { lang, t, root, figure, side, drawing } = mount(target, options);
  let game = checked(input);
  let initial = game;
  let shown = game; // what is on screen; follows `game` during transitions
  let split = options.allocation ? checkedSplit(game, options.allocation) : shapley(game);
  let animation = 0;

  // ---- page ----
  const scene = svg("g");
  const handle = svg("g", { class: "handle", tabindex: 0, role: "slider", "aria-label": t.yours });
  handle.append(svg("circle", { r: 22, fill: "transparent" }), svg("circle", { r: 16, class: "ring" }), svg("circle", { r: 10.5, class: "rim" }), svg("circle", { r: 10.5, class: "knob" }));
  drawing.append(scene, handle);
  const status = html("div", "status");
  status.setAttribute("aria-live", "polite");
  const icon = html("span", "icon");
  icon.setAttribute("aria-hidden", "true");
  const message = html("span");
  status.append(icon, message);
  const legend = html("ul", "legend");
  for (const [kind, color, name] of [["area", "--core", t.core], ["", "--s1", t.shapley], ["diamond", "--s2", t.equalSurplus], ["ring", "--ink", t.yours]] as const) {
    const item = html("li");
    const key = html("span", `key ${kind}`);
    key.style.background = `var(${color})`;
    item.append(key, name);
    legend.append(item);
  }
  figure.append(legend, status);
  const fields = html("div");
  const table = html("table");
  const reset = html("button", "", t.reset);
  reset.type = "button";
  side.append(html("h3", "", t.values), fields, html("h3", "", t.split), table, html("p", "hint", t.drag), reset);
  if (options.controls === false) side.remove();

  // ---- numbers ----
  const all = () => shown.values.length - 1;
  const format = (x: number) => numberFormat(game, lang)(x);
  const names = (mask: number) => namesOf(game, t, mask);

  // ---- geometry: a split is a weighted average of the corners ----
  const alone = () => shown.players.map((_, i) => shown.values[1 << i]!);
  const rest = () => shown.values[all()]! - alone().reduce((a, b) => a + b, 0);
  const toPoint = (x: readonly number[]) => stage.toPoint(shown, x);
  /** Closest split inside the triangle. */
  const toSplit = (p: Point): number[] => {
    const [a, b, c] = CORNERS as [Point, Point, Point];
    const det = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    const wa = ((b.y - c.y) * (p.x - c.x) + (c.x - b.x) * (p.y - c.y)) / det;
    const wb = ((c.y - a.y) * (p.x - c.x) + (a.x - c.x) * (p.y - c.y)) / det;
    return fromWeights([wa, wb, 1 - wa - wb]);
  };
  const fromWeights = (w: number[]) => {
    // Projection onto the simplex, which for an equilateral triangle is the closest point on screen.
    const sorted = [...w].sort((p, q) => q - p);
    let shift = 0;
    let sum = 0;
    sorted.forEach((s, k) => {
      sum += s;
      if (s - (sum - 1) / (k + 1) > 0) shift = (sum - 1) / (k + 1);
    });
    const [l, r] = [alone(), Math.max(0, rest())];
    return w.map((wi, i) => l[i]! + r * Math.max(0, wi - shift));
  };
  const path = (polygon: number[][]) => stage.path(shown, polygon);

  // ---- drawing ----
  function render() {
    scene.replaceChildren();
    const triangle = imputationVertices(shown);
    const possible = triangle.length > 0;
    handle.style.display = possible ? "" : "none";
    if (!possible) {
      scene.append(svg("path", { class: "border", d: outline }));
      table.replaceChildren();
      say(false, t.noSplit);
      return;
    }
    scene.append(svg("path", { class: "triangle", d: outline }));

    const list = complaints(shown, split);
    const worst = list[0]!;
    const unhappy = isUnhappy(shown, worst);
    const core = corePolygon(shown);
    if (core.length) scene.append(svg("path", { class: "core", d: path(core) }));

    if (unhappy) {
      const inZone = (x: number[]) => worst.worth - members(worst.mask, 3).reduce((s, i) => s + x[i]!, 0);
      const zone = clip(triangle, inZone, 0);
      if (zone.length > 2) scene.append(svg("path", { class: "zone", d: path(zone) }));
    }
    // Where each pair starts to be satisfied.
    for (const mask of [0b011, 0b101, 0b110]) {
      const limit = (x: number[]) => members(mask, 3).reduce((s, i) => s + x[i]!, 0) - shown.values[mask]!;
      const ends = clip(triangle, limit, 0).filter((x) => Math.abs(limit(x)) < 1e-9 * Math.max(1, Math.abs(shown.values[all()]!)));
      if (ends.length !== 2) continue;
      const [p, q] = ends.map(toPoint) as [Point, Point];
      scene.append(svg("path", { class: "border", d: `M${p.x} ${p.y}L${q.x} ${q.y}` }));
    }

    drawCorners(scene, shown, t, format, triangle);

    const at = toPoint(split);
    const taken = [box(at.x - 14, at.y - 14, 28, 28)];
    const points = [
      { x: equalSurplus(shown), color: "--s2", name: t.equalSurplus, diamond: true },
      { x: shapley(shown), color: "--s1", name: t.shapley, diamond: false },
    ].map((s) => ({ ...s, p: toPoint(s.x) }));
    for (const s of points) taken.push(box(s.p.x - 8, s.p.y - 8, 16, 16));
    for (const { p, color, name, diamond, x } of points) {
      const visible = p.x > 0 && p.x < WIDTH && p.y > 0 && p.y < HEIGHT;
      if (!visible) continue;
      const mark = diamond
        ? svg("rect", { x: p.x - 5.5, y: p.y - 5.5, width: 11, height: 11, rx: 1.5, transform: `rotate(45 ${p.x} ${p.y})` })
        : svg("circle", { cx: p.x, cy: p.y, r: 6.5 });
      mark.setAttribute("class", "mark");
      mark.style.fill = `var(${color})`;
      mark.append(svg("title", {}, `${name}: ${x.map((xi, i) => `${shown.players[i]} ${format(xi)}`).join(", ")}`));
      scene.append(mark);
      label(scene, name, p, taken);
    }
    if (unhappy) {
      const zone = clip(triangle, (x) => worst.worth - members(worst.mask, 3).reduce((s, i) => s + x[i]!, 0), 0).map(toPoint);
      const middle = { x: zone.reduce((s, p) => s + p.x, 0) / zone.length, y: zone.reduce((s, p) => s + p.y, 0) / zone.length };
      const text = t.zone(names(worst.mask));
      const area = box(middle.x - text.length * 3.4, middle.y - 9, text.length * 6.8, 18);
      if (!taken.some((b) => overlap(b, area) > 0)) {
        scene.append(svg("text", { x: middle.x, y: middle.y + 4, "text-anchor": "middle", class: "halo" }, text));
      }
    }
    handle.setAttribute("transform", `translate(${at.x} ${at.y})`);
    handle.setAttribute("aria-valuetext", shown.players.map((p, i) => `${p} ${format(split[i]!)}`).join(", "));

    if (!unhappy) say(true, t.stable);
    else {
      const who = names(worst.mask);
      const one = members(worst.mask, 3).length === 1;
      const why = t.unhappy(who, one, format(worst.worth), format(worst.receives));
      say(false, core.length ? why : `${why} ${t.emptyCore}`);
    }
    renderTable(list, excessRange(shown, triangle));
  }

  function say(ok: boolean, text: string) {
    status.classList.toggle("bad", !ok);
    icon.textContent = ok ? "✓" : "✕";
    if (message.textContent !== text) message.textContent = text;
  }

  function renderTable(list: ReturnType<typeof complaints>, range: [number, number]) {
    const head = html("tr");
    head.append(html("th"), html("th", "", t.receives), html("th", "", t.worth), html("th", "wide", t.dissatisfaction));
    const rows = [...list]
      .sort((a, b) => sizeThenOrder(3)(a.mask, b.mask))
      .map((c) => {
        const row = html("tr", isUnhappy(shown, c) ? "bad" : "");
        row.append(html("td", "", names(c.mask)), html("td", "", format(c.receives)), html("td", "", format(c.worth)));
        const cell = html("td", "wide");
        const line = html("div", "excess");
        line.append(excessBar(range, 0, c.excess, isUnhappy(shown, c) ? "bad" : ""), html("span", "", format(c.excess)));
        cell.append(line);
        row.append(cell);
        return row;
      });
    table.replaceChildren(head, ...rows);
  }

  // ---- changing the game ----
  const buildFields = () =>
    fields.replaceChildren(valueFields(game, t, (mask, value, typed) => change(withValue(game, mask, value), typed)));

  /** Moves to another game, keeping the split at the same place of the triangle. */
  function change(next: Game, smooth: boolean) {
    const weights = () => {
      const [l, r] = [alone(), rest()];
      return r > 1e-12 ? split.map((xi, i) => (xi - l[i]!) / r) : [1 / 3, 1 / 3, 1 / 3];
    };
    const place = weights();
    const from = shown;
    game = next;
    cancelAnimationFrame(animation);
    const still = !smooth || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = (progress: number) => {
      const k = 1 - (1 - progress) ** 3;
      shown = progress >= 1 ? game : { players: game.players, values: game.values.map((v, S) => from.values[S]! + k * (v - from.values[S]!)) };
      split = fromWeights(place);
      render();
    };
    if (still) step(1);
    else {
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, Math.max(0, (now - start) / 350));
        step(progress);
        if (progress < 1) animation = requestAnimationFrame(tick);
        else notify();
      };
      animation = requestAnimationFrame(tick);
      return;
    }
    notify();
  }

  const notify = () => options.onChange?.({ game, allocation: [...split] });
  function move(x: number[]) {
    split = x;
    render();
    notify();
  }

  // ---- pointer and keyboard ----
  const pointer = (e: PointerEvent): Point => {
    const r = drawing.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * WIDTH, y: ((e.clientY - r.top) / r.height) * HEIGHT };
  };
  let dragging = false;
  drawing.addEventListener("pointerdown", (e) => {
    if (handle.style.display === "none") return;
    dragging = true;
    drawing.setPointerCapture(e.pointerId);
    handle.focus({ preventScroll: true });
    move(toSplit(pointer(e)));
    e.preventDefault();
  });
  drawing.addEventListener("pointermove", (e) => dragging && move(toSplit(pointer(e))));
  for (const end of ["pointerup", "pointercancel"] as const) drawing.addEventListener(end, () => (dragging = false));
  handle.addEventListener("keydown", (e) => {
    const d = e.shiftKey ? 20 : 4;
    const by = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
    if (!by) return;
    e.preventDefault();
    const p = toPoint(split);
    move(toSplit({ x: p.x + by[0]!, y: p.y + by[1]! }));
  });
  reset.addEventListener("click", () => {
    cancelAnimationFrame(animation);
    game = shown = initial;
    split = shapley(game);
    buildFields();
    render();
    notify();
  });

  buildFields();
  render();

  return {
    get game() {
      return game;
    },
    get allocation() {
      return [...split];
    },
    setGame(next) {
      const parsed = checked(next);
      const same = parsed.players.every((p, i) => p === game.players[i]);
      initial = parsed;
      if (!same) {
        shown = parsed;
        split = shapley(parsed);
      }
      change(parsed, same);
      buildFields();
    },
    setAllocation(x) {
      const next = checkedSplit(game, x);
      cancelAnimationFrame(animation);
      shown = game;
      move(next);
    },
    toSVG: () => exportSVG(drawing, options.theme),
    destroy() {
      cancelAnimationFrame(animation);
      root.replaceChildren();
    },
  };
}

function checkedSplit(game: Game, x: readonly number[]): number[] {
  if (x.length !== 3 || !x.every(Number.isFinite)) throw new Error("Invalid split: expected 3 finite numbers");
  const total = game.values.at(-1)!;
  const sum = x.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - total) > 1e-6 * Math.max(1, Math.abs(total))) {
    throw new Error(`Invalid split: the parts add up to ${sum}, but the whole group is worth ${total}`);
  }
  return [...x];
}
