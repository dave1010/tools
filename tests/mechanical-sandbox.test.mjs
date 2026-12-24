// Run with Node 22.12+.
import test from "node:test";
import assert from "node:assert/strict";
import { gallery } from "../tools/mechanical-sandbox/gallery.js";
import {
  example,
  assemble,
  dt,
  body,
  resizeWheel,
  tau,
  distance,
} from "../tools/mechanical-sandbox/mechanics.js";
import { sizeStage } from "../tools/mechanical-sandbox/machines.js";
import {
  validate,
  duplicate,
  without,
  fromHash,
  shareHash,
} from "../tools/mechanical-sandbox/project.js";
function near(a, b, tolerance = 1e-6) {
  assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
}
function run(sim, seconds) {
  for (let i = 0; i < Math.round(seconds / dt); i++) assert.ok(sim.step());
}
function speed(sim, id) {
  return sim.drives.get(sim.byId.get(id)).rpm;
}
test("Independent coaxial hands complete a 60 × 12 clock train", () => {
  const { model } = example("timepiece");
  const sim = assemble(model);
  near(speed(sim, 1), 1);
  near(speed(sim, 4), 1 / 60);
  near(speed(sim, 8), 1 / 720);
  assert.equal(sim.gears.length, 4);
  const start = model.parts.map((p) => p.angle);
  run(sim, 1);
  for (const i of [0, 3, 7])
    near(model.parts[i].angle - start[i], (speed(sim, i + 1) * tau) / 60);
});
test("A rigid shaft transfers angular speed, a depth change breaks the mesh", () => {
  const { model } = example("compound");
  let sim = assemble(model);
  near(speed(sim, 2), speed(sim, 3));
  near(speed(sim, 4), 2);
  resizeWheel(model.parts, model.parts[1], 30);
  sim = assemble(model);
  near(speed(sim, 4), 4);
  near(distance(model.parts[1], model.parts[2]), 0);
  model.parts[3].layer = 3;
  near(speed(assemble(model), 4), 0);
});
test("Internal mesh preserves rotation, with one fixed member in each planetary mode", () => {
  near(speed(assemble(example("inside").model), 2), 12);
  for (const [name, held] of [
    ["planetary", 2],
    ["overdrive", 1],
    ["reverseStage", 3],
  ]) {
    const { model } = example(name);
    const [s, r, c, p] = model.parts;
    const sim = assemble(model);
    near(speed(sim, held), 0);
    const arm = speed(sim, c.id);
    near(
      s.teeth * (speed(sim, s.id) - arm) + r.teeth * (speed(sim, r.id) - arm),
      0,
    );
    near(
      s.teeth * (speed(sim, s.id) - arm) + p.teeth * (speed(sim, p.id) - arm),
      0,
    );
    run(sim, 0.5);
    near(distance(p, c), (s.teeth + p.teeth) * 2.5);
  }
});
test("Stage resizing keeps planets in contact and rejects impossible sizes", () => {
  const { model } = example("planetary");
  const [s, r, c, p] = model.parts;
  assert.ok(sizeStage(model.parts, c, 80, 80));
  assert.ok(sizeStage(model.parts, c, 25, 24));
  assert.equal(s.teeth, 24);
  assert.equal(sizeStage(model.parts, c, 30, 18), undefined);
  const sim = assemble(model);
  near(r.teeth, 66);
  near(distance(c, p), 120);
  near(speed(sim, c.id), (45 * 30) / 96);
});
test("Racks translate by pitch travel, cams lift by eccentricity", () => {
  const rack = assemble(example("rackDrive").model);
  run(rack, 1);
  near(rack.byId.get(2).x, 150 - (60 * tau * 4) / 60);
  const cam = assemble(example("valve").model);
  const p = cam.byId.get(4);
  const initial = p.y;
  run(cam, 60 / 36 / 4);
  near(p.y - initial, 20);
});
test("A beam's two tap points move in proportion to their distances from its pivot", () => {
  const sim = assemble(example("beam").model);
  run(sim, 0.4);
  const beam = sim.byId.get(3);
  const y = (fraction) => sim.anchor({ id: beam.id, fraction }).y;
  assert.ok(Math.abs(y(1)) > 10);
  near(y(2 / 3), 2 * y(1 / 3));
});
test("Shared designs round trip all gallery references and support old projects", async () => {
  for (const [key] of Object.values(gallery).flat()) {
    const { model } = example(key);
    const loaded = await fromHash(await shareHash(model));
    assert.deepEqual(loaded, validate(model), key);
    const sim = assemble(loaded);
    assert.equal(sim.warnings.size, 0, key);
    assert.ok(sim.step());
  }
  const legacy = validate({
    drag: 0,
    gravity: 0,
    parts: [
      {
        id: 1,
        kind: "gear",
        teeth: 20,
        x: 0,
        y: 0,
        angle: 0,
        motor: true,
        rpm: 20,
        torque: 1,
      },
    ],
  });
  near(speed(assemble(legacy), 1), 20);
});
test("Reject cyclic beam references and missing carriers", () => {
  const { model } = example("beam");
  model.parts[2].a.id = 3;
  assert.throws(() => validate(model));
  const stage = example("planetary").model;
  delete stage.parts[0].stage;
  assert.throws(() => validate(stage));
  stage.parts[0].stage = 3;
  stage.parts[3].arm = 999;
  assert.throws(() => validate(stage));
});
test("Duplicating a planetary stage remaps its internal references and output shaft", () => {
  const { model } = example("planetary");
  const copy = duplicate(model.parts, new Set([3]), 1000, 0);
  assert.equal(copy.length, 7);
  const [s, r, c, p] = copy;
  assert.equal(c.sun, s.id);
  assert.equal(c.annulus, r.id);
  assert.equal(p.arm, c.id);
  assert.notEqual(c.shaft, model.parts[2].shaft);
  assert.equal(copy[6].shaft, c.shaft);
  const parts = [...model.parts, ...copy];
  const sim = assemble(validate({ ...model, parts }));
  near(speed(sim, c.id), 11.25);
  assert.equal(without(parts, new Set([c.id])).length, model.parts.length + 1);
});
test("Rotational inertia, load and spring reaction affect angular velocity", () => {
  const race = assemble(example("flywheel").model);
  run(race, 0.1);
  near(speed(race, 1) / speed(race, 2), 10);
  const { model } = example("brake");
  const stopped = assemble(model);
  run(stopped, 1);
  near(speed(stopped, 1), 0);
  model.parts[0].torque = 2;
  const moving = assemble(model);
  run(moving, 1);
  near(speed(moving, 1), 60);
  const drum = assemble(example("rewind").model);
  run(drum, 0.3);
  assert.ok(speed(drum, 1) > 1);
});
test("Head-on joint collisions conserve momentum and respect depth and restitution", () => {
  for (const [layer, bounce, expected] of [
    [1, 1, -100],
    [1, 0.5, -50],
    [2, 1, 100],
  ]) {
    const a = body("mass", 1, -13, 0),
      b = body("mass", 2, 13, 0);
    a.vx = 100;
    b.vx = -100;
    b.layer = layer;
    const sim = assemble({
      parts: [a, b],
      physics: true,
      collisions: true,
      restitution: bounce,
      drag: 0,
      gravity: 0,
    });
    sim.step();
    near(a.vx, expected);
    near(a.vx + b.vx, 0);
  }
});

