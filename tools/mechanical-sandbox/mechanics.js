import { playfield } from "./tracks.js";
import { runs } from "./runs.js";
import { machines } from "./machines.js";
import {
  wheel,
  radius,
  meshing,
  spacing,
  sameShaft,
  transmission,
} from "./transmission.js";
export { wheel, radius, meshing };
import { builders } from "./workshops.js";

// Coordinates are millimetres, time seconds, angular speed radians/second clockwise.
export const tau = 2 * Math.PI,
  dt = 1 / 240;
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const bearing = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
export const radial = (p, angle, r) => ({
  x: p.x + Math.cos(angle) * r,
  y: p.y + Math.sin(angle) * r,
});
export const mobile = (p) => p.kind === "mass" || p.kind === "slider";
export function endpoint(p, anchor) {
  return wheel(p)
    ? radial(p, p.angle + anchor.angle, radius(p) * anchor.fraction)
    : p;
}
export function body(kind, id, x, y) {
  const point = { id, kind, x, y, layer: 1 };
  if (kind === "track")
    Object.assign(point, { dx: 160, dy: 0, bend: 0, size: 7, bounce: 0.16 });
  if (kind === "bumper")
    Object.assign(point, { size: 32, bounce: 0.8, kick: 950 });
  if (kind === "flipper")
    Object.assign(point, { dx: 90, dy: 30, size: 12, bounce: 0.55 });
  if (kind === "cam") point.lift = 20;
  if (wheel(point))
    Object.assign(point, {
      teeth: kind === "gear" ? 24 : kind === "ring" ? 72 : 32,
      inertia: 0.02,
      load: 0,
      hand: 0,
      angle: 0,
      motor: false,
      rpm: 30,
      torque: 2,
    });
  if (mobile(point))
    Object.assign(point, { size: 13, mass: 1, vx: 0, vy: 0, vertical: false });
  return point;
}
export function connect(kind, id, a, b) {
  const ref = ({ id, angle = 0, fraction = 0 }) => ({ id, angle, fraction });
  return {
    kind,
    id,
    a: ref(a),
    b: ref(b),
    length: Math.max(1, distance(a, b)),
    stiffness: 50,
  };
}

// Keep existing gear trains engaged when a tooth count is changed.
export function resizeWheel(parts, p, teeth) {
  const pairs = meshing(parts);
  const coaxial = (a, b) =>
    sameShaft(a, b) || !!(a.stage && a.stage === b.stage && !a.arm && !b.arm);
  const wheels = parts.filter(wheel);
  for (const [i, a] of wheels.entries())
    for (const b of wheels.slice(i + 1)) if (coaxial(a, b)) pairs.push([a, b]);
  const angles = pairs.map(([a, b]) => bearing(a, b));
  p.teeth = teeth;
  const visited = new Set([p]),
    queue = [p];
  for (const here of queue) {
    pairs.forEach(([a, b], i) => {
      if (here !== a && here !== b) return;
      const other = here === a ? b : a;
      if (visited.has(other)) return;
      Object.assign(
        other,
        radial(
          here,
          angles[i] + (here === a ? 0 : Math.PI),
          coaxial(here, other) ? 0 : spacing(here, other),
        ),
      );
      visited.add(other);
      queue.push(other);
    });
  }
}

