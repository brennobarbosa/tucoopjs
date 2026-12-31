import assert from "node:assert/strict";
import { test } from "node:test";

import { banzhafValue, coreVertices, deriveAnalysis, normalizedBanzhafValue, shapleyValue } from "../dist/compute.js";
import { convexHull } from "../dist/geom2d.js";
import { parseAnimationSpec } from "../dist/index.js";
import { assertAnimationSpecSchema, validateAnimationSpecSchema } from "../dist/validate.js";
import { allocationToPoint, buildLayout } from "../dist/viz_layout.js";
import { grandMask } from "../dist/viz_math.js";
import { makeSpec } from "./helpers.mjs";

const near = (a, b, tol = 1e-9) => {
  assert.equal(a.length, b.length);
  a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) <= tol, `${a} != ${b}`));
};
const weighted = { 3: 1, 5: 1, 7: 1 }; // weights (2, 1, 1), quota 3

test("Shapley and Banzhaf values of a weighted voting game", () => {
  const spec = makeSpec(3, weighted);
  near(shapleyValue(spec), [2 / 3, 1 / 6, 1 / 6]);
  near(banzhafValue(spec), [3 / 4, 1 / 4, 1 / 4]);
  near(normalizedBanzhafValue(spec), [3 / 5, 1 / 5, 1 / 5]);
});

test("normalized Banzhaf is zero when there is nothing to normalize", () => {
  near(normalizedBanzhafValue(makeSpec(2, { 1: 1, 2: -1, 3: 0 })), [0, 0]);
});

test("core of a veto game is the veto player's vertex", () => {
  const verts = coreVertices(makeSpec(3, weighted));
  assert.equal(verts.length, 1);
  near(verts[0], [1, 0, 0]);
});

test("deriveAnalysis(overwrite) drops a stale core when the core is empty", () => {
  const majority = makeSpec(3, { 3: 1, 5: 1, 6: 1, 7: 1 }, { analysis: { sets: { core: { vertices: [[1, 0, 0]] } } } });
  assert.deepEqual(deriveAnalysis(majority, { overwrite: true }).analysis.sets.core.vertices, []);
});

test("convexHull ignores duplicates and handles collinear points", () => {
  const p = (x, y) => ({ x, y });
  assert.equal(convexHull([p(0, 0), p(0, 0), p(0, 0)]).length, 1);
  assert.deepEqual(convexHull([p(1, 1), p(0, 0), p(2, 2), p(1, 1)]), [p(0, 0), p(2, 2)]);
  assert.equal(convexHull([p(0, 0), p(1, 0), p(1, 1), p(0, 1), p(0.5, 0.5)]).length, 4);
});

test("a single-point imputation set is drawn inside the simplex", () => {
  const layout = buildLayout(makeSpec(3, { 1: 1, 2: 1, 4: 1, 7: 3 }), 400, 300, 40);
  const p = allocationToPoint(layout, [1, 1, 1]);
  assert.ok(Math.abs(p.x - 200) < 1e-6 && p.y > 40 && p.y < 260);
});

test("grandMask does not overflow", () => assert.equal(grandMask(32), 2 ** 32 - 1));

test("parseAnimationSpec accepts null labels and does not mutate its input", () => {
  const raw = makeSpec(3, weighted);
  raw.game.player_labels = null;
  delete raw.series;
  const spec = parseAnimationSpec(raw);
  assert.equal(spec.series[0].id, "static");
  assert.equal(raw.series, undefined);
});

test("parseAnimationSpec rejects malformed input", () => {
  assert.throws(() => parseAnimationSpec(makeSpec(2, { 7: 1 })), /outside n_players/);
  const unsorted = makeSpec(2, { 3: 1 });
  unsorted.series[0].frames.reverse();
  assert.throws(() => parseAnimationSpec(unsorted), /sorted/);
  const kernel = makeSpec(2, { 3: 1 }, { analysis: { sets: { kernel_set: { points: [[1]] } } } });
  assert.throws(() => parseAnimationSpec(kernel), /kernel_set/);
});

test("JSON Schema validation works under Node", async () => {
  await assertAnimationSpecSchema(makeSpec(3, weighted));
  const res = await validateAnimationSpecSchema({ schema_version: "0.1.0" });
  assert.equal(res.valid, false);
  assert.ok(res.errors.length > 0);
});
