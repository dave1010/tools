import { drawGround, roadLabels } from "./layers.js";
import { sun, rad, outline, shadows, covered } from "./sun.js";
const canvas = document.getElementById("view"),
  ctx = canvas.getContext("2d");
const chart = document.getElementById("chart");
const mask = document.createElement("canvas");
const palette = [
  [43, 55, 93],
  [55, 158, 167],
  [255, 213, 95],
  [255, 120, 63],
];
export function paintMap({ rows, size, possible }) {
  const map = document.createElement("canvas");
  map.width = map.height = size;
  const c = map.getContext("2d");
  const image = c.createImageData(size, size);
  rows.forEach((hours, i) => {
    const t = Math.min(2.999, (hours / (possible || 1)) * 3),
      j = Math.floor(t);
    for (let k = 0; k < 3; k++)
      image.data[4 * i + k] =
        palette[j][k] * (1 - t + j) + palette[j + 1][k] * (t - j);
    image.data[4 * i + 3] = 255;
  });
  c.putImageData(image, 0, 0);
  return map;
}

export function render(site, camera, selected, heat) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  ctx.scale(ratio, ratio);
  const s = sun(site, site.time),
    yaw = camera.yaw * rad;
  const c = Math.cos(yaw),
    d = Math.sin(yaw),
    cos = Math.cos(camera.pitch * rad),
    sin = Math.sin(camera.pitch * rad);
  const scale = (Math.min(w, h) * camera.zoom) / (site.radius * 1.6);
  // Orthographic projection with local terrain slope.
  const a = c * scale,
    b = -d * scale,
    e = -(d * sin + site.dx * cos) * scale,
    f = -(c * sin + site.dy * cos) * scale;
  const ox = w / 2 - camera.x * a - camera.y * b,
    oy = h * 0.54 - camera.x * e - camera.y * f;
  const project = (x, y, z = 0) => [
    ox + a * x + b * y,
    oy + e * x + f * y - z * cos * scale,
  ];
  const unproject = (x, y) => [
    ((x - ox) * f - b * (y - oy)) / (a * f - b * e),
    ((y - oy) * a - e * (x - ox)) / (a * f - b * e),
  ];
  function path(p) {
    const shape = new Path2D();
    for (const [x, y] of p) shape.lineTo(x, y);
    shape.closePath();
    return shape;
  }
  function polygon(p, fill, stroke, line = 1) {
    const obj = path(p);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(obj);
    }
    if (stroke) {
      ctx.lineWidth = line;
      ctx.strokeStyle = stroke;
      ctx.stroke(obj);
    }
    return obj;
  }
  function dot(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function label(str, x, y, color = "#234750", font = "600 12px system-ui") {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.fillText(str, x, y);
  }
  const r = site.radius;
  const shapes = site.items.map((item, i) => ({
    item,
    i,
    p: outline(item),
    h: item.h,
    depth: item.x * d + item.y * c,
  }));
  shapes.sort((a, b) => b.depth - a.depth);
  ctx.fillStyle = "#dde8df";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.transform(a, e, b, f, ox, oy);
  ctx.fillStyle = "#bbd59d";
  ctx.fillRect(-r, -r, r * 2, r * 2);
  if (site.demo) {
    for (let i = -40; i < 40; i += 4) {
      ctx.fillStyle = "#ffffff14";
      ctx.fillRect(i, -r, 2, r * 2);
    }
    if (site.streets !== false)
      for (const y of [-29, 14]) {
        ctx.fillStyle = "#e5dfd2";
        ctx.fillRect(-r, y - 4, r * 2, 8);
        ctx.fillStyle = "#9ba7a4";
        ctx.fillRect(-r, y - 2.6, r * 2, 5.2);
        ctx.fillStyle = "#ffffff99";
        for (let x = -40; x < 40; x += 5) ctx.fillRect(x, y, 2, 0.12);
      }
    for (const { item } of shapes)
      if (item.type === "block") {
        ctx.fillStyle = "#f5e7ce";
        ctx.fillRect(item.x - 5, item.y - 6, 10, 13);
        ctx.fillRect(item.x - 1, item.y + 6, 2, 3);
      }
  }
  if (heat) {
    ctx.scale(1, -1);
    ctx.drawImage(heat, -r, -r, r * 2, r * 2);
    ctx.scale(1, -1);
  }
  drawGround(ctx, site, heat);
  ctx.lineWidth = 0.7 / scale;
  ctx.strokeStyle = "#304f5530";
  ctx.beginPath();
  for (let x = -r; x <= r; x += 5) {
    ctx.moveTo(x, -r);
    ctx.lineTo(x, r);
    ctx.moveTo(-r, x);
    ctx.lineTo(r, x);
  }
  ctx.stroke();
  ctx.restore();
  if (!heat) {
    if (s.lit) {
      mask.width = canvas.width;
      mask.height = canvas.height;
      const mc = mask.getContext("2d");
      mc.scale(ratio, ratio);
      mc.transform(a, e, b, f, ox, oy);
      mc.fillStyle = "#223154";
      shadows(mc, shapes, s);
      ctx.globalAlpha = 0.46;
      ctx.drawImage(mask, 0, 0, w, h);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = "#182f56a0";
      ctx.fillRect(0, 0, w, h);
    }
  }
  const hits = [];
  for (const { item, i, p, h: height } of shapes) {
    const top = p.map(([x, y]) => project(x, y, height));
    const base = p.map(([x, y]) => project(x, y));
    const tree = item.type === "tree",
      fence = item.type === "fence";
    const chosen = i === selected;
    const walls = [];
    for (let j = 0; j < p.length; j++) {
      const k = (j + 1) % p.length;
      const depth = (p[j][0] + p[k][0]) * d + (p[j][1] + p[k][1]) * c;
      walls.push({ j, k, depth });
    }
    const facades = [];
    for (const { j, k } of walls.sort((a, b) => b.depth - a.depth)) {
      const dx = p[k][0] - p[j][0],
        dy = p[k][1] - p[j][1];
      const brightness = s.lit
        ? Math.abs(s.east * dy - s.north * dx) / (Math.hypot(dx, dy) || 1)
        : 0.05;
      const wall = tree
        ? "hsl(155 27% " + (30 + brightness * 18) + "%)"
        : fence
          ? "#846c4e"
          : "hsl(37 19% " + (63 + brightness * 22) + "%)";
      const points = [base[j], base[k], top[k], top[j]];
      facades.push(polygon(points, wall, wall, 0.6));
      if (item.type === "block" && !heat && scale > 3) {
        const point = (t, z) =>
          project(p[j][0] + dx * t, p[j][1] + dy * t, z * height);
        for (let row of [0.2, 0.6])
          for (let col of [0.12, 0.45, 0.78]) {
            polygon(
              [
                point(col, row),
                point(col + 0.13, row),
                point(col + 0.13, row + 0.2),
                point(col, row + 0.2),
              ],
              s.lit ? "#647c80" : "#ffd674",
            );
          }
      }
    }
    const roof = polygon(
      top,
      tree
        ? "#6eaa65"
        : fence
          ? "#c9a67d"
          : item.type === "building"
            ? "#fff6dd"
            : "#dc8760",
      "#23394650",
    );
    if (tree) {
      const [x, y] = project(item.x, item.y, height);
      ctx.save();
      ctx.clip(roof);
      const rad = item.w * scale * 0.5;
      dot(x - rad * 0.26, y - rad * 0.3, rad * 0.62, "#9bcc73");
      dot(x + rad * 0.42, y + rad * 0.2, rad * 0.46, "#7cb864");
      ctx.restore();
    } else if (item.type === "block") {
      const ridge = top.map(([x, y], j) => [
        (x + top[3 - j][0]) / 2,
        (y + top[3 - j][1]) / 2,
      ]);
      polygon([top[0], top[1], ridge[1], ridge[0]], "#3c24352e");
      polygon([ridge[0], ridge[1]], null, "#9e563e", 1);
    }
    if (chosen) {
      polygon(top, "#24aeef4d", "#0077eb", 3);
      polygon(base, null, "#0077eb", 1.5);
    }
    hits.unshift({ i, roof, facades });
  }
  if (!s.lit && !heat) {
    ctx.fillStyle = "#19284468";
    ctx.fillRect(0, 0, w, h);
  }
  roadLabels(ctx, site, project);
  const z = site.items[site.roof]?.h || 0;
  const [px, py] = project(...site.probe, z);
  if (!heat) {
    const msg =
      s.lit && !covered(shapes, site.probe, s, z) ? "In sun" : "Shaded";
    ctx.fillStyle = "#163e48";
    ctx.fillRect(px - 29, py - 40, 58, 22);
    label(msg, px, py - 25, "white");
  }
  dot(px, py, 11, "#ffffffb0");
  dot(px, py, 7, "#e34f44");
  dot(px, py, 3, "white");
  const cx = w - 47,
    cy = 48;
  dot(cx, cy, 33, "#ffffffef");
  const ct = Math.cos(yaw),
    st = Math.sin(yaw);
  polygon(
    [
      [cx - 17 * st, cy - 17 * ct],
      [cx + 6 * ct, cy - 6 * st],
      [cx - 6 * ct, cy + 6 * st],
    ],
    "#163e48",
  );
  label("N", cx - st * 24, cy - ct * 24 + 3);
  if (s.lit) {
    dot(
      cx + 29 * Math.sin(s.az * rad - yaw),
      cy - 29 * Math.cos(s.az * rad - yaw),
      6,
      "#f69b11",
    );
  }
  const metres = [1, 2, 5, 10, 20, 50].find((x) => x * scale >= 30) || 50;
  const length = metres * scale;
  ctx.fillStyle = "#ffffffdb";
  ctx.fillRect(w - length - 30, h - 44, length + 20, 32);
  label(metres + " m", w - 20 - length / 2, h - 29);
  polygon(
    [
      [w - length - 20, h - 22],
      [w - 20, h - 22],
    ],
    null,
    "#163e48",
    2,
  );
  // Hit paths are in CSS pixels.
  ctx.resetTransform();
  return {
    sun: s,
    unproject,
    hit: (x, y) =>
      hits.find(({ roof, facades }) =>
        [roof, ...facades].some((p) => ctx.isPointInPath(p, x, y)),
      )?.i ?? -1,
  };
}
export function timeline(site, samples) {
  const w = (chart.width = chart.clientWidth * 2),
    h = (chart.height = chart.clientHeight * 2);
  const ct = chart.getContext("2d");
  const count = 288;
  let prev;
  for (let i = 0; i <= count; i++) {
    const s = sun(site, (1440 * i) / count);
    const x = (i / count) * w,
      y = h - (Math.max(0, s.alt) / 90) * h * 0.9 - 3;
    ct.fillStyle = s.lit ? "#fff4d6" : "#e0e7ec";
    ct.fillRect(x, 0, w / count + 1, h);
    ct.fillStyle = s.lit ? "#ffd980" : "#b7c2cb";
    ct.fillRect(x, y, w / count + 1, h - y);
    if (prev) {
      ct.strokeStyle = "#c38521";
      ct.lineWidth = 3;
      ct.beginPath();
      ct.moveTo(...prev);
      ct.lineTo(x, y);
      ct.stroke();
    }
    prev = [x, y];
  }
  ct.fillStyle = "#077e78";
  for (const t of samples || [])
    ct.fillRect(((t - 7.5) * w) / 1440, h - 12, w / 96 + 1, 12);
  const cursor = (site.time * w) / 1440;
  ct.fillStyle = "#113b44";
  ct.fillRect(cursor - 2, 0, 4, h);
}
