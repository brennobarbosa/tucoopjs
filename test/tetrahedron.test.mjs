import assert from "node:assert/strict";
import test from "node:test";
import { parseGame, received } from "../dist/explorer/game.js";
import { complaints, corePolygon, isUnhappy, shapley } from "../dist/explorer/solutions.js";
import { coreFaces, cutAt, cutBy, facing, spin, turnTo, uprightPose } from "../dist/explorer/tetrahedron.js";

const partners = parseGame({
  v: { AB: 60, AC: 40, BC: 20, AD: 30, BD: 20, CD: 10, ABC: 100, ABD: 90, ACD: 70, BCD: 50, ABCD: 140 },
});
const ALL = [0, 1, 2, 3];

/** Repeatable random numbers. */
function random(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** Games in which larger groups tend to be worth more. Some have an empty core. */
function randomGame(next) {
  const size = (mask) => ALL.filter((i) => mask & (1 << i)).length;
  const values = Array.from({ length: 16 }, (_, mask) =>
    mask === 15 ? 130 : mask === 0 ? 0 : Math.round(next() * [0, 12, 60, 130][size(mask)])
  );
  return { players: ["A", "B", "C", "D"], values };
}

const inCore = (game, x) => complaints(game, x).every((complaint) => !isUnhappy(game, complaint));

/** Points without repetition, in a fixed order, to compare sets of corners. */
const asSet = (points) =>
  [...new Set(points.map((point) => point.map((x) => (Math.round(x * 1e5) / 1e5 + 0).toFixed(4)).join(" ")))].sort();

/** Corners of the core, by trying every 3 limits at the same time. Slow, but independent of the drawing. */
function cornersOfCore(game) {
  const corners = [];
  for (let a = 1; a < 15; a++)
    for (let b = a + 1; b < 15; b++)
      for (let c = b + 1; c < 15; c++) {
        const rows = [a, b, c, 15].map((mask) => [...ALL.map((i) => (mask >> i) & 1), game.values[mask]]);
        for (let k = 0; k < 4 && rows; k++) {
          const pivot = rows.findIndex((row, i) => i >= k && Math.abs(row[k]) > 1e-9);
          if (pivot < 0) break;
          [rows[k], rows[pivot]] = [rows[pivot], rows[k]];
          rows.forEach((row, i) => {
            if (i === k) return;
            const factor = row[k] / rows[k][k];
            rows[i] = row.map((x, j) => x - factor * rows[k][j]);
          });
        }
        if (rows.some((row, k) => Math.abs(row[k]) < 1e-9)) continue;
        const x = rows.map((row, k) => row[4] / row[k]);
        if (inCore(game, x)) corners.push(x);
      }
  return corners;
}

test("the faces of the core have the same corners as the core", () => {
  const next = random(7);
  let empty = 0;
  for (let k = 0; k < 150; k++) {
    const game = randomGame(next);
    const expected = asSet(cornersOfCore(game));
    if (expected.length === 0) empty++;
    assert.deepEqual(asSet(coreFaces(game).flatMap(({ polygon }) => polygon)), expected, JSON.stringify(game.values));
  }
  assert.ok(empty > 5 && empty < 145, `${empty} empty cores`);
});

test("in each face, its coalition receives exactly what it is worth", () => {
  const faces = coreFaces(partners);
  assert.ok(faces.length > 4);
  for (const { mask, polygon } of faces)
    for (const split of polygon) assert.ok(Math.abs(received(split, mask) - partners.values[mask]) < 1e-9);
});

test("a core with a single point, and an empty one", () => {
  const point = parseGame({ v: { AB: 1, AC: 1, AD: 1, ABC: 1, ABD: 1, ACD: 1, ABCD: 1 } });
  assert.deepEqual(asSet(coreFaces(point).flatMap(({ polygon }) => polygon)), asSet([[1, 0, 0, 0]]));
  const majority = parseGame({ v: { ABC: 1, ABD: 1, ACD: 1, BCD: 1, ABCD: 1 } });
  assert.deepEqual(coreFaces(majority), []);
});

test("the cut of the core at one of its splits is the core of the reduced game of Davis and Maschler", () => {
  const next = random(11);
  let checked = 0;
  for (let k = 0; k < 200; k++) {
    const game = randomGame(next);
    const corners = coreFaces(game).flatMap(({ polygon }) => polygon);
    if (corners.length < 4) continue;
    const top = k % 4;
    const others = ALL.filter((i) => i !== top);
    const amount = corners.reduce((sum, corner) => sum + corner[top], 0) / corners.length;
    // Each group of the others can also call the player at the top, as long as they pay the fixed amount.
    const values = Array.from({ length: 8 }, (_, small) => {
      const mask = others.reduce((whole, i, bit) => (small & (1 << bit) ? whole | (1 << i) : whole), 0);
      if (small === 0) return 0;
      if (small === 7) return game.values[15] - amount;
      return Math.max(game.values[mask], game.values[mask | (1 << top)] - amount);
    });
    const reduced = corePolygon({ players: ["1", "2", "3"], values });
    const { core } = cutAt(game, { top, others }, amount);
    assert.deepEqual(asSet(core.map((split) => others.map((i) => split[i]))), asSet(reduced));
    checked++;
  }
  assert.ok(checked > 30, `${checked} games`);
});

test("the cut contains exactly the splits without complaints", () => {
  const cut = { top: 3, others: [0, 1, 2] };
  const { triangle, core } = cutAt(partners, cut, shapley(partners)[3]);
  assert.equal(triangle.length, 3);
  for (const corner of core) assert.ok(inCore(partners, corner));
  assert.ok(!inCore(partners, triangle[0]));
});

test("the player who leaves the top takes the place of the one who arrives", () => {
  assert.deepEqual(cutBy({ top: 3, others: [0, 1, 2] }, 1), { top: 1, others: [0, 3, 2] });
});

test("turning keeps the shape of the solid and ends with the player at the top", () => {
  const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
  const edge = Math.sqrt(8 / 3);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  for (const start of ALL)
    for (const end of ALL)
      for (const angle of [0, 1, 4]) {
        const from = spin(uprightPose(start), angle);
        const poseAt = turnTo(from, end);
        from.forEach((corner, i) => near(distance(corner, poseAt(0)[i]), 0));
        for (const progress of [0, 0.3, 0.8, 1]) {
          const pose = poseAt(progress);
          for (const i of ALL) for (const j of ALL) if (i !== j) near(distance(pose[i], pose[j]), edge);
        }
        near(poseAt(1)[end][1], 1);
      }
});

test("the base is seen from above only a little, so the face without the top is hidden", () => {
  assert.ok(facing(uprightPose(3), 0b1000) < 0);
});
