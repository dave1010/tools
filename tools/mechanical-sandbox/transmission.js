// A drive edge expresses output angular velocity / input angular velocity.
// Distances are mm. Inertia, torque and load are in SI units.
export const wheel = (p) =>
  ["gear", "pulley", "ring", "cam", "carrier"].includes(p.kind);
export const radius = (p) => p.teeth * 2.5;
export const layer = (p) => p.layer ?? 1;
export const geared = (p) => p.kind === "gear" || p.kind === "ring";
export const sameShaft = (a, b) =>
  a === b || Boolean(a.shaft && a.shaft === b.shaft);
export const spacing = (a, b) =>
  a.kind === "ring" || b.kind === "ring"
    ? Math.abs(radius(a) - radius(b))
    : radius(a) + radius(b);
export const separation = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function meshing(parts) {
  const gears = parts.filter((p) => geared(p) && !p.arm);
  const pairs = [];
  for (const [i, a] of gears.entries())
    for (const b of gears.slice(i + 1)) {
      if (layer(a) !== layer(b) || sameShaft(a, b)) continue;
      const ring = a.kind === "ring" ? a : b.kind === "ring" ? b : null;
      if (
        ring &&
        (a.kind === b.kind || ring.teeth <= (ring === a ? b : a).teeth)
      )
        continue;
      if (Math.abs(separation(a, b) - spacing(a, b)) < 0.01) pairs.push([a, b]);
    }
  return pairs;
}

