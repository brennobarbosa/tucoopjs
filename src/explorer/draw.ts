/** Interactive drawing of a cooperative game: `draw(element, { v: { A: 1, AB: 3, ABC: 6 } })`. */

import type { Game, GameInput } from "./game.js";
import { members, parseGame, withValue } from "./game.js";
import { clip, complaints, corePolygon, equalSurplus, imputationVertices, isUnhappy, shapley } from "./solutions.js";
import { colors, drawingCss, pageCss } from "./style.js";
import type { Lang } from "./text.js";
import { joinNames, texts } from "./text.js";

export type DrawOptions = {
  /** Language of the interface. Default: the language of the page, or English. */
  lang?: Lang;
  /** Colors. Default: "auto", which follows the system. */
  theme?: "auto" | "light" | "dark";
  /** Show the fields that change the game. Default: true. */
  controls?: boolean;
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

type Point = { x: number; y: number };

const WIDTH = 460;
const HEIGHT = 420;
/** Screen positions of the splits in which one player receives as much as possible. */
const CORNERS: Point[] = [
  { x: 230, y: 44 },
  { x: 40, y: 373 },
  { x: 420, y: 373 },
];
const NS = "http://www.w3.org/2000/svg";

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, text?: string) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

function html<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text?: string) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

export function draw(target: HTMLElement | string, input: GameInput, options: DrawOptions = {}): Drawing {
  const found = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (!found) throw new Error(`draw: element not found: ${String(target)}`);
  const host = found;
  const lang = options.lang ?? (document.documentElement.lang.toLowerCase().startsWith("pt") ? "pt" : "en");
  const t = texts[lang];

  let game = checked(input);
  let initial = game;
  let shown = game; // what is on screen; follows `game` during transitions
  let split = options.allocation ? checkedSplit(game, options.allocation) : shapley(game);
  let animation = 0;

  // ---- page ----
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  const wrap = html("div", "wrap");
  const layout = html("div", options.controls === false ? "root plain" : "root");
  const figure = html("div", "figure");
  const drawing = svg("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: "group" });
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
  figure.append(drawing, legend, status);
  const side = html("div", "side");
  const fields = html("div", "values");
  const table = html("table");
  const reset = html("button", "", t.reset);
  reset.type = "button";
  side.append(html("h3", "", t.values), fields, html("h3", "", t.split), table, html("p", "hint", t.drag), reset);
  layout.append(figure);
  if (options.controls !== false) layout.append(side);
  wrap.append(layout);
  const style = html("style");
  style.textContent = pageCss(options.theme ?? "auto");
  root.replaceChildren(style, wrap);

  // ---- numbers ----
  const all = () => shown.values.length - 1;
  const digits = () => {
    const size = Math.max(...game.values.map(Math.abs), 1e-9);
    return Math.max(0, Math.min(12, 3 - Math.floor(Math.log10(size))));
  };
  const format = (x: number) => {
    const d = digits();
    return (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toLocaleString(lang, { maximumFractionDigits: d });
  };
  const names = (mask: number) => joinNames(t, members(mask, game.players.length).map((i) => game.players[i]!));

  // ---- geometry: a split is a weighted average of the corners ----
  const alone = () => shown.players.map((_, i) => shown.values[1 << i]!);
  const rest = () => shown.values[all()]! - alone().reduce((a, b) => a + b, 0);
  const toPoint = (x: readonly number[]): Point => {
    const [l, r] = [alone(), rest()];
    const w = r > 1e-12 ? x.map((xi, i) => (xi - l[i]!) / r) : x.map(() => 1 / 3);
    return {
      x: w.reduce((s, wi, i) => s + wi * CORNERS[i]!.x, 0),
      y: w.reduce((s, wi, i) => s + wi * CORNERS[i]!.y, 0),
    };
  };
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
  const path = (polygon: number[][]) =>
    `${polygon.map(toPoint).map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join("")}Z`;

  // ---- drawing ----
  function render() {
    scene.replaceChildren();
    const triangle = imputationVertices(shown);
    const possible = triangle.length > 0;
    handle.style.display = possible ? "" : "none";
    if (!possible) {
      scene.append(svg("path", { class: "border", d: `M${CORNERS.map((p) => `${p.x} ${p.y}`).join("L")}Z` }));
      say(false, t.noSplit);
      return;
    }
    const outline = `M${CORNERS.map((p) => `${p.x} ${p.y}`).join("L")}Z`;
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

    CORNERS.forEach((p, i) => {
      const y = i === 0 ? p.y - 24 : p.y + 20;
      const anchor = "middle";
      scene.append(
        svg("text", { x: p.x, y, "text-anchor": anchor, class: "name" }, shown.players[i]!),
        svg("text", { x: p.x, y: y + 15, "text-anchor": anchor, class: "sub" }, t.atMost(format(triangle[i]![i]!)))
      );
    });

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
      label(name, p, taken);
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
    renderTable(list);
  }

  function label(text: string, p: Point, taken: Box[]) {
    const w = text.length * 6.9;
    const options = [
      { x: p.x + 12, y: p.y - 8, anchor: "start", tx: p.x + 12, ty: p.y + 4.5 },
      { x: p.x - 12 - w, y: p.y - 8, anchor: "end", tx: p.x - 12, ty: p.y + 4.5 },
      { x: p.x - w / 2, y: p.y - 28, anchor: "middle", tx: p.x, ty: p.y - 14 },
      { x: p.x - w / 2, y: p.y + 12, anchor: "middle", tx: p.x, ty: p.y + 24 },
      { x: p.x + 8, y: p.y - 32, anchor: "start", tx: p.x + 8, ty: p.y - 18 },
      { x: p.x + 8, y: p.y + 16, anchor: "start", tx: p.x + 8, ty: p.y + 28 },
    ];
    const cost = (o: (typeof options)[number]) => {
      const b = box(o.x, o.y, w, 17);
      const out = Math.max(0, -b.x) + Math.max(0, b.x + b.w - WIDTH);
      return out * 100 + taken.reduce((s, other) => s + overlap(b, other), 0);
    };
    const best = options.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    taken.push(box(best.x, best.y, w, 17));
    scene.append(svg("text", { x: best.tx, y: best.ty, "text-anchor": best.anchor, class: "halo" }, text));
  }

  function say(ok: boolean, text: string) {
    status.classList.toggle("bad", !ok);
    icon.textContent = ok ? "✓" : "✕";
    if (message.textContent !== text) message.textContent = text;
  }

  function renderTable(list: ReturnType<typeof complaints>) {
    const head = html("tr");
    head.append(html("th"), html("th", "", t.receives), html("th", "", t.worth));
    const rows = [...list]
      .sort((a, b) => members(a.mask, 3).length - members(b.mask, 3).length || a.mask - b.mask)
      .map((c) => {
        const row = html("tr", isUnhappy(shown, c) ? "bad" : "");
        row.append(html("td", "", names(c.mask)), html("td", "", format(c.receives)), html("td", "", format(c.worth)));
        return row;
      });
    table.replaceChildren(head, ...rows);
  }

  // ---- changing the game ----
  function buildFields() {
    const top = Math.max(...game.values.map(Math.abs), 1) * 1.25;
    const step = 10 ** Math.floor(Math.log10(top) - 1.3);
    const low = Math.min(0, ...game.values);
    const masks = Array.from({ length: all() }, (_, k) => k + 1).sort(
      (a, b) => members(a, 3).length - members(b, 3).length || a - b
    );
    fields.replaceChildren(
      ...masks.flatMap((mask) => {
        const name = html("label", "", names(mask));
        const range = html("input");
        const number = html("input");
        range.type = "range";
        number.type = "number";
        range.min = String(low);
        range.max = String(Math.ceil(top / step) * step);
        range.step = String(step);
        number.step = "any";
        number.id = `v${mask}`;
        name.htmlFor = number.id;
        range.setAttribute("aria-label", names(mask));
        range.value = number.value = String(game.values[mask]);
        range.addEventListener("input", () => {
          number.value = range.value;
          change(withValue(game, mask, range.valueAsNumber), false);
        });
        number.addEventListener("input", () => {
          if (!Number.isFinite(number.valueAsNumber)) return;
          range.value = number.value;
          change(withValue(game, mask, number.valueAsNumber), true);
        });
        return [name, range, number];
      })
    );
  }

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
    toSVG() {
      const copy = drawing.cloneNode(true) as SVGSVGElement;
      copy.setAttribute("xmlns", NS);
      const isDark = options.theme === "dark" || (options.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
      copy.prepend(svg("style", {}, `svg{${isDark ? colors.dark : colors.light}}${drawingCss}`));
      return new XMLSerializer().serializeToString(copy);
    },
    destroy() {
      cancelAnimationFrame(animation);
      root.replaceChildren();
    },
  };
}

type Box = { x: number; y: number; w: number; h: number };
const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

function checkedSplit(game: Game, x: readonly number[]): number[] {
  if (x.length !== 3 || !x.every(Number.isFinite)) throw new Error("Invalid split: expected 3 finite numbers");
  const total = game.values.at(-1)!;
  const sum = x.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - total) > 1e-6 * Math.max(1, Math.abs(total))) {
    throw new Error(`Invalid split: the parts add up to ${sum}, but the whole group is worth ${total}`);
  }
  return [...x];
}

function checked(input: GameInput): Game {
  const game = parseGame(input);
  if (game.players.length !== 3) throw new Error(`draw: only games with 3 players can be drawn for now (got ${game.players.length})`);
  return game;
}
