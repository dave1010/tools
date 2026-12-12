// SI units in the solver. Component values in the editor use the indicated units.
export const specs = {
  dc: ["Supply", "V", 5, -100, 100],
  sine: ["Sine", "V peak", 5, 0, 100],
  pulse: ["Pulse", "V high", 5, 0, 100],
  resistor: ["Resistor", "Ω", 1000, 0.01, 1e8],
  capacitor: ["Capacitor", "μF", 1, 0.001, 1e5],
  inductor: ["Inductor", "mH", 10, 0.001, 1e5],
  diode: ["Diode", "V forward", 0.7, 0.05, 5],
  switch: ["Switch", "", 1, 0, 1],
  ground: ["Ground", "", 0, 0, 0],
  and: ["AND", "", 0, 0, 0],
  or: ["OR", "", 0, 0, 0],
  xor: ["XOR", "", 0, 0, 0],
  not: ["NOT", "", 0, 0, 0],
};
export const gate = (p) => ["and", "or", "xor", "not"].includes(p.type);
export const generator = (p) => ["sine", "pulse"].includes(p.type);
export function terminals(p) {
  const local =
    p.type === "ground"
      ? [[0, -20]]
      : gate(p) && p.type !== "not"
        ? [
            [-60, -20],
            [-60, 20],
            [60, 0],
          ]
        : [
            [-60, 0],
            [60, 0],
          ];
  return local.map(([x, y], i) => {
    for (let j = 0; j < p.turn; j++) [x, y] = [-y, x];
    return { x: x + p.x, y: y + p.y, key: p.id + "." + i };
  });
}
export function component(
  type,
  id,
  x,
  y,
  turn = 0,
  value = specs[type][2],
  hz = 100,
) {
  return { type, id, x, y, turn, value, hz };
}
export function validate({ parts, wires, channels, duration }) {
  const keys = new Set(),
    ids = new Set();
  const check = (v) => {
    if (!v) throw Error("Invalid circuit project");
  };
  const inRange = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
  check(
    Array.isArray(parts) &&
      parts.length <= 36 &&
      Array.isArray(wires) &&
      wires.length <= 100,
  );
  const copy = parts.map(({ type, id, x, y, turn, value, hz }) => {
    check(
      typeof type === "string" &&
        Object.hasOwn(specs, type) &&
        Number.isInteger(id) &&
        inRange(id, 1, 999999) &&
        !ids.has(id),
    );
    check(
      inRange(x, -10000, 10000) &&
        inRange(y, -10000, 10000) &&
        Number.isInteger(turn) &&
        inRange(turn, 0, 3),
    );
    check(
      inRange(hz, 0.1, 10000) && inRange(value, specs[type][3], specs[type][4]),
    );
    ids.add(id);
    const p = component(type, id, x, y, turn, value, hz);
    for (const a of terminals(p)) keys.add(a.key);
    return p;
  });
  check(
    Array.isArray(channels) &&
      channels.length === 2 &&
      channels.every((k) => k === null || keys.has(k)),
  );
  check(
    wires.every(
      (w) =>
        Array.isArray(w) &&
        w.length === 2 &&
        w[0] !== w[1] &&
        w.every((k) => keys.has(k)),
    ),
  );
  check(inRange(duration, 0.0001, 10));
  return { parts: copy, wires, channels, duration };
}

// Merge terminals connected by wires into electrical nets. Every ground is net zero.
export function nets({ parts, wires }) {
  const parent = new Map();
  function root(k) {
    while (parent.has(k)) k = parent.get(k);
    return k;
  }
  for (const p of parts)
    if (p.type === "ground") parent.set(p.id + ".0", "gnd");
  for (const [a, b] of wires) {
    const x = root(a),
      y = root(b);
    if (x !== y) parent.set(x === "gnd" ? y : x, x === "gnd" ? x : y);
  }
  const names = new Map([["gnd", 0]]);
  const index = new Map();
  for (const p of parts)
    for (const { key } of terminals(p)) {
      const net = root(key);
      if (!names.has(net)) names.set(net, names.size);
      index.set(key, names.get(net));
    }
  return { index, size: names.size };
}