export function assemble(model) {
  const parts = model.parts;
  const byId = new Map(parts.map((p) => [p.id, p]));
  const moving = parts.filter(mobile);
  const anchor = (a) => {
    const p = byId.get(a.id);
    if (p.kind !== "bar") return endpoint(p, a);
    const u = anchor(p.a),
      v = anchor(p.b);
    return {
      x: u.x + (v.x - u.x) * a.fraction,
      y: u.y + (v.y - u.y) * a.fraction,
    };
  };
  const edges = parts
    .filter((p) => p.a)
    .map((link) => ({
      link,
      a: byId.get(link.a.id),
      b: byId.get(link.b.id),
    }));
  const rods = edges.filter((e) => e.link.kind === "bar");
  const springs = edges.filter((e) => e.link.kind === "spring");
  const belts = edges.filter((e) => e.link.kind === "belt");
  const { advance, react, drives, gears, warnings } = transmission(
    model,
    byId,
    belts,
  );
  // A load at a beam attachment is shared by both ends. Flatten each
  // constraint once, combining any repeated degrees of freedom.
  function weights(link) {
    const terms = new Map();
    function distribute(ref, k) {
      const p = byId.get(ref.id);
      if (p.kind === "bar") {
        distribute(p.a, k * (1 - ref.fraction));
        distribute(p.b, k * ref.fraction);
      } else if (mobile(p) && !p.driver) terms.set(p, (terms.get(p) || 0) + k);
    }
    distribute(link.a, 1);
    distribute(link.b, -1);
    return [...terms].map(([p, k]) => ({
      p,
      k,
      ix: p.kind === "slider" && p.vertical ? 0 : k / p.mass,
      iy: p.kind === "slider" && !p.vertical ? 0 : k / p.mass,
    }));
  }
  for (const edge of [...rods, ...springs]) edge.terms = weights(edge.link);
  const field = playfield(model);
  const contacts = collisionPairs(model);
  function step() {
    for (const p of moving) {
      p.px = p.x;
      p.py = p.y;
      if (p.driver) continue;
      if (p.kind === "mass" || p.vertical) p.vy += model.gravity * 1000 * dt;
      else p.vy = 0;
      if (p.kind === "slider" && p.vertical) p.vx = 0;
    }
    for (const { link, terms, a, b } of springs) {
      const u = anchor(link.a),
        v = anchor(link.b),
        len = distance(u, v) || 1;
      const impulse = link.stiffness * (len - link.length) * dt;
      const x = (v.x - u.x) / len,
        y = (v.y - u.y) / len;
      const force = impulse / dt / 1000;
      react(a, u, force * x, force * y);
      react(b, v, -force * x, -force * y);
      for (const { p, ix, iy } of terms) {
        p.vx += impulse * x * ix;
        p.vy += impulse * y * iy;
      }
    }
    if (!advance(dt)) return false;
    field?.advance(dt);
    for (const p of moving) {
      if (p.driver) continue;
      if (field && p.kind === "mass") {
        field.move(p, dt);
        continue;
      }
      if (p.kind === "mass" || !p.vertical) p.x += p.vx * dt;
      if (p.kind === "mass" || p.vertical) p.y += p.vy * dt;
    }
    // Project rod lengths with inverse-mass weighting, then reconstruct velocities.
    for (let i = 0; i < 14; i++) {
      if (i === 7) resolveContacts(contacts, model.restitution ?? 0.8);
      for (const { link, terms, a, b } of rods) {
        const u = anchor(link.a),
          v = anchor(link.b),
          len = distance(u, v) || 1;
        const x = (v.x - u.x) / len,
          y = (v.y - u.y) / len;
        let inv = 0;
        for (const { k, ix, iy } of terms) inv += k * (x * x * ix + y * y * iy);
        if (inv < 1e-5) continue;
        const correction = (len - link.length) / inv;
        // Feed the constraint impulse back on the next fixed step.
        if (model.physics) {
          const force = correction / (dt * dt * 1000);
          react(a, u, force * x, force * y);
          react(b, v, -force * x, -force * y);
        }
        for (const { p, ix, iy } of terms) {
          p.x += correction * x * ix;
          p.y += correction * y * iy;
        }
      }
    }
    const decay = Math.exp(-dt * model.drag);
    for (const p of moving) {
      const factor = p.driver ? 1 : decay;
      p.vx = ((p.x - p.px) / dt) * factor;
      p.vy = ((p.y - p.py) / dt) * factor;
      if (!(Math.abs(p.x) < 100000 && Math.abs(p.y) < 100000)) return false;
    }
    return true;
  }
  return { field, byId, drives, anchor, warnings, step, gears, rods };
}

