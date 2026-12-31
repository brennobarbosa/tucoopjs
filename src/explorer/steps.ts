/** The nucleolus step by step: `drawNucleolus(element, { v: { A: 1, AB: 3, ABC: 6 } })`. */

import type { Game, GameInput } from "./game.js";
import { members, received, withValue } from "./game.js";
import type { NucleolusSteps, Round } from "./nucleolus.js";
import { nucleolusSteps, settledReceives, sizeThenOrder } from "./nucleolus.js";
import { clip, imputationVertices } from "./solutions.js";
import type { Box, CommonOptions, Point } from "./stage.js";
import { CORNERS, box, checked, drawCorners, excessBar, excessRange, exportSVG, html, label, mount, namesOf, numberFormat, outline, path, svg, toPoint, valueFields } from "./stage.js";

export type StepsOptions = CommonOptions & {
  /** Called after every change of the game. */
  onChange?: (state: { game: Game; steps: NucleolusSteps | null }) => void;
};

export type StepsDrawing = {
  readonly game: Game;
  /** The nucleolus and its rounds, or null if no split satisfies every player. */
  readonly steps: NucleolusSteps | null;
  setGame(game: GameInput): void;
  /** Goes to the end of a round: 0 is the start. Fractions are the way to the next round. */
  goTo(position: number): void;
  toSVG(): string;
  destroy(): void;
};

const SECONDS_PER_ROUND = 2.2;