// Symmetric conductance matrix. All voltage sources have a finite series
// resistance, so the diagonal is positive after adding leakage to ground.
function solve(A, v, n) {
  for (let i = 1; i < n; i++) {
    const pivot = A[i],
      d = pivot[i];
    for (let j = i + 1; j < n; j++) {
      const row = A[j],
        f = row[i] / d;
      if (!f) continue;
      for (let k = i + 1; k <= n; k++) row[k] -= f * pivot[k];
    }
  }
  for (let i = n - 1; i > 0; i--) {
    let b = A[i][n];
    for (let j = i + 1; j < n; j++) b -= A[i][j] * v[j];
    v[i] = b / A[i][i];
  }
}

export function simulate(project, count = 1200) {
  const { index, size: n } = nets(project);
  const h = project.duration / count;
  const A = Array.from({ length: n }, () => new Float64Array(n + 1));
  const v = new Float64Array(n);
  const traces = Array.from({ length: n }, () => new Float64Array(count + 1));
  const branches = project.parts
    .filter((p) => p.type !== "ground")
    .map((p) => {
      const pins = terminals(p).map((t) => index.get(t.key));
      return {
        p,
        pins,
        a: gate(p) ? pins.at(-1) : pins[0],
        b: gate(p) ? 0 : pins[1],
        prevV: 0,
        prevI: 0,
        on: false,
        current: new Float64Array(count + 1),
      };
    });
  let unsettled = false;
  for (let sample = 0; sample <= count; sample++) {
    // Freeze digital inputs for this step (one sample of propagation delay).
    for (const branch of branches) {
      const { p, pins } = branch;
      if (gate(p)) {
        const x = v[pins[0]] >= 2.5,
          y = v[pins[1]] >= 2.5;
        branch.high =
          p.type === "and"
            ? x && y
            : p.type === "or"
              ? x || y
              : p.type === "xor"
                ? x !== y
                : !x;
      }
    }
    // Backward Euler companions and piecewise-linear diode iteration.
    for (let iter = 0; iter < 12; iter++) {
      for (let i = 1; i < n; i++) {
        A[i].fill(0);
        A[i][i] = 1e-10;
      }
      for (const el of branches) {
        const { a, b, p } = el;
        const val = p.value;
        let g,
          s = 0;
        switch (p.type) {
          case "resistor":
            g = 1 / val;
            break;
          case "switch":
            g = val ? 10 : 1e-10;
            break;
          case "capacitor":
            g = (val * 1e-6) / h;
            s = -g * el.prevV;
            break;
          case "inductor":
            g = h / (val * 1e-3);
            s = el.prevI;
            break;
          case "diode":
            g = el.on ? 1 : 1e-10;
            s = el.on ? -val : 0;
            break;
          case "dc":
            g = 10;
            s = -val * g;
            break;
          case "sine":
            g = 10;
            s = -val * g * Math.sin(sample * h * p.hz * 2 * Math.PI);
            break;
          case "pulse":
            g = 10;
            s = (sample * h * p.hz) % 1 < 0.5 ? -g * val : 0;
            break;
          default:
            g = 1 / 40;
            s = el.high ? -5 * g : 0;
        }
        el.g = g;
        el.s = s;
        if (a) {
          A[a][a] += g;
          A[a][b] -= g;
          A[a][n] -= s;
        }
        if (b) {
          A[b][b] += g;
          A[b][a] -= g;
          A[b][n] += s;
        }
      }
      solve(A, v, n);
      let changed = false;
      for (const e of branches)
        if (e.p.type === "diode") {
          const on = v[e.a] - v[e.b] > e.p.value;
          if (e.on !== on) {
            e.on = on;
            changed = true;
          }
        }
      if (!changed) break;
      if (iter === 11) unsettled = true;
    }
    for (const e of branches) {
      e.prevV = v[e.a] - v[e.b];
      e.prevI = e.prevV * e.g + e.s;
      e.current[sample] = e.prevI;
    }
    for (let i = 1; i < n; i++) traces[i][sample] = v[i];
  }
  return { index, traces, branches, h, count, unsettled };
}
