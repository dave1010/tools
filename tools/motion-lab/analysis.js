export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const demoPoint = (t) => {
  const x = 100 + 540 * t,
    y = 618 - 490.5 * t * (2 - t),
    angle = 0.3 + 4.4 * t;
  return {
    x,
    y,
    b: { x: x + 33 * Math.cos(angle), y: y - 33 * Math.sin(angle) },
  };
};

export function analyze({ points, fps, ruler, metres }, height) {
  const scale = ruler ? metres / distance(...ruler) : 1;
  const rows = Object.entries(points).map(([key, p]) => ({
    n: +key,
    time: key / fps,
    x: p.x * scale,
    y: (height - p.y) * scale,
    theta: p.b ? (Math.atan2(p.y - p.b.y, p.b.x - p.x) * 180) / Math.PI : null,
  }));
  for (let i = 0; i < rows.length; i++) {
    const a = rows[i - 1],
      b = rows[i],
      c = rows[i + 1];
    // Use the quadratic through three adjacent (possibly uneven) samples.
    for (const axis of ["x", "y", "theta"]) {
      if (b[axis] == null) continue;
      const delta = (start, end) => {
        let diff = end[axis] - start[axis];
        if (axis === "theta") diff = ((diff + 540) % 360) - 180;
        return diff / (end.time - start.time);
      };
      const u = a?.[axis] != null ? delta(a, b) : null;
      const v = c?.[axis] != null ? delta(b, c) : null;
      const acceleration =
        u != null && v != null ? (2 * (v - u)) / (c.time - a.time) : null;
      b[axis === "theta" ? "omega" : "v" + axis] =
        acceleration == null
          ? (u ?? v)
          : u + (acceleration * (b.time - a.time)) / 2;
      if (axis !== "theta") b["a" + axis] = acceleration;
    }
    b.speed = b.vx != null ? Math.hypot(b.vx, b.vy) : null;
  }
  return rows;
}

// Least squares fit y = A t² + B t + C. Remove constant and linear
// components from t² first. Normalizing time keeps long clips stable.
export function fit(rows) {
  if (rows.length < 3) return;
  const elapsed = rows.at(-1).time - rows[0].time;
  let mean = 0;
  for (const row of rows) mean += (row.time - rows[0].time) / elapsed;
  mean /= rows.length;
  let m2 = 0,
    m3 = 0;
  const t = (row) => (row.time - rows[0].time) / elapsed - mean;
  for (const row of rows) {
    const x = t(row);
    m2 += x * x;
    m3 += x * x * x;
  }
  let xy = 0,
    xx = 0;
  for (const row of rows) {
    const x = t(row);
    const q = x * x - m2 / rows.length - (m3 / m2) * x;
    xx += q * q;
    xy += q * row.y;
  }
  return (-2 * (xy / xx)) / (elapsed * elapsed);
}

// Track a textured patch using sparse RGB template matching. Reuse one
// search surface even for portrait or high-resolution source videos.
export function tracker(source, seed) {
  const image = document.createElement("canvas");
  const k = Math.min(1, 768 / Math.max(source.width, source.height));
  const w = (image.width = Math.round(source.width * k)),
    h = (image.height = Math.round(source.height * k));
  const ctx = image.getContext("2d", { willReadFrequently: true });
  const read = () => {
    ctx.drawImage(source, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  };
  const data = read();
  function template(p) {
    const x = Math.round(p.x * k),
      y = Math.round(p.y * k);
    const values = [];
    let sum = 0,
      squares = 0,
      low = 0,
      high = 0,
      top = 0,
      bottom = 0;
    for (let j = -12; j <= 12; j += 2)
      for (let i = -12; i <= 12; i += 2) {
        if (x + i < 0 || x + i >= w || y + j < 0 || y + j >= h) continue;
        low = Math.min(i, low);
        high = Math.max(i, high);
        top = Math.min(j, top);
        bottom = Math.max(j, bottom);
        const offset = (j * w + i) * 4,
          pos = (y * w + x) * 4 + offset;
        values.push(offset, data[pos], data[pos + 1], data[pos + 2]);
        const brightness = (data[pos] + data[pos + 1] + data[pos + 2]) / 3;
        sum += brightness;
        squares += brightness ** 2;
      }
    const size = values.length / 4;
    if (size < 16 || Math.sqrt(squares / size - (sum / size) ** 2) < 5)
      throw Error("Mark a distinctive edge or textured spot.");
    let dx = 0,
      dy = 0,
      prev = { x, y };
    return (frame) => {
      let best = Infinity,
        found;
      const tx = prev.x + dx,
        ty = prev.y + dy;
      const check = (x, y) => {
        if (x + low < 0 || x + high >= w || y + top < 0 || y + bottom >= h)
          return;
        const index = 4 * (y * w + x);
        let error = 0.012 * size * ((x - tx) ** 2 + (y - ty) ** 2);
        for (let i = 0; i < values.length; i += 4) {
          const pos = index + values[i];
          error +=
            Math.abs(frame[pos] - values[i + 1]) +
            Math.abs(frame[pos + 1] - values[i + 2]) +
            Math.abs(frame[pos + 2] - values[i + 3]);
          if (error >= best) return;
        }
        best = error;
        found = { x, y };
      };
      for (let j = -30; j <= 30; j += 2)
        for (let i = -30; i <= 30; i += 2) check(tx + i, ty + j);
      if (!found) return null;
      const coarse = found;
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) check(coarse.x + i, coarse.y + j);
      if (best / size / 3 > 32) return null;
      dx = found.x - prev.x;
      dy = found.y - prev.y;
      prev = found;
      return { x: found.x / k, y: found.y / k };
    };
  }
  const center = template(seed),
    tip = seed.b && template(seed.b);
  return () => {
    const frame = read(),
      p = center(frame);
    if (!p) return null;
    if (tip) {
      p.b = tip(frame);
      if (!p.b || distance(p, p.b) < 2) return null;
    }
    return p;
  };
}