export function example(name) {
  const parts = [];
  let gravity = 0,
    drag = 0.4,
    selected = 1;
  function add(k, x, y, teeth, rpm) {
    const p = body(k, parts.length + 1, x, y);
    if (teeth) p.teeth = teeth;
    if (rpm) {
      p.motor = true;
      p.rpm = rpm;
    }
    parts.push(p);
    return p;
  }
  function link(kind, a, b) {
    const l = connect(kind, parts.length + 1, a, b);
    parts.push(l);
    return l;
  }
  function tip(p, angle, fraction) {
    return {
      id: p.id,
      angle: angle - p.angle,
      fraction,
      ...radial(p, angle, fraction * radius(p)),
    };
  }
  const build = builders.get(name) || machines[name]?.[2] || runs[name]?.[2];
  if (build) {
    const { selected, ...options } = build({ add, link, tip });
    return {
      model: { parts, gravity, drag, ...options },
      selected,
      example: name,
    };
  } else if (name === "press") {
    const drive = add("gear", -290, -5, 20, 45);
    const idler = add("gear", -200, -5 + 120, 40);
    const out = add("gear", -80, -5, 48);
    // Diagonal spacing sets both pitch circles exactly tangent to the idler.
    idler.x = -290 + (150 ** 2 - 220 ** 2 + 210 ** 2) / 420;
    idler.y = drive.y + Math.sqrt(150 ** 2 - (idler.x - drive.x) ** 2);
    const slider = add("slider", 242, -5);
    link("bar", tip(out, -0.85, 0.68), slider);
    selected = out.id;
  } else if (name === "belt") {
    const motor = add("pulley", -222, 50, 26, 60);
    const large = add("pulley", 92, -35, 56);
    const small = add("pulley", 292, 80, 20);
    link("belt", motor, large);
    link("belt", large, small);
    selected = large.id;
  } else if (name === "rocker") {
    const rotor = add("gear", -175, 60, 36, 24);
    const pivot = add("pin", 140, 60);
    const node = add("mass", 160, -125);
    link("bar", tip(rotor, -2, 0.72), node);
    link("bar", pivot, node);
    selected = node.id;
  } else if (name === "spring") {
    gravity = 9.81;
    const pin = add("pin", 0, -165);
    const slide = add("slider", 0, 120);
    slide.vertical = true;
    const spring = link("spring", pin, slide);
    spring.length = 135;
    spring.stiffness = 130;
    selected = slide.id;
  } else if (name === "pendulum") {
    gravity = 9.81;
    drag = 0.025;
    const a = add("pin", 0, -96);
    const b = add("mass", 125, -108);
    const c = add("mass", 237, -153);
    link("bar", a, b);
    link("bar", b, c);
    selected = c.id;
  } else if (name === "radial" || name === "boxer") {
    const hub = add("pulley", 0, 0, 36, 40);
    for (let i = 0; i < 4; i += name === "boxer" ? 2 : 1) {
      const angle = (i * tau) / 4;
      const pin = tip(hub, tau / 8 + (name === "boxer" ? angle : 0), 0.76);
      // Intersect the piston axis with a 245 mm rod centred on the crank pin.
      const along = pin.x * Math.cos(angle) + pin.y * Math.sin(angle);
      const reach =
        along + Math.sqrt(245 ** 2 - pin.x ** 2 - pin.y ** 2 + along ** 2);
      const piston = add(
        "slider",
        reach * Math.cos(angle),
        reach * Math.sin(angle),
      );
      piston.vertical = !!(i % 2);
      link("bar", pin, piston);
      selected = piston.id;
    }
  } else if (["inline", "wave", "resonance"].includes(name)) {
    const count = { inline: 4, wave: 9, resonance: 5 }[name];
    let previous;
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 140;
      const crank = add(
        "pulley",
        x,
        120,
        22,
        previous ? 0 : name === "resonance" ? 75 : 36,
      );
      if (previous) link("belt", previous, crank);
      previous = crank;
      const phase =
        name === "wave"
          ? (i * tau) / 8
          : name === "inline" && (i === 1 || i === 2)
            ? tau / 2
            : 0;
      const end = tip(crank, phase, name === "resonance" ? 0.24 : 0.85);
      const piston = add(
        "slider",
        x,
        end.y - Math.sqrt(260 ** 2 - (end.x - x) ** 2),
      );
      piston.vertical = true;
      if (name === "resonance") {
        drag = 1.3;
        link("spring", end, piston).stiffness = [28, 43, 62, 85, 110][i];
      } else link("bar", end, piston);
      if (i === Math.floor(count / 2)) selected = piston.id;
    }
  } else if (name === "trammel") {
    // The diameter endpoints move on perpendicular axes through the wheel centre.
    const hub = add("pulley", 0, 0, 56, 18);
    const pin = tip(hub, tau / 8, 0.85);
    const a = add("slider", 2 * pin.x, 0),
      b = add("slider", 0, 2 * pin.y);
    b.vertical = true;
    const pen = add("mass", a.x * 0.72, b.y * 0.28);
    link("bar", pin, a);
    link("bar", pin, b);
    link("bar", a, pen);
    link("bar", b, pen);
    selected = pen.id;
  } else if (name === "flower") {
    add("gear", 0, 0, 40, 18);
    for (let i = 0; i < 6; i++)
      add(
        "gear",
        150 * Math.cos((i * tau) / 6),
        150 * Math.sin((i * tau) / 6),
        20,
      );
  } else if (name === "clock" || name === "ladder" || name === "hybrid") {
    const sizes = {
      clock: [16, 32, 20, 40, 24, 80],
      ladder: [60, 42, 28, 18, 12],
      hybrid: [24, 44, 20, 48],
    }[name];
    let previous;
    for (const [i, size] of sizes.entries()) {
      const belt = name === "ladder" || (name === "hybrid" && i === 2);
      const x = previous
        ? previous.x + radius(previous) + size * 2.5 + (belt ? 130 : 0)
        : 0;
      const next = add(
        name === "ladder" ? "pulley" : "gear",
        x,
        0,
        size,
        previous ? 0 : 24,
      );
      if (previous && belt) link("belt", previous, next);
      previous = next;
      selected = next.id;
    }
  } else if (["butterfly", "knot", "beat"].includes(name)) {
    const pen = add("mass", 0, 155);
    const speeds = { butterfly: [30, -60], knot: [60, 40], beat: [42, 45] }[
      name
    ];
    for (const [i, rpm] of speeds.entries()) {
      const rotor = add("pulley", i ? 175 : -175, -90, 32, rpm);
      link("bar", tip(rotor, -tau / 4, 0.88), pen);
    }
  } else if (name === "triple" || name === "circus") {
    gravity = 9.81;
    drag = 0.025;
    let last =
      name === "circus"
        ? tip(add("pulley", 0, 0, 44, 68), 0, 0.86)
        : add("pin", 0, 0);
    for (let i = 0; i < (name === "triple" ? 3 : 1); i++) {
      const next = add(
        "mass",
        last.x + (name === "triple" ? 112 : 180),
        last.y + (i === 1 ? 40 : -74),
      );
      link("bar", last, next);
      last = next;
      selected = last.id;
    }
  } else if (name === "coupled" || name === "choir") {
    gravity = 9.81;
    drag = 0.01;
    let previous;
    const pair = name === "coupled";
    for (let i = 0; i < (pair ? 2 : 11); i++) {
      const x = i * (pair ? 340 : 88);
      const length = pair ? 285 : 420 * (22 / (22 + i)) ** 2;
      const angle = pair ? (i ? 0 : 0.6) : 0.24;
      const bob = add(
        "mass",
        x + length * Math.sin(angle),
        length * Math.cos(angle),
      );
      link("bar", add("pin", x, 0), bob);
      if (pair && previous)
        Object.assign(link("spring", previous, bob), {
          length: 340,
          stiffness: 6,
        });
      previous = bob;
      selected = bob.id;
    }
  } else if (name === "bridge" || name === "pulse") {
    const bridge = name === "bridge";
    gravity = bridge ? 3 : 0;
    drag = bridge ? 0.65 : 0.08;
    let last = add("pin", 0, 0);
    for (let i = 1; i <= 10; i++) {
      const p = add(
        i === 10 ? "pin" : bridge ? "mass" : "slider",
        100 * i + (!bridge && i === 1 ? 45 : 0),
        0,
      );
      if (i === 5) {
        selected = p.id;
        if (bridge) p.mass = 3;
      }
      Object.assign(link("spring", last, p), {
        length: 100,
        stiffness: bridge ? 600 : 100,
      });
      last = p;
    }
  } else if (name === "orbit") {
    drag = 0.09;
    const p = add("mass", -114, -80);
    for (const [x, y, k] of [
      [0, -260, 22],
      [-260, 140, 32],
      [260, 140, 50],
    ])
      Object.assign(link("spring", add("pin", x, y), p), {
        length: 170,
        stiffness: k,
      });
  }
  return { model: { parts, drag, gravity }, selected, example: name };
}

