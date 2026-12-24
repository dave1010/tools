// Track geometry is relative to its first endpoint, so moving or copying
// a section preserves its slope and curvature. Bend is the midpoint offset.
export const railPart = (p) => p.kind === "track" || p.kind === "flipper";
export const obstacle = (p) => railPart(p) || p.kind === "bumper";
export function bendHandle(p) {
  const k = p.bend / (Math.hypot(p.dx, p.dy) || 1);
  return { x: p.x + p.dx / 2 - p.dy * k, y: p.y + p.dy / 2 + p.dx * k };
}
export function trackPath(p, angle = 0) {
  if (p.kind === "bumper") return [p];
  const dx = p.dx * Math.cos(angle) - p.dy * Math.sin(angle);
  const dy = p.dx * Math.sin(angle) + p.dy * Math.cos(angle);
  const len = Math.hypot(dx, dy) || 1;
  const n = p.bend
    ? Math.min(96, Math.max(12, Math.ceil(Math.sqrt(Math.abs(p.bend) * 4))))
    : 1;
  const points = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      h = (4 * (p.bend || 0) * t * (1 - t)) / len;
    points.push({ x: p.x + dx * t - dy * h, y: p.y + dy * t + dx * h });
  }
  return points;
}

// Find the nearest point on the entire rail. A seam between curve segments
// must not act like a row of tiny independent bumpers.
export function nearest(points, q) {
  let best = Infinity,
    x,
    y;
  for (let i = 0; i < Math.max(1, points.length - 1); i++) {
    const a = points[i],
      b = points[i + 1] || a;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const t = Math.max(
      0,
      Math.min(
        1,
        ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1),
      ),
    );
    const u = a.x + dx * t,
      v = a.y + dy * t,
      d = (u - q.x) ** 2 + (v - q.y) ** 2;
    if (d < best) {
      x = u;
      y = v;
      best = d;
    }
  }
  return { x, y, d: Math.sqrt(best) };
}

export function playfield(model) {
  const solids = model.parts.filter(obstacle);
  if (!solids.length && !model.parts.some((p) => p.marble && p.launch))
    return null;
  const surfaces = solids.map((p) => {
    const points = trackPath(p);
    const xs = points.map((pt) => pt.x),
      ys = points.map((pt) => pt.y);
    return {
      p,
      points,
      angle: 0,
      omega: 0,
      flash: 0,
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
  });
  const byId = new Map(surfaces.map((s) => [s.p.id, s]));
  const paddles = surfaces.filter((s) => s.p.kind === "flipper");
  const ball = model.parts.find((p) => p.marble && p.launch > 0);
  const spawn = ball && { x: ball.x, y: ball.y };
  const drain =
    Math.max(
      ball?.y ?? 0,
      ...surfaces
        .filter((s) => s.p.layer === ball?.layer)
        .map((s) => s.bottom + s.p.size),
    ) + 80;
  const round = !!ball && paddles.some((s) => s.p.layer === ball.layer);
  const controls = { left: false, right: false };
  const state = {
    byId,
    controls,
    flippers: !!paddles.length,
    ball,
    spawn,
    round,
    finished: false,
    ready: !!ball,
    score: 0,
    shots: 0,
    launch,
    advance,
    move,
  };
  function launch() {
    if (!state.ready) return;
    if (state.finished) {
      state.finished = false;
      state.score = state.shots = 0;
      for (const s of surfaces) s.flash = 0;
    }
    state.ready = false;
    state.shots++;
    Object.assign(ball, spawn, { vx: 0, vy: -ball.launch });
  }
  function advance(dt) {
    for (const s of surfaces) s.flash = Math.max(0, s.flash - dt);
    for (const s of paddles) {
      const sign = s.p.dx >= 0 ? 1 : -1;
      const pressed = sign === 1 ? controls.left : controls.right;
      const target = pressed ? -sign * Math.PI * 0.31 : 0;
      const rate = pressed ? 14 : 8;
      const delta = Math.max(-rate * dt, Math.min(rate * dt, target - s.angle));
      s.omega = delta / dt;
      s.angle += delta;
      s.points = trackPath(s.p, s.angle);
    }
  }
  function collide(q, s) {
    const { p, points, omega } = s;
    if ((q.layer ?? 1) !== (p.layer ?? 1)) return;
    const limit = q.size + p.size;
    if (
      p.kind !== "flipper" &&
      (q.x < s.left - limit ||
        q.x > s.right + limit ||
        q.y < s.top - limit ||
        q.y > s.bottom + limit)
    )
      return;
    const { x, y, d } = nearest(points, q);
    if (d >= limit) return;
    const nx = d ? (q.x - x) / d : 0,
      ny = d ? (q.y - y) / d : -1;
    q.x += nx * (limit - d);
    q.y += ny * (limit - d);
    // Resolve the incoming velocity relative to the moving paddle at contact.
    const incoming =
      (q.vx + omega * (y - p.y)) * nx + (q.vy - omega * (x - p.x)) * ny;
    if (incoming >= 0) return;
    let bounce = incoming < -55 ? -p.bounce * incoming : 0;
    if (p.kind === "bumper" && !s.flash && incoming < -55) {
      bounce = Math.max(bounce, p.kick);
      s.flash = 0.12;
      if (!ball || q === ball) state.score += 100;
    }
    q.vx += (bounce - incoming) * nx;
    q.vy += (bounce - incoming) * ny;
  }
  function move(q, dt) {
    if (q === ball && state.ready) {
      q.vx = q.vy = 0;
      return;
    }
    // Keep travel below a radius for fast balls on thin guides.
    const count = Math.min(
      96,
      Math.max(1, Math.ceil((Math.hypot(q.vx, q.vy) * dt) / q.size)),
    );
    for (let i = 0; i < count; i++) {
      q.x += (q.vx * dt) / count;
      q.y += (q.vy * dt) / count;
      for (const s of surfaces) collide(q, s);
    }
    if (q === ball && q.y > drain) {
      state.ready = true;
      state.finished = round && state.shots === 3;
      Object.assign(q, spawn, { vx: 0, vy: 0 });
    }
    // Keep the contact impulse through the solver's velocity reconstruction.
    q.px = q.x - q.vx * dt;
    q.py = q.y - q.vy * dt;
  }
  return state;
}
