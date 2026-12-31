// Files shared with tucoopy. `test/specs` is copied from there (npm run sync:format).
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { parseGame } from "../dist/game.js";
import { nucleolusSteps } from "../dist/nucleolus.js";
import { complaints, corePolygon, imputationVertices, shapley } from "../dist/solutions.js";
import { coreFaces } from "../dist/tetrahedron.js";

const folder = new URL("./specs/", import.meta.url);
const read = async (name) => JSON.parse(await readFile(new URL(name, folder), "utf8"));

const near = (a, b, what) => {
  assert.equal(a.length, b.length, what);
  a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) <= 1e-6, `${what}: ${a} != ${b}`));
};
const asSet = (points) => [...new Set(points.map((point) => point.map((x) => (x + 0).toFixed(5)).join(" ")))].sort();

for (const name of await readdir(folder)) {
  if (name === "invalid.json") continue;
  test(`${name}: the game, and the same results as tucoopy`, async () => {
    const file = await read(name);
    const game = parseGame(file);
    assert.equal(game.players.length, file.game.n_players);
    for (const { coalition_mask: mask, value } of file.game.characteristic_function)
      assert.equal(game.values[mask], value);

    for (const { allocation, highlights } of (file.series ?? []).flatMap(({ frames }) => frames)) {
      const core = highlights?.diagnostics?.core;
      if (core) near([complaints(game, allocation)[0].excess], [core.max_excess], "largest dissatisfaction");
    }
    if (!file.analysis?.sets) return;
    const { solutions, sets } = file.analysis;
    near(shapley(game), solutions.shapley.allocation, "Shapley value");
    if (game.players.length > 4) return;
    if (solutions.nucleolus) near(nucleolusSteps(game).x, solutions.nucleolus.allocation, "nucleolus");
    assert.deepEqual(asSet(imputationVertices(game)), asSet(sets.imputation.vertices), "imputations");
    if (game.players.length === 2) return;
    const core = game.players.length === 3 ? corePolygon(game) : coreFaces(game).flatMap(({ polygon }) => polygon);
    assert.deepEqual(asSet(core), asSet(sets.core.vertices), "core");
  });
}

test("players without names, and coalitions left out", () => {
  const game = parseGame({
    schema_version: "0.1",
    game: { n_players: 2, characteristic_function: [{ coalition_mask: 3, value: 5 }] },
  });
  assert.deepEqual(game, { players: ["P1", "P2"], values: [0, 0, 0, 5] });
});

for (const [name, file] of Object.entries(await read("invalid.json"))) {
  test(`rejects ${name}`, () => assert.throws(() => parseGame(file), /^Error: Invalid (file|game)/));
}
