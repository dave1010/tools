export function surface(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function bounds(points) {
  let x = Infinity,
    y = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const p of points) {
    x = Math.min(x, p.x);
    y = Math.min(y, p.y);
    right = Math.max(right, p.x);
    bottom = Math.max(bottom, p.y);
  }
  return { x, y, w: right - x, h: bottom - y };
}
export function inside(p, ring) {
  let hit = false,
    a = ring.at(-1);
  for (const b of ring) {
    if (
      a.y > p.y != b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    )
      hit = !hit;
    a = b;
  }
  return hit;
}
export function segment(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(
    0,
    Math.min(
      1,
      ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
    ),
  );
  return distance(p, { x: a.x + t * dx, y: a.y + t * dy });
}
function simplify(points, tolerance) {
  // Iterative Douglas–Peucker on a closed contour.
  points.push(points[0]);
  const stack = [[0, points.length - 1]],
    keep = new Set([0]);
  while (stack.length) {
    const [a, b] = stack.pop();
    let far = tolerance,
      split;
    for (let i = a + 1; i < b; i++) {
      const d = segment(points[i], points[a], points[b]);
      if (d > far) {
        far = d;
        split = i;
      }
    }
    if (split !== undefined) {
      keep.add(split);
      if (keep.size > 2500)
        throw Error("Too much detail. Use a cleaner image or a coarser trace.");
      stack.push([a, split], [split, b]);
    }
  }
  return [...keep].sort((a, b) => a - b).map((i) => points[i]);
}

export function trace(image, level, invert, tolerance) {
  const { width: w, height: h } = image,
    stride = w + 1;
  const src = image.getContext("2d").getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h),
    edges = new Uint8Array(stride * (h + 1));
  for (let i = 0; i < mask.length; i++) {
    const j = i * 4;
    mask[i] =
      src[j] * 0.299 + src[j + 1] * 0.587 + src[j + 2] * 0.114 < level !==
      invert;
  }
  // Directed pixel boundaries keep foreground to the right.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        j = y * stride + x;
      if (!mask[i]) continue;
      if (!y || !mask[i - w]) edges[j] |= 1;
      if (x === w - 1 || !mask[i + 1]) edges[j + 1] |= 2;
      if (y === h - 1 || !mask[i + w]) edges[j + stride + 1] |= 4;
      if (!x || !mask[i - 1]) edges[j + stride] |= 8;
    }
  const offset = [1, stride, -1, -stride];
  let outer = null,
    holes = [],
    steps = 0;
  for (let start = 0; start < edges.length; start++) {
    while (edges[start]) {
      let j = start,
        d = 31 - Math.clz32(edges[j]),
        area = 0;
      const points = [];
      do {
        if (++steps > 800000)
          throw Error(
            "Too many edges. Clean up the background or change the threshold.",
          );
        const x = j % stride,
          y = (j / stride) | 0;
        points.push({ x, y });
        edges[j] &= ~(1 << d);
        if (d === 1) area += x;
        if (d === 3) area -= x;
        j += offset[d];
        if (j === start) break;
        const turn = [(d + 1) % 4, d, (d + 3) % 4].find(
          (k) => edges[j] & (1 << k),
        );
        if (turn === undefined)
          throw Error("Open edge encountered. Adjust threshold.");
        d = turn;
      } while (true);
      if (Math.abs(area) < 20) continue;
      if (area > 0 && area > (outer?.area || 0)) outer = { points, area };
      if (area < 0) holes.push({ points, area });
    }
  }
  if (!outer || outer.area > w * h * 0.98)
    throw Error("No distinct part. Check contrast or reverse the background.");
  if (holes.length > 500)
    throw Error("Too many small holes. Adjust contrast before tracing.");
  const rings = [
    outer,
    ...holes.filter((o) => inside(o.points[0], outer.points)),
  ];
  if (rings.length > 100)
    throw Error("Too many holes. Adjust contrast or choose a simpler part.");
  return rings
    .map((o) => simplify(o.points, tolerance))
    .filter((r) => r.length >= 3);
}

// Square-to-quadrilateral projective transform and its inverse.
function project([a, b, c, d, e, f, g, h, i], x, y) {
  return {
    x: (a * x + b * y + c) / (g * x + h * y + i),
    y: (d * x + e * y + f) / (g * x + h * y + i),
  };
}
export function rectify(image, points, width, height) {
  const [p, q, r, s] = points;
  for (let j = 0; j < 4; j++) {
    const a = points[j],
      b = points[(j + 1) % 4],
      c = points[(j + 2) % 4];
    if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) < 20)
      throw Error(
        "Pick four distinct corners clockwise, starting at top left.",
      );
  }
  const dx = q.x - r.x,
    dy = q.y - r.y,
    ex = s.x - r.x,
    ey = s.y - r.y;
  const ux = p.x - q.x + r.x - s.x,
    uy = p.y - q.y + r.y - s.y;
  const det = dx * ey - ex * dy;
  const g = (ux * ey - ex * uy) / det,
    h = (dx * uy - ux * dy) / det;
  const a = q.x * (1 + g) - p.x,
    b = s.x * (1 + h) - p.x,
    c = p.x;
  const d = q.y * (1 + g) - p.y,
    e = s.y * (1 + h) - p.y,
    f = p.y;
  const inv = [
    e - f * h,
    c * h - b,
    b * f - c * e,
    f * g - d,
    a - c * g,
    c * d - a * f,
    d * h - e * g,
    b * g - a * h,
    a * e - b * d,
  ];
  const { width: w, height: H } = image;
  const corners = [
    [0, 0],
    [w, 0],
    [w, H],
    [0, H],
  ];
  if (corners.some(([x, y]) => inv[6] * x + inv[7] * y + inv[8] <= 0))
    throw Error("Extreme perspective. Use a more overhead photo.");
  const box = bounds(
    corners.map(([x, y]) => {
      const pt = project(inv, x, y);
      return { x: pt.x * width, y: pt.y * height };
    }),
  );
  const mm = Math.max(box.w, box.h) / Math.min(2000, Math.max(w, H) * 1.2);
  if (!Number.isFinite(mm) || Math.min(width, height) / mm < 8)
    throw Error("Reference too small or too distorted.");
  const out = surface(Math.ceil(box.w / mm), Math.ceil(box.h / mm));
  const src = image.getContext("2d").getImageData(0, 0, w, H).data;
  const ctx = out.getContext("2d"),
    result = ctx.createImageData(out.width, out.height);
  const m = [a, b, c, d, e, f, g, h, 1];
  result.data.fill(255);
  for (let y = 0; y < out.height; y++)
    for (let x = 0; x < out.width; x++) {
      const pt = project(
        m,
        (x * mm + box.x) / width,
        (y * mm + box.y) / height,
      );
      if (pt.x < 0 || pt.y < 0 || pt.x >= w || pt.y >= H) continue;
      const i = (Math.floor(pt.y) * w + Math.floor(pt.x)) * 4,
        j = (y * out.width + x) * 4;
      for (let k = 0; k < 3; k++) result.data[j + k] = src[i + k];
    }
  ctx.putImageData(result, 0, 0);
  return { image: out, mm };
}