test("A fast marble stays above a thin rail and passes through a different layer", () => {
  for (const layer of [1, 2]) {
    const ball = body("mass", 1, 0, -12);
    ball.size = 5;
    ball.vy = 9600;
    const track = body("track", 2, -100, 0);
    Object.assign(track, { layer, dx: 200, size: 5, bounce: 0.5 });
    const sim = assemble({ parts: [ball, track], gravity: 0, drag: 0 });
    assert.ok(sim.step());
    if (layer === 1) {
      assert.ok(ball.y <= -10);
      near(ball.vy, -4800);
    } else near(ball.y, 28);
  }
});

test("Switchbacks deliver a marble into the cup and a curved bowl retains all balls", () => {
  const { model } = example("cascade");
  const sim = assemble(model);
  run(sim, 7);
  const ball = model.parts.find((p) => p.marble);
  assert.ok(ball.x > -255 && ball.x < -100 && ball.y > 360 && ball.y < 415);
  const bowl = example("bowl").model;
  run(assemble(bowl), 8);
  for (const p of bowl.parts.filter((p) => p.marble))
    assert.ok(p.y < 195 && Math.abs(p.x) < 320);
});

test("Pinball launch, bumper score, drain and second serve", () => {
  const sim = assemble(example("pinball").model);
  const f = sim.field;
  run(sim, 1);
  assert.equal(f.ready, true);
  near(f.ball.y, f.spawn.y);
  f.launch();
  f.launch();
  assert.equal(f.shots, 1);
  run(sim, 1);
  assert.ok(f.ball.y < 0);
  run(sim, 7);
  assert.ok(f.score >= 100);
  assert.equal(f.ready, true);
  near(f.ball.x, f.spawn.x);
  near(f.ball.y, f.spawn.y);
  f.launch();
  assert.equal(f.shots, 2);
  assert.equal(f.ready, false);
  run(sim, 8);
  f.launch();
  run(sim, 8);
  assert.ok(f.finished);
  assert.ok(f.score >= 300);
  f.launch();
  assert.equal(f.shots, 1);
  assert.equal(f.score, 0);
  assert.equal(f.finished, false);
});

test("A flipper strikes a resting marble and releases independently", () => {
  const paddle = body("flipper", 1, 0, 0);
  Object.assign(paddle, { dx: 90, dy: 0 });
  const other = body("flipper", 2, 300, 0);
  other.dx = -90;
  const ball = body("mass", 3, 70, -25);
  const sim = assemble({ parts: [paddle, other, ball], gravity: 0, drag: 0 });
  sim.field.controls.left = true;
  run(sim, 0.08);
  assert.ok(ball.vy < -100);
  near(sim.field.byId.get(2).angle, 0);
  assert.ok(sim.field.byId.get(1).angle < 0);
  sim.field.controls.left = false;
  run(sim, 0.2);
  near(sim.field.byId.get(1).angle, 0);
});