export function transmission(model, byId, belts) {
  const wheels = model.parts.filter(wheel);
  const gears = meshing(wheels);
  const graph = new Map(wheels.map((p) => [p, []]));
  const warnings = new Set(),
    fixed = new Set(),
    drives = new Map(),
    trains = [];
  function join(a, b, ratio, mesh = false) {
    graph.get(a).push({ other: b, ratio, mesh });
    graph.get(b).push({ other: a, ratio: 1 / ratio, mesh });
  }
  for (const [a, b] of gears)
    join(a, b, ((a.kind === b.kind ? -1 : 1) * a.teeth) / b.teeth, true);
  for (const { a, b } of belts) join(a, b, a.teeth / b.teeth);
  const shafts = new Map();
  for (const [i, a] of wheels.entries()) {
    if (a.shaft) {
      if (shafts.has(a.shaft)) join(shafts.get(a.shaft), a, 1);
      else shafts.set(a.shaft, a);
    }
    for (const b of wheels.slice(i + 1)) {
      if (layer(a) !== layer(b) || a.kind === "carrier" || b.kind === "carrier")
        continue;
      const d = separation(a, b);
      const ring = a.kind === "ring" ? a : b.kind === "ring" ? b : null;
      if (ring && d + radius(ring === a ? b : a) <= radius(ring) + 0.01)
        continue;
      if (d < radius(a) + radius(b) - 0.01)
        warnings.add(
          "Wheels " +
            a.id +
            " and " +
            b.id +
            " overlap. Change a layer or spacing.",
        );
    }
  }
  // Willis equation: S(w_s-w_c) + R(w_r-w_c) = 0. One member is held.
  for (const c of wheels.filter((p) => p.kind === "carrier")) {
    const s = byId.get(c.sun),
      r = byId.get(c.annulus);
    const hold = c.hold || "ring";
    const input = hold === "sun" ? r : s;
    const sun = hold === "sun" ? 0 : 1;
    const ring = hold === "ring" ? 0 : hold === "sun" ? 1 : -s.teeth / r.teeth;
    const arm = (s.teeth * sun + r.teeth * ring) / (s.teeth + r.teeth);
    const held = hold === "ring" ? r : hold === "sun" ? s : c;
    fixed.add(held);
    if (held === c) join(s, r, ring);
    else join(input, c, arm);
    for (const p of wheels.filter((p) => p.arm === c.id && p.planet)) {
      if (s.teeth + 2 * p.teeth !== r.teeth)
        warnings.add("Planet size does not fit the ring.");
      join(input, p, arm - ((sun - arm) * s.teeth) / p.teeth);
    }
  }
  const tau = 2 * Math.PI;
  const followers = model.parts.filter((p) => p.driver);
  for (const root of [...wheels.filter((p) => p.motor), ...wheels]) {
    if (drives.has(root)) continue;
    const group = [root];
    let conflict = false;
    drives.set(root, { root, ratio: 1 });
    for (const p of group) {
      if (fixed.has(p) && root.motor) conflict = true;
      for (const { other, ratio: factor, mesh } of graph.get(p)) {
        const ratio = drives.get(p).ratio * factor;
        if (drives.has(other)) {
          if (Math.abs(drives.get(other).ratio - ratio) > 1e-6) conflict = true;
          continue;
        }
        if (other.motor) conflict = true;
        if (mesh) {
          const phi =
            Math.atan2(other.y - p.y, other.x - p.x) +
            (p.kind === "gear" && other.kind === "ring" ? Math.PI : 0);
          const pitch = tau / other.teeth;
          const target =
            phi +
            (factor < 0 ? Math.PI : 0) +
            factor * (p.angle - phi) -
            pitch / 2;
          other.angle +=
            target -
            other.angle -
            Math.round((target - other.angle) / pitch) * pitch;
        }
        drives.set(other, { root, ratio, from: p });
        group.push(other);
      }
    }
    if (conflict)
      warnings.add("Drive locked. Check the held member, motors and ratios.");
    const powered = root.motor && !conflict;
    let inertia = 0,
      load = 0;
    for (const p of group) {
      const d = drives.get(p);
      d.powered = powered;
      d.rpm = powered && !model.physics ? root.rpm * d.ratio : 0;
      d.torque = powered ? root.torque / Math.abs(d.ratio) : 0;
      inertia += (p.inertia ?? 0.02) * d.ratio ** 2;
      load += (p.load || 0) * Math.abs(d.ratio);
    }
    // A guided mass reflects through its linear travel per shaft radian.
    const sliders = followers.filter(
      (p) => drives.get(byId.get(p.driver))?.root === root,
    );
    const blocked = group.some((p) => fixed.has(p));
    if (!blocked && !conflict && (powered || model.physics)) {
      const train = {
        root,
        group,
        inertia,
        load,
        omega: 0,
        sliders,
        external: 0,
      };
      trains.push(train);
      for (const p of group) drives.get(p).train = train;
    }
  }
  const riders = wheels.filter((p) => p.arm);
  function travel(p) {
    const drive = byId.get(p.driver);
    return (
      (drive.kind === "cam"
        ? drive.lift * Math.cos(drive.angle)
        : -radius(drive)) / 1000
    );
  }
  // Project forces at a wheel pin or a driven carriage back to the input.
  function react(p, at, fx, fy) {
    if (!model.physics) return;
    const d = drives.get(p.driver ? byId.get(p.driver) : p);
    if (!d?.train) return;
    const torque = p.driver
      ? travel(p) * (p.vertical ? fy : fx)
      : ((at.x - p.x) * fy - (at.y - p.y) * fx) / 1000;
    d.train.external += torque * d.ratio;
  }
  function advance(dt) {
    if (model.physics && dt)
      for (const train of trains) {
        const { root, group, load, sliders } = train;
        let inertia = train.inertia;
        for (const p of sliders) {
          const k = travel(p) * drives.get(byId.get(p.driver)).ratio;
          inertia += p.mass * k * k;
          if (p.vertical) train.external += model.gravity * p.mass * k;
        }
        const target = (root.rpm * tau) / 60;
        const maxChange = root.motor ? (root.torque * dt) / inertia : 0;
        // A torque-limited governor compensates for external torque up to its limit.
        const free =
          train.omega * Math.exp(-model.drag * dt) +
          (train.external * dt) / inertia;
        const direction = Math.sign(free) || Math.sign(target);
        const needed = target - free + (direction * load * dt) / inertia;
        const delta = Math.max(-maxChange, Math.min(maxChange, needed));
        const w = free + delta;
        train.omega =
          Math.sign(w) * Math.max(0, Math.abs(w) - (load * dt) / inertia);
        train.external = 0;
        for (const p of group) {
          const d = drives.get(p);
          d.rpm = (train.omega * d.ratio * 60) / tau;
          d.stalled = root.motor && !!target && Math.abs(train.omega) < 1e-8;
          d.applied = (delta * inertia) / dt / d.ratio;
        }
      }
    for (const p of wheels) {
      if (!Number.isFinite(drives.get(p).rpm)) return false;
      p.angle = (p.angle + (drives.get(p).rpm * tau * dt) / 60) % tau;
    }
    for (const p of riders) {
      const c = byId.get(p.arm);
      p.x = c.x + p.reach * Math.cos(c.angle + p.phase);
      p.y = c.y + p.reach * Math.sin(c.angle + p.phase);
    }
    for (const p of followers) {
      const driver = byId.get(p.driver);
      if (driver.kind === "cam") {
        p.x = driver.x;
        p.y =
          driver.y - radius(driver) - 30 + driver.lift * Math.sin(driver.angle);
      } else {
        p.y = driver.y + radius(driver) + 28;
        const limit = 60 * Math.PI;
        const next =
          p.x - (radius(driver) * drives.get(driver).rpm * tau * dt) / 60;
        p.x = Math.max(driver.x - limit, Math.min(driver.x + limit, next));
        p.atEnd = next !== p.x;
      }
    }
    return true;
  }
  advance(0);
  return { advance, react, drives, gears, warnings };
}
