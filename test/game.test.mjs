import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { bargainingSet, isInBargainingSet, objectionOf } from "../dist/bargaining.js";
import { kernelSteps } from "../dist/kernel.js";
import { modiclusSteps } from "../dist/modiclus.js";
import { nucleolusSteps } from "../dist/nucleolus.js";
import { closestWeights, toPoint, toSplit } from "../dist/simplex.js";
import { parseGame, members, received } from "../dist/game.js";
import { limits, parseIncompleteGame, withKnowledge } from "../dist/incomplete.js";
import {
  arrivals,
  clip,
  complaints,
  corePolygon,
  equalSurplus,
  imputationVertices,
  isUnhappy,
  shapley,
} from "../dist/solutions.js";

const gas = parseGame({ v: { AB: 70, AC: 50, BC: 30, ABC: 100 } });
const close = (a, b) => a.forEach((ai, i) => assert.ok(Math.abs(ai - b[i]) < 1e-9, `${a} != ${b}`));

test("one-letter names need no separator, and missing coalitions are worth 0", () => {
  assert.deepEqual(gas.players, ["A", "B", "C"]);
  assert.deepEqual(gas.values, [0, 0, 0, 70, 0, 50, 30, 100]);
  assert.deepEqual(parseGame({ v: { BA: 3 } }).values, [0, 0, 0, 3]);
});

test("longer names are separated by commas and keep the given order", () => {
  const g = parseGame({ players: ["Bia", "Ana"], v: { Bia: 1, "Ana, Bia": 4 } });
  assert.deepEqual(g, { players: ["Bia", "Ana"], values: [0, 1, 0, 4] });
  assert.deepEqual(parseGame({ v: { Ana: 1, "Ana,Bia": 4 } }).players, ["Ana", "Bia"]);
});

test("mistakes in the game are explained", () => {
  assert.throws(() => parseGame({}), /expected an object/);
  assert.throws(() => parseGame({ v: { AA: 1 } }), /appears twice/);
  assert.throws(() => parseGame({ v: { AB: 1, BA: 2 } }), /same coalition/);
  assert.throws(() => parseGame({ v: { A: NaN } }), /finite number/);
  assert.throws(() => parseGame({ v: { A: 1, "": 2 } }), /empty coalition/);
  assert.throws(() => parseGame({ players: ["A"], v: { B: 1 } }), /unknown player/);
  assert.throws(() => parseGame({ players: ["A", "A"], v: {} }), /repeated/);
});

test("solutions of the pipeline game", () => {
  close(shapley(gas), [130 / 3, 100 / 3, 70 / 3]);
  close(equalSurplus(gas), [100 / 3, 100 / 3, 100 / 3]);
});

test("orders of arrival of the pipeline game", () => {
  const orders = arrivals(gas);
  assert.deepEqual(
    orders.map(({ order }) => order.join("")),
    ["012", "021", "102", "120", "201", "210"]
  );
  assert.deepEqual(orders[0].added, [0, 70, 30]);
  assert.deepEqual(orders[5].added, [70, 30, 0]);
  for (const { added } of orders) assert.equal(received(added, 7), 100);
});

test("positions in the triangle", () => {
  const game = parseGame({ v: { A: 10, AB: 60, AC: 40, BC: 20, ABC: 100 } });
  for (const split of [
    [100, 0, 0],
    [10, 90, 0],
    [30, 30, 40],
  ])
    close(toSplit(game, toPoint(game, split)), split);
  // A point outside goes to the closest split of the triangle.
  close(toSplit(game, { x: 230, y: -500 }), [100, 0, 0]);
  close(closestWeights([0.7, 0.7, -0.4]), [0.5, 0.5, 0]);
  close(closestWeights([0.2, 0.3, 0.5]), [0.2, 0.3, 0.5]);
});

test("core of the pipeline game", () => {
  const core = corePolygon(gas);
  const expected = [
    [70, 0, 30],
    [70, 30, 0],
    [50, 50, 0],
    [20, 50, 30],
  ];
  assert.equal(core.length, expected.length);
  for (const x of expected)
    assert.ok(
      core.some((y) => y.every((yi, i) => Math.abs(yi - x[i]) < 1e-9)),
      `${x}`
    );
});

