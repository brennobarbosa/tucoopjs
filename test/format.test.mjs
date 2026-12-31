// The JSON format shared with tucoopy. `test/specs` is copied from there (npm run sync:format).
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";

import { SCHEMA_VERSION, deriveAnalysis, parseAnimationSpec } from "../dist/index.js";
import { validateAnimationSpecSchema } from "../dist/validate.js";
import { characteristicValueFn, maxExcess } from "../dist/viz_math.js";

const read = async (name) => JSON.parse(await readFile(new URL(`./specs/${name}`, import.meta.url), "utf8"));
const names = (await readdir(new URL("./specs", import.meta.url))).filter((f) => f !== "invalid.json");

const near = (a, b, what) => {
  assert.equal(a.length, b.length, what);
  a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) <= 1e-6, `${what}: ${a} != ${b}`));
};
const samePoints = (a, b, what) => {
  const sorted = (points) =>
    points.map((p) => p.map((x) => Math.round(x * 1e6) / 1e6 + 0)).sort((p, q) => p.reduce((d, x, i) => d || x - q[i], 0));
  assert.deepEqual(sorted(a), sorted(b), what);
};

for (const name of names) {
  test(`${name}: valid and readable`, async () => {
    const raw = await read(name);
    assert.deepEqual((await validateAnimationSpecSchema(raw)).errors, []);
    const spec = parseAnimationSpec(raw);
    assert.equal(spec.schema_version, SCHEMA_VERSION);
    assert.ok(spec.series[0].frames.length > 0);
  });

  test(`${name}: same results as Python`, async () => {
    const spec = parseAnimationSpec(await read(name));
    for (const { allocation, highlights } of spec.series.flatMap((s) => s.frames)) {
      const python = highlights?.diagnostics?.core;
      if (python) near([maxExcess(spec, allocation).excess], [python.max_excess], "max_excess");
    }
    if (!spec.analysis?.sets) return;
    const { solutions, sets } = deriveAnalysis({ ...spec, analysis: {} }).analysis;
    near(solutions.shapley.allocation, spec.analysis.solutions.shapley.allocation, "shapley");
    near(solutions.normalized_banzhaf.allocation, spec.analysis.solutions.normalized_banzhaf.allocation, "banzhaf");
    samePoints(sets.imputation.vertices, spec.analysis.sets.imputation.vertices, "imputation");
    samePoints(sets.core.vertices, spec.analysis.sets.core.vertices, "core");
    samePoints(sets.weber.points, spec.analysis.sets.weber.points, "weber");
  });
}

test("coalitions that are left out have value 0", async () => {
  const v = characteristicValueFn(parseAnimationSpec(await read("two_players.json")));
  assert.deepEqual([v(0), v(3)], [0, 5]);
});

for (const [name, raw] of Object.entries(await read("invalid.json"))) {
  test(`rejects ${name}`, () => assert.throws(() => parseAnimationSpec(raw), /^Error: Invalid spec/));
}

test("reads the previous minor version, but not analysis.core", async () => {
  const raw = { ...(await read("game_only.json")), schema_version: "0.1" };
  assert.equal(parseAnimationSpec(raw).game.n_players, 3);
  raw.analysis = { core: { vertices: [] } };
  assert.throws(() => parseAnimationSpec(raw), /analysis\.sets\.core/);
  assert.equal((await validateAnimationSpecSchema(raw)).valid, false);
});
