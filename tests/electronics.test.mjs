import test from "node:test";
import assert from "node:assert/strict";
import { simulate, validate } from "../tools/electronics-workbench/circuit.mjs";
import { example, examples } from "../tools/electronics-workbench/examples.mjs";
function run(key) {
  const p = validate(JSON.parse(JSON.stringify(example(key))));
  const r = simulate(p);
  return p.channels.map((k) => r.traces[r.index.get(k)]);
}
test("examples survive project import and simulation", () => {
  for (const key of Object.keys(examples)) {
    const r = simulate(validate(example(key)));
    assert.equal(r.unsettled, false, key);
    for (const t of r.traces) assert.ok(t.every(Number.isFinite));
  }
});
test("divider accounts for series resistance", () => {
  const [a, b] = run("divider");
  assert.ok(Math.abs(b[0] - (9 * 2000) / 3000.1) < 1e-5);
  assert.ok(a[0] > 8.99);
});
test("one RC time constant charges to 63 percent", () => {
  const [a, b] = run("low");
  assert.ok(Math.abs(b[47] / a[47] - (1 - Math.exp(-1))) < 0.01);
});
test("half adder produces sum and carry", () => {
  const [sum, carry] = run("adder");
  assert.ok(sum[5] < 0.1 && carry[5] > 4.9);
  assert.ok(sum[200] > 4.9 && carry[200] < 0.1);
  assert.ok(sum[500] < 0.1 && carry[500] < 0.1);
});
test("invalid terminal references are rejected", () => {
  const p = example("low");
  p.wires.push(["100.0", "1.0"]);
  assert.throws(() => validate(p));
});