test("empty core, no imputations and a core with a single point", () => {
  assert.deepEqual(corePolygon(parseGame({ v: { AB: 1, AC: 1, BC: 1, ABC: 1 } })), []);
  assert.deepEqual(imputationVertices(parseGame({ v: { A: 2, B: 2, C: 2, ABC: 1 } })), []);
  const point = corePolygon(parseGame({ v: { AB: 2, AC: 2, BC: 2, ABC: 3 } }));
  assert.equal(point.length, 1);
  close(point[0], [1, 1, 1]);
  assert.equal(corePolygon(parseGame({ v: { AB: 1, AC: 1, ABC: 1 } })).length, 1);
});

test("the core contains exactly the splits without complaints", () => {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const scale of [1e-6, 1, 1e6]) {
    for (let k = 0; k < 200; k++) {
      const values = Array.from({ length: 8 }, (_, S) => (S ? scale * random() * members(S, 3).length ** 1.5 : 0));
      const game = { players: ["A", "B", "C"], values };
      const core = corePolygon(game);
      for (const x of core) {
        assert.ok(!isUnhappy(game, complaints(game, x)[0]));
        assert.ok(Math.abs(received(x, 7) - values[7]) < 1e-9 * scale);
      }
      // A grid over the triangle must agree with the polygon about where the core is.
      const corners = imputationVertices(game);
      if (!corners.length || core.length) continue;
      for (let i = 0; i <= 20; i++)
        for (let j = 0; i + j <= 20; j++) {
          const w = [i / 20, j / 20, 1 - (i + j) / 20];
          const x = [0, 1, 2].map((p) => w.reduce((s, wk, c) => s + wk * corners[c][p], 0));
          assert.ok(isUnhappy(game, complaints(game, x)[0]));
        }
    }
  }
});

test("the worst complaint comes first", () => {
  const [worst] = complaints(gas, [20, 30, 50]);
  assert.deepEqual(worst, { mask: 3, worth: 70, receives: 50, excess: 20 });
  assert.equal(clip([[0], [2]], (x) => x[0] - 1, 0).length, 2);
});

const reference = JSON.parse(readFileSync(new URL("./nucleolus.json", import.meta.url), "utf8"));
test(`nucleolus: same result as tucoopy in ${reference.length} games with 2 to 4 players`, () => {
  for (const { v, x } of reference) {
    const n = Math.log2(v.length);
    const steps = nucleolusSteps({ players: ["A", "B", "C", "D"].slice(0, n), values: v });
    const scale = Math.max(...v.map(Math.abs)) || 1;
    steps.x.forEach((xi, i) => assert.ok(Math.abs(xi - x[i]) < 1e-7 * scale, `${v}: ${steps.x} != ${x}`));
  }
});

test("rounds of the nucleolus, as worked out by hand in the documentation", () => {
  const { x, rounds } = nucleolusSteps(parseGame({ v: { AB: 60, AC: 40, BC: 20, ABC: 100 } }));
  close(x, [50, 30, 20]);
  close(
    rounds.map((r) => r.level),
    [-20, -30]
  );
  assert.deepEqual(
    rounds.map((r) => r.settled),
    [
      [3, 4],
      [2, 5, 6],
    ]
  );
  assert.equal(rounds[0].region.length, 2);
  assert.equal(rounds[1].region.length, 1);
});

test("nucleolus of games without rounds and without imputations", () => {
  assert.deepEqual(nucleolusSteps(parseGame({ v: { A: 1, B: 1, C: 1, ABC: 3 } })), { x: [1, 1, 1], rounds: [] });
  assert.equal(nucleolusSteps(parseGame({ v: { A: 2, B: 2, AB: 1 } })), null);
  assert.throws(() => nucleolusSteps(parseGame({ v: { ABCDE: 1 } })), /at most 4/);
});

// Random games with 3 players, and splits of each one that `BargainingSet` of tucoopy accepts or rejects.
const threats = JSON.parse(readFileSync(new URL("./threats.json", import.meta.url), "utf8"));
const threePlayers = (values) => ({ players: ["A", "B", "C"], values });
const isNear = (a, b, values) => a.every((ai, i) => Math.abs(ai - b[i]) < 1e-6 * Math.max(...values.map(Math.abs)));

test(`modiclus: same result as tucoopy in ${threats.length} games`, () => {
  for (const { v, modiclus } of threats) {
    const { x } = modiclusSteps(threePlayers(v));
    assert.ok(isNear(x, modiclus, v), `${v}: ${x} != ${modiclus}`);
  }
});

