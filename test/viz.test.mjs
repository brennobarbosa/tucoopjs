import assert from "node:assert/strict";
import { test } from "node:test";

import { drawTU } from "../dist/viz_draw.js";
import { CanvasVizPlayer } from "../dist/viz_player.js";
import { fakeContext, fakeDom, makeSpec } from "./helpers.mjs";

const game = { 3: 1, 5: 1, 6: 1, 7: 1 };

function player(opts = {}, spec = makeSpec(3, game)) {
  const dom = fakeDom();
  return { dom, viz: new CanvasVizPlayer(dom.canvas, spec, opts) };
}

test("play resumes from where it was paused", () => {
  const { dom, viz } = player();
  viz.play();
  dom.step(1000);
  dom.step(2500);
  assert.equal(viz.getCurrentTime(), 1.5);
  viz.pause();
  viz.play();
  dom.step(90000);
  assert.equal(viz.getCurrentTime(), 1.5);
  dom.step(90250);
  assert.equal(viz.getCurrentTime(), 1.75);
});

test("playback stops at the end without loop, and restarts on play", () => {
  const { dom, viz } = player({ loop: false });
  viz.play();
  dom.step(0);
  dom.step(60000);
  assert.equal(viz.isPlaying(), false);
  assert.equal(viz.getCurrentTime(), 3);
  viz.play();
  assert.equal(viz.isPlaying(), true);
  assert.equal(viz.getCurrentTime(), 0);
});

test("changing series while playing restarts the clock", () => {
  const { dom, viz } = player();
  viz.play();
  dom.step(0);
  dom.step(2000);
  viz.setSeries("s");
  dom.step(2100);
  assert.ok(Math.abs(viz.getCurrentTime() - 0.1) < 1e-9);
});

test("resizing keeps the current time", () => {
  const { dom, viz } = player();
  viz.renderFrame(2);
  dom.rect.width = 500;
  dom.resize();
  assert.equal(dom.canvas.width, 500);
  assert.equal(viz.getCurrentTime(), 2);
});

test("leaving the canvas reports the end of the hover", () => {
  const seen = [];
  const { dom } = player({ onHover: (info) => seen.push(info) });
  dom.fire("pointermove", 200, 150);
  assert.ok(seen.at(-1)?.allocation.every(Number.isFinite));
  dom.fire("pointerleave");
  assert.equal(seen.at(-1), null);
});

test("no hover information is reported when the imputation set is empty", () => {
  const seen = [];
  const spec = makeSpec(3, { 1: 5, 2: 5, 4: 5, 7: 1 }, { series: [{ id: "s", frames: [] }] });
  const { dom } = player({ onHover: (info) => seen.push(info) }, spec);
  dom.fire("pointermove", 200, 150);
  assert.ok(seen.every((info) => info === null));
});

test("the initial camera from the options is honored", () => {
  const cam = (camera) => {
    const { dom } = player({ draw: { camera } }, makeSpec(4, { 15: 1 }));
    return JSON.stringify(dom.ctx.calls.filter((c) => c[0] === "moveTo"));
  };
  assert.notEqual(cam({ yaw: 0.2, pitch: 0.1 }), cam(undefined));
});

test("a one-dimensional core is drawn as a segment", () => {
  const spec = makeSpec(3, { 7: 1 }, { analysis: { sets: { core: { vertices: [[1, 0, 0], [0, 1, 0]] } } }, series: [] });
  const count = (opts) => {
    const ctx = fakeContext();
    drawTU(ctx, spec, null, { showImputation: false, ...opts });
    return ctx.calls.filter((c) => c[0] === "lineTo").length;
  };
  assert.equal(count({ showCore: true }) - count({ showCore: false }), 1);
});
