import test from "node:test";
import assert from "node:assert/strict";
import {
  cell,
  create,
  step,
  release,
  disaster,
  paint,
  climate,
  valid,
  scenarios,
  rows,
  cols,
} from "../tools/ecosystem/world.js";

function run(world, days) {
  for (let i = 0; i < days; i++) step(world);
  return world;
}
test("ecosystem continues deterministically after project round trip", () => {
  const world = run(create(), 40);
  const restored = JSON.parse(JSON.stringify(world));
  assert.ok(valid(restored));
  assert.deepEqual(run(restored, 50), run(world, 50));
  assert.ok(world.births > 0 && world.kills > 0);
  assert.ok(world.animals.some((a) => a.generation > 1));
  assert.ok(world.animals.some((a) => a.brain[0] !== 1));
});
test("every scenario stays bounded through multiple annual cycles", () => {
  for (const i of scenarios.keys()) {
    const world = run(create(i), 300);
    assert.ok(valid(world));
    for (const a of world.animals) assert.ok(world.terrain[cell(a.x, a.y)]);
    assert.equal(
      world.history.at(-1).counts.reduce((a, b) => a + b),
      world.animals.length,
    );
  }
});
test("drought, frost and painting affect animal habitat", () => {
  const world = create();
  disaster(world, "drought");
  assert.equal(climate(world).growth, 0);
  run(world, 35);
  assert.ok(climate(world).rain > 0);
  disaster(world, "freeze");
  assert.equal(world.warming, -15);
  const { x, y } = world.animals[0];
  paint(world, x, y, 0);
  assert.equal(world.terrain[cell(x, y)], 0);
  assert.equal(release(world, 0, 10, [x, y]), 0);
  assert.ok(world.animals.every((a) => world.terrain[cell(a.x, a.y)]));
  paint(world, x, y, 2);
  assert.equal(world.plants[cell(x, y)], 1);
  assert.ok(release(world, 0, 10, [x, y]) > 0);
  disaster(world, "fire");
  assert.ok(valid(world));
});
test("reject bad files and cap introductions", () => {
  const world = create();
  release(world, 0, 1000);
  assert.equal(world.animals.length, 400);
  assert.ok(valid(world));
  assert.equal(
    valid({ ...world, animals: [{ ...world.animals[0], x: cols, y: rows }] }),
    false,
  );
  assert.equal(valid({ ...world, species: [] }), false);
  assert.equal(valid({ ...world, plants: [] }), false);
});
