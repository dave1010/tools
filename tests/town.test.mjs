import test from "node:test";
import assert from "node:assert/strict";
import { empty, edit, survey, advance, demo } from "../tools/town-lab/model.js";
import { places, projection } from "../tools/town-lab/map.js";
function commuter() {
  const m = empty("Commute");
  Object.assign(m.cells[0], { zone: "home", people: 60 });
  m.cells[12].zone = "work";
  for (let i = 1; i < 12; i++) edit(m, i, "road");
  return m;
}
test("A road closure disconnects work until reopened", () => {
  const m = commuter();
  assert.equal(survey(m).employed, 33);
  edit(m, 5, "closed");
  assert.equal(survey(m).employed, 0);
  edit(m, 5, "closed");
  assert.equal(survey(m).employed, 33);
});
test("A frequent bus near both trip ends cuts road load at a cost", () => {
  const m = commuter();
  edit(m, 1, "stop");
  assert.equal(survey(m).riders, 0);
  m.bus = { stops: [[11.5, 0.5, "Offices"]] };
  const before = survey(m);
  assert.ok(before.riders > 0);
  m.interval = 5;
  const after = survey(m);
  assert.ok(after.load[5] < before.load[5]);
  assert.ok(after.expenses > before.expenses);
});
test("Planning budget, simulation history and population stay bounded", () => {
  const m = demo(),
    s = survey(m);
  advance(m, s);
  assert.equal(m.cash, 80000 + s.net);
  for (let day = 0; day < 95; day++) advance(m, survey(m));
  assert.equal(m.history.length, 90);
  assert.ok(m.cells.every((c) => c.people >= 0 && c.people <= 80));
});
test("Morebus and map geometry share a north-up 100 metre grid", () => {
  const { point } = projection(50.72, -1.877);
  assert.deepEqual(point([-1.877, 50.72]), [16, 16]);
  assert.ok(Math.abs(point([-1.877, 50.7208983])[1] - 15) < 0.001);
});

test("Town search falls back when Photon fails and coordinates stay local", async (t) => {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    requests.push(new URL(url).hostname);
    if (requests.length === 1) throw new TypeError("Failed to fetch");
    return Response.json({
      results: [
        {
          name: "Poole",
          admin1: "England",
          country: "United Kingdom",
          latitude: 50.71429,
          longitude: -1.98458,
        },
      ],
    });
  });
  assert.deepEqual(await places("Poole"), [
    ["Poole, England, United Kingdom", 50.71429, -1.98458],
  ]);
  assert.deepEqual(await places("50.72, -1.88"), [
    ["50.72, -1.88", 50.72, -1.88],
  ]);
  assert.deepEqual(requests, [
    "photon.komoot.io",
    "geocoding-api.open-meteo.com",
  ]);
});