test(`bargaining set: same answers as tucoopy in ${threats.length} games`, () => {
  for (const { v, bargaining, justified } of threats) {
    const game = threePlayers(v);
    for (const x of bargaining) assert.ok(isInBargainingSet(game, x), `${v}: ${x}`);
    for (const x of justified) assert.ok(!isInBargainingSet(game, x), `${v}: ${x}`);
    for (const corner of bargainingSet(game).flat()) assert.ok(isInBargainingSet(game, corner), `${v}: ${corner}`);
  }
});

test("with 3 players, transfers from any corner lead to the nucleolus, which is in the bargaining set", () => {
  for (const { v } of threats) {
    const game = threePlayers(v);
    const nucleolus = nucleolusSteps(game).x;
    for (const corner of imputationVertices(game)) {
      const { x } = kernelSteps(game, corner);
      assert.ok(isNear(x, nucleolus, v), `${v}: ${x} != ${nucleolus}`);
    }
    assert.ok(isInBargainingSet(game, nucleolus), `${v}`);
  }
});

const pipeline = parseGame({ v: { AB: 80, AC: 60, BC: 70, ABC: 100 } });

test("an equal split of the pipeline: one transfer leads to the kernel", () => {
  const { transfers, x, isComplete } = kernelSteps(pipeline, [100 / 3, 100 / 3, 100 / 3]);
  assert.ok(isComplete);
  assert.equal(transfers.length, 1);
  assert.deepEqual([transfers[0].from, transfers[0].to], [2, 1]);
  close([transfers[0].amount], [10]);
  close(x, [100 / 3, 130 / 3, 70 / 3]);
});

test("an objection is justified when the other player cannot match the offer", () => {
  const objection = objectionOf(pipeline, [100 / 3, 100 / 3, 100 / 3], 0, 2);
  assert.equal(objection.verdict, "justified");
  assert.equal(objection.offer, 40);
  assert.equal(objectionOf(pipeline, [50, 50, 0], 0, 2).verdict, "none");
  assert.equal(objectionOf(pipeline, [20, 50, 30], 2, 0).verdict, "none");
  assert.equal(objectionOf(pipeline, [30, 0, 70], 0, 1).verdict, "none");
});

test("modiclus of the gloves game, as worked out by hand in the documentation", () => {
  const { x, rounds } = modiclusSteps(parseGame({ v: { AC: 1, BC: 1, ABC: 1 } }));
  close(x, [0.25, 0.25, 0.5]);
  close([rounds[0].level], [0.75]);
  assert.throws(() => modiclusSteps(parseGame({ v: { ABCD: 1 } })), /at most 3/);
});

// Limits of random games, computed by `value_bounds` of tucoopy. `lower: null` means that the values contradict
// the assumption.
const incomplete = JSON.parse(readFileSync(new URL("./incomplete.json", import.meta.url), "utf8"));

test("the limits of unknown pairs are the ones of tucoopy", () => {
  for (const { values, assume, lower, upper } of incomplete) {
    const found = limits({ players: ["A", "B", "C"], values }, assume);
    if (lower === null) {
      assert.equal(found, null, `${assume} ${values}`);
    } else {
      close(found.lower.values, lower);
      close(found.upper.values, upper);
    }
  }
});

test("a known pair narrows the limits of the others only in convex games", () => {
  const game = parseIncompleteGame({ v: { AB: 60, AC: null, BC: null, ABC: 100 } });
  assert.deepEqual(limits(game, "superadditive").upper.values.slice(5, 7), [100, 100]);
  assert.deepEqual(limits(game, "convex").upper.values.slice(5, 7), [40, 40]);
  const hidden = withKnowledge(game, 0b011, null);
  assert.deepEqual(limits(hidden, "convex").upper.values, [0, 0, 0, 100, 0, 100, 100, 100]);
});

test("unknown values are read from null, and only pairs can be unknown", () => {
  const game = parseIncompleteGame({ players: ["Ana", "Bia", "Caio"], v: { "Caio,Ana": null, "Ana,Bia,Caio": 9 } });
  assert.deepEqual(game.values, [0, 0, 0, 0, 0, null, 0, 9]);
  assert.throws(() => parseIncompleteGame({ v: { A: null, ABC: 1 } }), /"A" must be known/);
  assert.throws(() => parseIncompleteGame({ v: { ABC: null } }), /"A,B,C" must be known/);
  assert.throws(() => parseIncompleteGame({ v: { AB: null } }), /3 players/);
  assert.throws(() => parseIncompleteGame({ v: { AB: "x", ABC: 1 } }), /finite number/);
});
