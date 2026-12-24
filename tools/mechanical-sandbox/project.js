import { railPart, obstacle } from "./tracks.js";
import { body, wheel, mobile } from "./mechanics.js";

export const limits = {
  dx: [-10000, 10000, 1],
  dy: [-10000, 10000, 1],
  bend: [-2500, 2500, 5],
  kick: [0, 5000, 50],
  launch: [0, 5000, 50],
  bounce: [0, 1, 0.05],
  teeth: [8, 200, 1],
  rpm: [-150, 150, 1],
  torque: [0, 500, 0.1],
  mass: [0.1, 100, 0.1],
  length: [1, 10000, 1],
  stiffness: [1, 1500, 1],
  gravity: [-30, 30, 0.1],
  drag: [0, 10, 0.025],
  x: [-50000, 50000, 1],
  y: [-50000, 50000, 1],
  angle: [-2 * Math.PI, 2 * Math.PI, 0.05],
  layer: [1, 12, 1],
  hand: [0, 1500, 5],
  lift: [0, 200, 1],
  size: [5, 150, 1],
  inertia: [0.001, 100, 0.005],
  load: [0, 500, 0.1],
  restitution: [0, 1, 0.05],
};
const references = ["driver", "sun", "annulus", "arm", "stage"];
function check(value) {
  if (!value) throw Error("Invalid project");
}
const id = (n) => Number.isInteger(n) && n > 0 && n < 1e9;
function valid(key, v) {
  return Number.isFinite(v) && v >= limits[key][0] && v <= limits[key][1];
}
export function validate({
  parts,
  gravity,
  drag,
  physics,
  collisions,
  restitution = 0.8,
}) {
  check(
    Array.isArray(parts) &&
      parts.length <= 200 &&
      valid("gravity", gravity) &&
      valid("drag", drag) &&
      valid("restitution", restitution),
  );
  const map = new Map();
  for (const raw of parts) {
    const { kind, x, y } = raw;
    check(id(raw.id) && !map.has(raw.id));
    const link = ["bar", "spring", "belt"].includes(kind);
    check(
      link ||
        ((obstacle(raw) ||
          wheel(raw) ||
          ["pin", "mass", "slider"].includes(kind)) &&
          valid("x", x) &&
          valid("y", y)),
    );
    const p = link ? { id: raw.id, kind } : body(kind, raw.id, x, y);
    const fields = link
      ? ["length", "stiffness"]
      : wheel(p)
        ? ["teeth", "rpm", "torque", "inertia", "load", "hand"]
        : mobile(p)
          ? ["mass", "size"]
          : [];
    if (kind === "mass" && raw.marble) {
      p.marble = true;
      fields.push("launch");
    }
    if (obstacle(p)) fields.push("size", "bounce");
    if (railPart(p)) fields.push("dx", "dy");
    if (kind === "track") fields.push("bend");
    if (kind === "bumper") fields.push("kick");
    if (kind === "cam") fields.push("lift");
    for (const k of fields) {
      const v = raw[k] ?? p[k];
      check(valid(k, v));
      p[k] = v;
    }
    p.layer = raw.layer ?? 1;
    check(valid("layer", p.layer) && Number.isInteger(p.layer));
    if (raw.locked) p.locked = true;
    if (typeof raw.label === "string") p.label = raw.label.slice(0, 36);
    if (typeof raw.color === "string" && /^#[0-9a-f]{6}$/i.test(raw.color))
      p.color = raw.color;
    if (wheel(p)) {
      check(Number.isInteger(p.teeth) && Number.isFinite(raw.angle));
      p.angle = raw.angle % (2 * Math.PI);
      p.motor = !!raw.motor;
      for (const k of ["shaft", "stage", "arm"])
        if (raw[k]) {
          check(id(raw[k]));
          p[k] = raw[k];
        }
      if (p.arm) {
        check(Number.isFinite(raw.phase) && valid("length", raw.reach));
        Object.assign(p, {
          phase: raw.phase,
          reach: raw.reach,
          planet: !!raw.planet,
        });
      }
      if (kind === "carrier") {
        check(["sun", "ring", "carrier"].includes(raw.hold));
        Object.assign(p, {
          sun: raw.sun,
          annulus: raw.annulus,
          hold: raw.hold,
        });
      }
    }
    if (kind === "slider") {
      p.vertical = !!raw.vertical;
      if (raw.driver) p.driver = raw.driver;
    }
    if (link)
      for (const key of ["a", "b"]) {
        const { id, angle, fraction } = raw[key];
        check(
          Number.isFinite(angle) &&
            Number.isFinite(fraction) &&
            fraction >= 0 &&
            fraction <= 1,
        );
        p[key] = { id, angle, fraction };
      }
    map.set(p.id, p);
  }
  const shafts = new Map();
  for (const p of map.values()) {
    if (p.shaft) {
      const other = shafts.get(p.shaft);
      if (other)
        check(
          Math.hypot(p.x - other.x, p.y - other.y) < 0.01 &&
            p.arm === other.arm,
        );
      shafts.set(p.shaft, p);
    }
    if (p.driver) {
      const drive = map.get(p.driver);
      check(
        drive &&
          ["cam", "gear"].includes(drive.kind) &&
          p.vertical === (drive.kind === "cam"),
      );
    }
    if (p.arm)
      check(map.has(p.arm) && wheel(map.get(p.arm)) && !map.get(p.arm).arm);
    if (p.stage) {
      const carrier = map.get(p.stage);
      check(
        carrier?.kind === "carrier" &&
          (p === carrier ||
            p.id === carrier.sun ||
            p.id === carrier.annulus ||
            p.planet),
      );
    }
    if (p.planet) check(p.arm === p.stage && p.kind === "gear");
    if (p.kind === "carrier")
      check(
        map.get(p.sun)?.kind === "gear" &&
          map.get(p.annulus)?.kind === "ring" &&
          map.get(p.sun).stage === p.id &&
          map.get(p.annulus).stage === p.id &&
          p.stage === p.id &&
          !p.arm,
      );
    if (!p.a) continue;
    check(p.a.id !== p.b.id);
    for (const ref of [p.a, p.b]) {
      const base = map.get(ref.id);
      check(base);
      if (p.kind === "belt") check(wheel(base) && !ref.fraction);
      // A tapped beam must itself have two body endpoints. This also excludes cycles.
      if (base.a)
        check(
          base.kind === "bar" &&
            !map.get(base.a.id)?.a &&
            !map.get(base.b.id)?.a,
        );
    }
  }
  return {
    parts: [...map.values()],
    gravity,
    drag,
    physics: !!physics,
    collisions: !!collisions,
    restitution,
  };
}

// Expand physical assemblies before moving or duplicating them. A link is
// copied only when both of its ends are included.
export function assembly(parts, ids) {
  const result = new Set(ids);
  let changed;
  do {
    changed = false;
    const stages = new Set(),
      shafts = new Set();
    for (const p of parts)
      if (result.has(p.id)) {
        if (p.stage) stages.add(p.stage);
        if (p.shaft) shafts.add(p.shaft);
      }
    for (const p of parts) {
      if (result.has(p.id)) continue;
      if (
        stages.has(p.stage) ||
        shafts.has(p.shaft) ||
        result.has(p.driver) ||
        result.has(p.arm) ||
        (p.a && result.has(p.a.id) && result.has(p.b.id))
      ) {
        result.add(p.id);
        changed = true;
      }
    }
  } while (changed);
  return parts.filter((p) => result.has(p.id));
}
export function duplicate(parts, ids, dx = 60, dy = 60) {
  const selected = assembly(parts, ids);
  const remap = new Map();
  let next = Math.max(0, ...parts.map((p) => Math.max(p.id, p.shaft || 0))) + 1;
  const copy = structuredClone(selected);
  for (const p of copy) remap.set(p.id, next++);
  const shafts = new Map();
  for (const p of copy) {
    p.id = remap.get(p.id);
    delete p.locked;
    if (p.a) {
      p.a.id = remap.get(p.a.id);
      p.b.id = remap.get(p.b.id);
      if (!p.a.id || !p.b.id) return [];
    } else {
      p.x += dx;
      p.y += dy;
    }
    if (p.shaft) {
      if (!shafts.has(p.shaft)) shafts.set(p.shaft, next++);
      p.shaft = shafts.get(p.shaft);
    }
    for (const key of references)
      if (p[key]) {
        if (!remap.has(p[key])) return [];
        p[key] = remap.get(p[key]);
      }
  }
  return copy;
}
export function without(parts, ids) {
  const gone = new Set(ids);
  const stages = new Set(
    parts.filter((p) => p.stage && gone.has(p.id)).map((p) => p.stage),
  );
  let last;
  do {
    last = gone.size;
    for (const p of parts)
      if (
        stages.has(p.stage) ||
        gone.has(p.driver) ||
        gone.has(p.arm) ||
        (p.a && (gone.has(p.a.id) || gone.has(p.b.id)))
      )
        gone.add(p.id);
  } while (last !== gone.size);
  return parts.filter((p) => !gone.has(p.id));
}

export async function shareHash(model) {
  const bytes = new TextEncoder().encode(JSON.stringify(model));
  const zipped = await new Response(
    new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")),
  ).arrayBuffer();
  return (
    "#machine=" +
    btoa(String.fromCharCode(...new Uint8Array(zipped)))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
  );
}
export async function fromHash(hash) {
  check(hash.startsWith("#machine=") && hash.length < 100000);
  const bytes = Uint8Array.from(
    atob(hash.slice(9).replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 1e6) {
      await reader.cancel();
      throw Error("Project too large");
    }
    chunks.push(value);
  }
  return validate(JSON.parse(await new Blob(chunks).text()));
}
