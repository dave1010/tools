import test from "node:test";
import assert from "node:assert/strict";
import {
  World,
  W,
  N,
  STEAM,
  LAVA,
  STONE,
  WATER,
  ICE,
  SEED,
  SAND,
  FIRE,
  CHILLER,
  HEATER,
  WELL,
  PUSH,
} from "../tools/physics-of-everything/engine.js";
import { scene, scenes } from "../tools/physics-of-everything/scenes.js";
function run(world, ticks) {
  for (let i = 0; i < ticks; i++) world.step();
}
test("A moving cell advances one step and cannot wrap across the side", () => {
  const world = new World();
  world.set(W - 1, SAND);
  world.step();
  assert.equal(world.cells[2 * W - 1], SAND);
  world.gravity = 0;
  world.step();
  assert.equal(world.cells[2 * W - 1], SAND);
  assert.equal(
    world.cells.reduce((a, b) => a + b),
    SAND,
  );
});
test("Thermal reactions convert both substances and count events", () => {
  const world = new World();
  world.set(22, LAVA);
  world.set(23, WATER);
  world.react(22, 23);
  assert.equal(world.cells[22], STONE);
  assert.equal(world.cells[23], STEAM);
  world.set(22, CHILLER);
  world.react(22, 23);
  assert.equal(world.cells[23], WATER);
  world.react(22, 23);
  assert.equal(world.cells[23], ICE);
  assert.equal(world.score.steam, 1);
  assert.equal(world.score.ice, 1);
});
test("Attractors and repellers produce opposite local vectors", () => {
  const world = new World();
  world.set(20, WELL);
  world.fields();
  assert.ok(world.pullX[15] > 0);
  world.set(20, PUSH);
  world.fields();
  assert.ok(world.pullX[15] < 0);
  assert.equal(world.pullX[100], 0);
});
test("A snapshot resumes deterministically and rejects malformed saves", () => {
  const a = scene(4),
    b = new World();
  run(a, 12);
  b.restore(a.snapshot());
  run(a, 6);
  run(b, 6);
  assert.deepEqual(a.snapshot(), b.snapshot());
  assert.throws(() =>
    b.restore({ ...a.snapshot(), cells: new Uint8Array(N - 1) }),
  );
});
test("All six challenge scenes have playable goals that require intervention", () => {
  const actions = [
    [98, SEED],
    [64, SAND],
    [110, CHILLER],
    [124, HEATER],
    null,
    [83, FIRE],
  ];
  for (const [i, action] of actions.entries()) {
    const world = scene(i);
    const { key, target, name } = scenes[i];
    run(world, 180);
    assert.ok(world.score[key] < target, name + " self-completed");
    if (action)
      for (
        let x = i === 1 ? 63 : 0;
        x < (i === 1 ? 163 : W);
        x += i === 1 ? 4 : i === 0 ? 5 : 6
      )
        world.brush(x, action[0], i === 1 ? 3 : 2, action[1]);
    else world.gravity = 0;
    run(world, 260);
    assert.ok(
      world.score[key] >= target,
      name + " reached " + world.score[key] + " of " + target,
    );
  }
});
