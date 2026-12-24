// Run with node --test tests/engineering.test.mjs (Node 22.12+).
import { gallery } from "../tools/mechanical-sandbox/gallery.js";
import { streets } from "../tools/solar-shadow/layers.js";
import { traffic } from "../tools/repo-city/profile.js";
import { sun, covered, roofPoint } from "../tools/solar-shadow/sun.js";
import {
  analyze as imports,
  calculate,
  slug,
} from "../tools/repo-city/data.js";
import test from "node:test";
import assert from "node:assert/strict";
import { analyze, fit } from "../tools/motion-lab/analysis.js";
import {
  assemble,
  dt,
  example,
  distance,
  resizeWheel,
} from "../tools/mechanical-sandbox/mechanics.js";
import { trace, bounds } from "../tools/photo-to-cad/geometry.js";
import { profile } from "../tools/solar-shadow/terrain.js";

function near(actual, expected, tolerance = 1e-6) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) < tolerance,
    `Expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

test("Motion Lab recovers gravity with missing frames and a calibrated ruler", () => {
  const fps = 24;
  const points = {};
  for (const frame of [0, 1, 3, 8, 10, 18, 20, 24]) {
    const t = frame / fps;
    points[frame] = { x: 100 + 200 * t, y: 600 - 500 * t + 490.5 * t * t };
  }
  const rows = analyze(
    {
      points,
      fps,
      ruler: [
        { x: 10, y: 30 },
        { x: 130, y: 190 },
      ],
      metres: 2,
    },
    720,
  );
  near(fit(rows), 9.81);
  for (const row of rows.slice(1, -1)) {
    near(row.vx, 2);
    near(row.vy, 5 - 9.81 * row.time);
    near(row.ay, -9.81);
  }
});

test("Motion Lab handles a rotation across the ±180 degree boundary", () => {
  const points = [170, 180, 190].map((angle) => {
    const a = (angle * Math.PI) / 180;
    return {
      x: 100,
      y: 100,
      b: { x: 100 + 30 * Math.cos(a), y: 100 - 30 * Math.sin(a) },
    };
  });
  near(analyze({ points, fps: 10 }, 200)[1].omega, 100);
});

test("Photo to CAD preserves the scale of an outline and an internal cutout", () => {
  const width = 100,
    height = 100;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let x = 10; x < 90; x++)
    for (let y = 20; y < 80; y++) {
      if (x >= 40 && x < 60 && y >= 40 && y < 60) continue;
      const start = 4 * (y * width + x);
      data.fill(0, start, start + 3);
    }
  const image = {
    width,
    height,
    getContext: () => ({ getImageData: () => ({ data }) }),
  };
  assert.deepEqual(trace(image, 145, false, 2).map(bounds), [
    { x: 10, y: 20, w: 80, h: 60 },
    { x: 40, y: 40, w: 20, h: 20 },
  ]);
});

test("Terrain gradients and horizon use east, north and clockwise compass bearings", () => {
  const { dx, dy, elevation, horizon } = profile(
    (east, north) => 120 + 0.2 * east - 0.03 * north,
    30,
  );
  near(elevation, 120);
  near(dx, 0.2);
  near(dy, -0.03);
  near(horizon[90], (Math.atan(0.2) * 180) / Math.PI);
  near(horizon[180], (Math.atan(0.03) * 180) / Math.PI);
  near(horizon[270], 0);
});

test("Changing gear size preserves meshing and changes the output speed", () => {
  const { model } = example("press");
  const [motor, idler, out] = model.parts;
  const { drives } = assemble(model);
  near(drives.get(idler).rpm, (-motor.rpm * motor.teeth) / idler.teeth);
  near(drives.get(out).rpm, (motor.rpm * motor.teeth) / out.teeth);
  resizeWheel(model.parts, out, 36);
  const updated = assemble(model);
  assert.equal(updated.gears.length, 2);
  near(updated.drives.get(out).rpm, (motor.rpm * motor.teeth) / 36);
});

test("Gallery entries have unique keys, titles and an experiment", () => {
  const entries = Object.values(gallery).flat();
  assert.equal(new Set(entries.map(([key]) => key)).size, entries.length);
  assert.equal(new Set(entries.map(([, title]) => title)).size, entries.length);
  for (const [key, title, tip] of entries) {
    assert.ok(key && title.trim() && tip.trim());
  }
});

test("Belt and gear outputs turn at equal speeds in opposite directions", () => {
  const { model } = example("lanes");
  const { drives } = assemble(model);
  const outputs = [...drives.keys()].filter((wheel) => !wheel.motor);
  assert.equal(outputs.length, 2);
  for (const wheel of outputs)
    near(drives.get(wheel).rpm, wheel.kind === "gear" ? -25 : 25);
});

test("Mirror pen travels vertically through a full revolution", () => {
  const { model, selected } = example("mirror");
  const sim = assemble(model);
  const pen = sim.byId.get(selected);
  const start = pen.y;
  let travel = 0;
  for (let i = 0; i < 2 / dt; i++) {
    assert.ok(sim.step());
    near(pen.x, 0, 0.01);
    travel = Math.max(travel, Math.abs(pen.y - start));
  }
  assert.ok(travel > 100);
  near(pen.y, start, 0.01);
});

test("All gallery examples run and preserve rod lengths over ten simulated seconds", () => {
  for (const [name] of Object.values(gallery).flat()) {
    const { model, selected } = example(name);
    const sim = assemble(model);
    assert.ok(sim.byId.has(selected), name);
    assert.deepEqual([...sim.warnings], [], name);
    for (let i = 0; i < 10 / dt; i++) {
      assert.ok(sim.step());
      for (const { link } of sim.rods) {
        near(
          distance(sim.anchor(link.a), sim.anchor(link.b)),
          link.length,
          0.1,
        );
      }
    }
  }
});

test("Greenwich noon on the summer solstice casts northward shadows", () => {
  const site = { lat: 51.48, lon: 0, date: "2026-06-21", dx: 0, dy: 0 };
  const noon = sun(site, 720);
  near(noon.alt, 62, 0.15);
  near(noon.az, 180, 1);
  near(noon.sy, 0.532, 0.01);
  assert.ok(noon.lit);
  assert.ok(!sun(site, 0).lit);
  assert.ok(!sun({ ...site, horizon: Array(360).fill(70) }, 720).lit);
});

test("Repository City isolates a circular dependency and counts file changes", () => {
  assert.equal(slug("https://github.com/dave1010/tools.git"), "dave1010/tools");
  const paths = new Set(["src/page.ts", "src/lib/a.ts", "src/b.ts"]);
  const files = [
    { path: "src/page.ts", id: "1", imports: ["src/b.ts"] },
    { path: "src/lib/a.ts", id: "2", imports: ["src/b.ts"] },
    { path: "src/b.ts", id: "3", imports: ["src/lib/a.ts"] },
  ];
  const scan = imports(
    'import b from "../b"; import ext from "external";',
    files[1],
    paths,
  );
  assert.deepEqual(scan.imports, ["src/b.ts"]);
  const previous = files.map((f) => (f.id === "3" ? { ...f, id: "0" } : f));
  const result = calculate([{ files: previous }, { files }], 1);
  assert.equal(result.get("src/b.ts").edits, 1);
  assert.equal(result.get("src/page.ts").edits, 0);
  assert.ok(result.get("src/b.ts").cycle);
  assert.ok(result.get("src/lib/a.ts").cycle);
  assert.ok(!result.get("src/page.ts").cycle);
});

test("Repository City resolves HTML entry points and root-relative modules", () => {
  const files = new Set([
    "tools/demo/index.html",
    "tools/demo/style.css",
    "tools/demo/app.js",
    "tools/workbench.js",
  ]);
  const page = imports(
    '<link href="style.css"><script src="/tools/demo/app.js?v=1"></script>',
    { path: "tools/demo/index.html" },
    files,
  );
  assert.deepEqual(page.imports, ["tools/demo/style.css", "tools/demo/app.js"]);
  const js = imports(
    'import {download} from "/tools/workbench.js"',
    { path: "tools/demo/app.js" },
    files,
  );
  assert.deepEqual(js.imports, ["tools/workbench.js"]);
});

test("CPU traffic aggregates samples from descendants on each cross-file edge", () => {
  const data = {
    nodes: ["a", "b", "b", "c"].map((file, id) => ({
      id,
      callFrame: { url: "file:///app/lib/" + file + ".js" },
      children: id < 3 ? [id + 1] : [],
    })),
    samples: [1, 2, 3, 3],
  };
  const paths = new Set(["lib/a.js", "lib/b.js", "lib/c.js"]);
  assert.deepEqual(traffic(data, paths), [
    { from: "lib/a.js", to: "lib/b.js", samples: 4 },
    { from: "lib/b.js", to: "lib/c.js", samples: 2 },
  ]);
});

test("A rooftop probe clears its own building but can be shaded by a taller neighbour", () => {
  const block = {
    p: [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    h: 5,
  };
  const s = { sx: 0, sy: 1 };
  const point = roofPoint({ points: block.p, x: 0, y: 0, turn: 0 });
  assert.equal(covered([block], point, s), true);
  assert.equal(covered([block], point, s, 5), false);
  const neighbour = { p: block.p.map(([x, y]) => [x, y - 4]), h: 10 };
  assert.equal(covered([block, neighbour], point, s, 5), true);
});

test("Street segments cross the study boundary in metres with north positive", () => {
  const layer = {
    length: 1,
    feature: () => ({
      type: 2,
      extent: 512,
      properties: { class: "primary", name: "Main Road" },
      loadGeometry: () => [
        [
          { x: 0, y: 230 },
          { x: 512, y: 230 },
        ],
      ],
    }),
  };
  const lines = streets(
    { transportation: layer, transportation_name: layer },
    1,
    2,
    1.5,
    2.5,
    512,
  );
  assert.equal(lines.length, 2);
  assert.deepEqual(lines[0].points, [
    [-256, 26],
    [256, 26],
  ]);
  assert.equal(lines[1].name, "Main Road");
  assert.equal(streets({ transportation: layer }, 1, 2, 1.5, 3, 512).length, 0);
});