// Circular joint contacts. Reconstruct the previous position after resolving
// the normal impulse so de-penetration itself cannot inject kinetic energy.
function collisionPairs(model) {
  if (!model.physics || !model.collisions) return [];
  const pairs = [];
  const bodies = model.parts.filter((p) =>
    ["mass", "pin", "gear", "pulley"].includes(p.kind),
  );
  for (const [i, a] of bodies.entries())
    for (const b of bodies.slice(i + 1)) {
      if (
        (a.layer ?? 1) !== (b.layer ?? 1) ||
        !(a.kind === "mass" || b.kind === "mass")
      )
        continue;
      const size = (p) => (wheel(p) ? radius(p) : (p.size ?? 13));
      pairs.push({ a, b, min: size(a) + size(b) });
    }
  return pairs;
}
function resolveContacts(pairs, e) {
  for (const { a, b, min } of pairs) {
    const d = distance(a, b);
    if (d >= min) continue;
    const x = d ? (b.x - a.x) / d : 1,
      y = d ? (b.y - a.y) / d : 0;
    const wa = a.kind === "mass" ? 1 / a.mass : 0,
      wb = b.kind === "mass" ? 1 / b.mass : 0;
    const speed = (p) =>
      p.kind === "mass" ? (p.x - p.px) * x + (p.y - p.py) * y : 0;
    const impulse = -(1 + e) * Math.min(0, speed(b) - speed(a));
    for (const [p, w] of [
      [a, -wa],
      [b, wb],
    ])
      if (w) {
        const shift = w / (wa + wb);
        p.x += x * shift * (min - d);
        p.y += y * shift * (min - d);
        p.px += x * shift * (min - d - impulse);
        p.py += y * shift * (min - d - impulse);
      }
  }
}