export function drawNucleolus(target: HTMLElement | string, input: GameInput, options: StepsOptions = {}): StepsDrawing {
  const { lang, t, root, figure, side, drawing } = mount(target, options);
  let game = checked(input);
  let steps = nucleolusSteps(game);
  let position = 0;
  let animation = 0;

  // ---- page ----
  const scene = svg("g");
  drawing.append(scene);
  const caption = html("div", "caption");
  const limit = html("b");
  caption.append(html("span", "", t.allowed), limit);
  const controls = html("div", "controls");
  const button = (text: string, action: () => void) => {
    const b = html("button", "", text);
    b.type = "button";
    b.addEventListener("click", action);
    return b;
  };
  const back = button(t.previous, () => travel(Math.ceil(position - 1e-9) - 1, 0.25));
  const next = button(t.next, () => travel(Math.floor(position + 1e-9) + 1, 0.6));
  const play = button(t.play, () => {
    if (animation) return stop();
    if (position >= last()) position = 0;
    travel(last(), 1);
  });
  play.className = "primary";
  const range = html("input");
  range.type = "range";
  range.min = "0";
  range.step = "0.01";
  range.setAttribute("aria-label", t.progress);
  range.addEventListener("input", () => {
    stop();
    goTo(range.valueAsNumber);
  });
  controls.append(play, back, next, range);
  const note = html("p", "note");
  note.setAttribute("aria-live", "polite");
  figure.append(caption, controls, note);
  const fields = html("div");
  const list = html("ol");
  const ranges = html("div", "ranges");
  if (options.controls !== false) side.append(html("h3", "", t.values), fields);
  side.append(html("h3", "", t.ranges), ranges, html("p", "hint", t.rangesHint), html("h3", "", t.steps), list);

  const last = () => steps?.rounds.length ?? 0;
  const names = (mask: number) => namesOf(game, t, mask);

  // ---- drawing ----
  function render() {
    const format = numberFormat(game, lang);
    range.max = String(last());
    range.value = String(position);
    range.disabled = play.disabled = last() === 0;
    back.disabled = position <= 0;
    next.disabled = position >= last();
    play.textContent = animation ? t.pause : t.play;
    scene.replaceChildren();
    if (!steps) {
      scene.append(svg("path", { class: "border", d: outline }));
      limit.textContent = "–";
      say(t.noSplit);
      list.replaceChildren();
      ranges.replaceChildren();
      return;
    }
    const triangle = imputationVertices(game);
    scene.append(svg("path", { class: "triangle", d: outline }));
    drawCorners(scene, game, t, format, triangle);

    // `position` 1.4 is 40% of the way through the second round, and 1 is the end of the first.
    const index = Math.max(0, Math.ceil(position) - 1);
    const round = steps.rounds[index];
    const progress = position - index;
    const finished = !round || progress >= 1;
    const before = index > 0 ? steps.rounds[index - 1]!.region : triangle;
    const level = round ? round.from + progress * (round.level - round.from) : 0;
    let region = finished ? round?.region ?? triangle.slice(0, 1) : before;
    if (round && !finished) {
      const tol = 1e-9 * Math.max(...game.values.map(Math.abs));
      for (const S of round.open) region = clip(region, (x) => level - game.values[S]! + received(x, S), tol);
    }

    // Player names, and the segment itself, are obstacles for the other labels.
    const taken: Box[] = CORNERS.map((p, i) => box(p.x - 45, i === 0 ? p.y - 38 : p.y + 6, 90, 34));
    const done = position === last();
    const spot = done ? toPoint(game, steps.x) : null;
    if (spot) taken.push(box(spot.x - 10, spot.y - 10, 20, 20));
    const area = svg("path", { class: region.length === 2 ? "region thin" : "region", d: region.length > 1 ? path(game, region) : "" });
    // The lines go over an area, but under a segment, which they would hide.
    if (region.length > 2) scene.append(area);
    if (round && progress > 0) drawLimits(round, level, triangle, taken);
    if (region.length === 2) scene.append(area);
    if (spot) {
      const mark = svg("circle", { cx: spot.x, cy: spot.y, r: 7.5, class: "mark" });
      mark.style.fill = "var(--s1)";
      scene.append(mark);
      label(scene, t.result, spot, taken);
    }

    limit.textContent = round ? format(level) : "–";
    if (!round) say(t.already);
    else if (progress === 0) say(t.start);
    else if (!finished) say(t.lowering(index === 0));
    else say(`${t.stuck(format(round.level), index === 0)} ${index === last() - 1 ? t.only : t.tied}`);
    renderRanges(format, region, excessRange(game, triangle), round ? level : undefined);
    renderRounds(format);
  }

  /** The dissatisfaction of each group in the splits that are still possible. */
  function renderRanges(format: (x: number) => string, region: number[][], axis: [number, number], level?: number) {
    const masks = Array.from({ length: game.values.length - 2 }, (_, k) => k + 1).sort(sizeThenOrder(3));
    ranges.replaceChildren(
      ...masks.flatMap((S) => {
        const all = region.map((x) => game.values[S]! - received(x, S));
        const [low, high] = [format(Math.min(...all)), format(Math.max(...all))];
        const fixed = low === high;
        return [
          html("span", "", names(S)),
          excessBar(axis, Math.min(...all), Math.max(...all), fixed ? "fixed" : "range", level),
          html("span", "", fixed ? low : t.between(low, high)),
        ];
      })
    );
  }

  /** Lines where the groups that decide the round reach the limit. */
  function drawLimits(round: Round, level: number, triangle: number[][], taken: Box[]) {
    const tol = 1e-9 * Math.max(...game.values.map(Math.abs));
    for (const S of [...round.settled].sort(sizeThenOrder(3))) {
      const gap = (x: number[]) => received(x, S) - (game.values[S]! - level);
      const ends = clip(triangle, gap, tol).filter((x) => Math.abs(gap(x)) <= 10 * tol).map((x) => toPoint(game, x));
      if (ends.length !== 2) continue;
      const [p, q] = ends.sort((a, b) => a.x - b.x || a.y - b.y) as [Point, Point];
      scene.append(svg("path", { class: "limit", d: `M${p.x} ${p.y}L${q.x} ${q.y}` }));
      // A pair and the player left out share the line at the end: use opposite ends.
      label(scene, names(S), members(S, 3).length === 1 ? p : q, taken);
    }
  }

  function renderRounds(format: (x: number) => string) {
    const items = steps!.rounds.map((round, k) => {
      const item = html("li", position >= k + 1 ? "" : "later");
      const title = html("div");
      title.append(html("strong", "", t.round(k + 1)));
      item.append(title);
      if (position >= k + 1) {
        title.append(html("span", "", ` · ${t.limit(format(round.level))}`));
        for (const S of [...round.settled].sort(sizeThenOrder(3))) {
          item.append(html("div", "", t.gets(names(S), members(S, 3).length === 1, format(settledReceives(game, round, S)))));
        }
      }
      return item;
    });
    if (position >= last()) {
      const item = html("li");
      item.append(html("strong", "", t.result), html("div", "", game.players.map((p, i) => `${p} ${format(steps!.x[i]!)}`).join(" · ")));
      items.push(item);
    }
    list.replaceChildren(...items);
  }

  function say(text: string) {
    if (note.textContent !== text) note.textContent = text;
  }

  // ---- time ----
  function goTo(to: number) {
    position = Math.min(last(), Math.max(0, to));
    render();
  }
  function stop() {
    cancelAnimationFrame(animation);
    animation = 0;
    render();
  }
  /** Moves to a position. `pace` 1 is the speed of the full animation. */
  function travel(to: number, pace: number) {
    cancelAnimationFrame(animation);
    animation = 0;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return goTo(to);
    const from = position;
    const duration = Math.abs(to - from) * SECONDS_PER_ROUND * 1000 * pace;
    const start = performance.now();
    const tick = (now: number) => {
      const k = duration > 0 ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
      animation = k < 1 ? requestAnimationFrame(tick) : 0;
      goTo(k < 1 ? from + k * (to - from) : to);
    };
    animation = requestAnimationFrame(tick);
    render();
  }

  // ---- changing the game ----
  function setGame(nextGame: Game) {
    const atEnd = position >= last() && position > 0;
    cancelAnimationFrame(animation);
    animation = 0;
    game = nextGame;
    steps = nucleolusSteps(game);
    goTo(atEnd ? last() : position);
    options.onChange?.({ game, steps });
  }
  const buildFields = () => fields.replaceChildren(valueFields(game, t, (mask, value) => setGame(withValue(game, mask, value))));

  buildFields();
  render();

  return {
    get game() {
      return game;
    },
    get steps() {
      return steps;
    },
    setGame(nextInput) {
      setGame(checked(nextInput));
      buildFields();
    },
    goTo(to) {
      if (!Number.isFinite(to)) throw new Error("goTo: expected a finite number");
      cancelAnimationFrame(animation);
      animation = 0;
      goTo(to);
    },
    toSVG: () => exportSVG(drawing, options.theme),
    destroy() {
      cancelAnimationFrame(animation);
      root.replaceChildren();
    },
  };
}
