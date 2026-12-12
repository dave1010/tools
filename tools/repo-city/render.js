import { folder, kind, bytes } from "./data.js";
const colors = [
  "#26d4eb",
  "#719bff",
  "#a784ff",
  "#27dbab",
  "#ff9e61",
  "#ed7fae",
  "#facc5a",
  "#53bafb",
  "#9cdb48",
];
const neutral = "#667fa2";
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function shade(hex, n) {
  const v = parseInt(hex.slice(1), 16);
  return (
    "rgb(" +
    [v >> 16, (v >> 8) & 255, v & 255].map((x) => Math.round(x * n)).join(",") +
    ")"
  );
}
// Recursively split the longest edge, assigning area by district population.
function divide(groups, x, z, w, d) {
  if (groups.length === 1) return [{ ...groups[0], x, z, w, d }];
  const total = groups.reduce((s, g) => s + g.weight, 0);
  let head = groups[0].weight,
    i = 1;
  while (i < groups.length - 1 && head + groups[i].weight / 2 < total / 2)
    head += groups[i++].weight;
  const p = head / total;
  return w > d
    ? [
        ...divide(groups.slice(0, i), x, z, w * p, d),
        ...divide(groups.slice(i), x + w * p, z, w * (1 - p), d),
      ]
    : [
        ...divide(groups.slice(0, i), x, z, w, d * p),
        ...divide(groups.slice(i), x, z + d * p, w, d * (1 - p)),
      ];
}

export function layout(files, height, mode) {
  const groups = new Map();
  const values = new Map();
  const order = [...files.values()].sort((a, b) =>
    a.path.localeCompare(b.path),
  );
  const sorted = order.map((f) => f[height] || 0).sort((a, b) => a - b);
  const cap = Math.max(1, sorted[Math.floor((sorted.length - 1) * 0.96)]);
  for (const f of order) {
    const name = folder(f.path);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(f);
    const key =
      mode === "folder"
        ? name
        : mode === "kind"
          ? kind(f.path)
          : mode === "cycle"
            ? f.cycle
              ? "Cycle"
              : f.imports
                ? "Scanned"
                : "Unscanned"
            : f.edits === 0
              ? "Unchanged"
              : f.edits > 2
                ? "3+ changes"
                : f.edits + " changed";
    if (!values.has(key))
      values.set(
        key,
        mode === "edits"
          ? !f.edits
            ? neutral
            : f.edits > 2
              ? "#ff708c"
              : f.edits === 2
                ? "#ff9e61"
                : "#facc5a"
          : mode === "cycle"
            ? f.cycle
              ? "#ff6890"
              : f.imports
                ? "#26d4eb"
                : neutral
            : colors[values.size % colors.length],
      );
    f.color = values.get(key);
    f.h =
      1 +
      Math.min(1.3, Math.sqrt((f[height] || 0) / cap)) *
        Math.max(10, 26 - Math.log2(files.size) * 0.92);
  }
  const blocks = divide(
    [...groups]
      .map(([name, items]) => ({ name, items, weight: items.length + 1 }))
      .sort((a, b) => b.weight - a.weight),
    -65,
    -50,
    130,
    100,
  );
  for (const b of blocks) {
    const n = b.items.length,
      cols = clamp(Math.round(Math.sqrt((n * b.w) / b.d)), 1, n);
    const rows = Math.ceil(n / cols),
      margin = Math.min(2, b.w * 0.1, b.d * 0.1);
    b.margin = margin;
    const dx = (b.w - margin * 2) / cols,
      dz = (b.d - margin * 2) / rows;
    b.items.forEach((f, i) => {
      f.x = b.x + margin + ((i % cols) + 0.5) * dx;
      f.z = b.z + margin + (Math.floor(i / cols) + 0.5) * dz;
      f.w = Math.min(dx * 0.79, dz * 1.2);
      f.d = Math.min(dz * 0.79, dx * 1.2);
    });
  }
  return { blocks, values };
}

export const defaults = () => ({
  angle: 0.64,
  pitch: 0.62,
  zoom: 1,
  x: 0,
  y: 0,
});
export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.base = document.createElement("canvas");
    this.bg = this.base.getContext("2d");
    this.camera = defaults();
    this.hover = null;
    this.points = [];
    this.arcs = [];
    new ResizeObserver(() => this.draw()).observe(canvas);
  }
  project(x, z, h = 0) {
    const { ca, sa, cp, sp, k, cx, cy } = this;
    return [
      cx + (x * ca - z * sa) * k,
      cy + ((x * sa + z * ca) * sp - h * cp) * k,
    ];
  }
  centre(f) {
    const c = this.camera;
    c.x = 0;
    c.y = 0;
    this.draw();
    const [x, y] = this.project(f.x, f.z, f.h * 0.6);
    c.x = (this.width / 2 - x) / this.width;
    c.y = (this.height / 2 - y) / this.height;
  }
  hit(x, y) {
    for (let i = this.points.length - 1; i >= 0; i--) {
      const { path, file } = this.points[i];
      if (this.ctx.isPointInPath(path, x * this.ratio, y * this.ratio))
        return file;
    }
  }
  draw() {
    if (!this.files) return;
    const c = this.camera;
    const w = (this.width = this.canvas.clientWidth),
      h = (this.height = this.canvas.clientHeight);
    if (!w || !h) return;
    const ratio = (this.ratio = Math.min(2, devicePixelRatio || 1));
    const g = this.bg;
    for (const can of [this.base, this.canvas]) {
      can.width = Math.round(w * ratio);
      can.height = Math.round(h * ratio);
      can.getContext("2d").setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    const gradient = g.createRadialGradient(
      w * 0.48,
      h * 0.52,
      10,
      w * 0.48,
      h * 0.52,
      Math.max(w, h) * 0.74,
    );
    gradient.addColorStop(0, "#172e4d");
    gradient.addColorStop(1, "#060d1d");
    g.fillStyle = gradient;
    g.fillRect(0, 0, w, h);
    const ca = (this.ca = Math.cos(c.angle)),
      sa = (this.sa = Math.sin(c.angle));
    const cp = (this.cp = Math.cos(c.pitch)),
      sp = (this.sp = Math.sin(c.pitch));
    const k = (this.k =
      Math.min((w - 24) / 171, (h - 74) / (168 * sp + 32 * cp)) * c.zoom);
    this.cx = w * (0.5 + c.x);
    this.cy = h * (0.54 + c.y);
    const p = (...a) => this.project(...a);
    const poly = (ps, fill, line, width = 1) => {
      const path = new Path2D();
      for (const xy of ps) path.lineTo(...xy);
      if (fill) {
        path.closePath();
        g.fillStyle = fill;
        g.fill(path);
      }
      if (line) {
        g.lineWidth = width;
        g.strokeStyle = line;
        g.stroke(path);
      }
      return path;
    };
    const rect = (x, z, width, depth, height) => [
      p(x, z, height),
      p(x + width, z, height),
      p(x + width, z + depth, height),
      p(x, z + depth, height),
    ];
    const grid = 10 * Math.max(1, Math.round(3 / k));
    const radius = ((w + h) / k) * 4;
    for (
      let i = -Math.ceil(radius / grid);
      i <= Math.ceil(radius / grid);
      i++
    ) {
      const v = i * grid;
      poly([p(v, -radius), p(v, radius)], null, "#467eab23");
      poly([p(-radius, v), p(radius, v)], null, "#467eab23");
    }
    poly(rect(-66, -51, 132, 102, -1.6), "#07111f", "#254461");
    poly(rect(-66, -51, 132, 102, 0), "#172c48", "#547597");
    g.setLineDash([3, 6]);
    for (const b of this.blocks)
      poly(
        [...rect(b.x, b.z, b.w, b.d, 0), p(b.x, b.z)],
        null,
        "#809bb25c",
        0.6,
      );
    g.setLineDash([]);
    for (const b of this.blocks) {
      const m = b.margin * 0.56;
      poly(
        rect(b.x + m, b.z + m, b.w - 2 * m, b.d - 2 * m, 0),
        "#0c192d",
        b.items[0].color + "59",
        0.75,
      );
    }
    const sorted = [...this.files.values()].sort(
      (a, b) => (a.x - b.x) * sa + (a.z - b.z) * ca,
    );
    const selected = this.files.get(this.selected);
    const related = new Set([
      ...(selected?.imports || []),
      ...(selected?.incoming || []),
    ]);
    this.points = [];
    for (const f of sorted) {
      const [x, y] = p(f.x, f.z);
      const rw = f.w / 2,
        rd = f.d / 2;
      if (
        x + (rw + rd) * k < 0 ||
        x - (rw + rd) * k > w ||
        y + (rw + rd) * k < 0 ||
        y - (rw + rd + f.h) * k > h
      )
        continue;
      const roof = rect(f.x - rw, f.z - rd, f.w, f.d, f.h),
        bottom = rect(f.x - rw, f.z - rd, f.w, f.d, 0);
      const active = selected === f;
      const color = active ? "#e6fbff" : f.color;
      const dim = this.filter && !f.path.toLowerCase().includes(this.filter);
      g.globalAlpha = dim ? 0.14 : 1;
      const path = new Path2D();
      for (const [a, b, tone] of [
        [sa >= 0 ? 1 : 3, sa >= 0 ? 2 : 0, 0.54],
        [ca >= 0 ? 2 : 0, ca >= 0 ? 3 : 1, 0.76],
      ]) {
        const top = roof[a],
          right = roof[b];
        const wall = g.createLinearGradient(
          top[0],
          top[1],
          bottom[a][0],
          bottom[a][1],
        );
        wall.addColorStop(0, shade(color, tone));
        wall.addColorStop(1, shade(color, 0.14));
        path.addPath(
          poly([top, right, bottom[b], bottom[a]], wall, "#08152688", 0.5),
        );
        const height = bottom[a][1] - top[1],
          width = Math.abs(right[0] - top[0]);
        if (width > 5 && height > 5) {
          const rows = clamp(Math.floor(height / 5), 1, 30);
          g.setLineDash(width > 13 ? [3, 2] : []);
          g.beginPath();
          for (let j = 1; j <= rows; j++) {
            const offset = (height * j) / (rows + 1);
            g.moveTo(top[0], top[1] + offset);
            g.lineTo(right[0], right[1] + offset);
          }
          g.lineWidth = 1.3;
          g.strokeStyle = color + "9a";
          g.stroke();
          g.setLineDash([]);
        }
      }
      path.addPath(
        poly(
          roof,
          shade(color, 0.92),
          active ? "white" : related.has(f.path) ? "#fff8d7" : "#ecfaff6b",
          active ? 2 : 1,
        ),
      );
      if (f.w * k > 18 && f.d * k > 18)
        poly(
          rect(
            f.x - rw * 0.55,
            f.z - rd * 0.55,
            f.w * 0.55,
            f.d * 0.55,
            f.h + 0.04,
          ),
          shade(color, 0.72),
          "#ecfaff82",
          0.8,
        );
      f.top = p(f.x, f.z, f.h);
      this.points.push({ path, file: f });
    }
    g.globalAlpha = 1;
    this.arcs = [];
    const connect = (a, b, color) => {
      if (a === b || !b) return;
      const start = p(a.x, a.z, a.h),
        end = p(b.x, b.z, b.h);
      const mid = [
        (start[0] + end[0]) / 2,
        Math.min(start[1], end[1]) -
          Math.min(
            180,
            Math.hypot(start[0] - end[0], start[1] - end[1]) * 0.45 + 10,
          ),
      ];
      g.beginPath();
      g.moveTo(...start);
      g.quadraticCurveTo(...mid, ...end);
      g.strokeStyle = color + "ba";
      g.lineWidth = 1.6;
      g.stroke();
      this.arcs.push({ start, mid, end, color });
    };
    if (this.showLinks && selected) {
      for (const name of (selected.imports || []).slice(0, 36))
        connect(selected, this.files.get(name), "#fff595");
      for (const name of selected.incoming.slice(0, 36))
        connect(this.files.get(name), selected, "#68fbff");
    }
    if (this.calls?.length) {
      const calls = this.calls.filter(
        (edge) => edge.from === this.selected || edge.to === this.selected,
      );
      const visible = calls.length ? calls : this.calls;
      for (const { from, to } of visible.slice(0, 60))
        connect(this.files.get(from), this.files.get(to), "#ff79bf");
    }
    const tags = [];
    if (this.labels) {
      g.font = "600 11px system-ui";
      g.textAlign = "center";
      for (const b of this.blocks.slice(0, w < 600 ? 6 : 22)) {
        const [x, y] = p(
          b.x + b.w / 2,
          b.z + b.d / 2,
          Math.max(...b.items.map((f) => f.h)) + 0.8,
        );
        const name = b.name.length > 20 ? "…" + b.name.slice(-18) : b.name;
        const r = g.measureText(name).width / 2 + 7;
        if (
          x - r < 0 ||
          x + r > w - 30 ||
          y < 80 ||
          y > h - 45 ||
          tags.some(
            (t) => Math.abs(t[0] - x) < r + t[2] && Math.abs(t[1] - y) < 22,
          )
        )
          continue;
        tags.push([x, y, r]);
        g.fillStyle = "#091427df";
        g.fillRect(x - r, y - 10, r * 2, 19);
        g.fillStyle = "#e1f3ff";
        g.fillText(name, x, y + 3.5);
      }
    }
    this.paint();
  }
  paint() {
    cancelAnimationFrame(this.next);
    const g = this.ctx;
    g.drawImage(this.base, 0, 0, this.width, this.height);
    for (const point of this.points) {
      if (point.file.path === this.hover || point.file.path === this.selected) {
        g.strokeStyle = "white";
        g.lineWidth = 1.45;
        g.stroke(point.path);
      }
    }
    const time = performance.now() / 1800;
    this.arcs.forEach(({ start, mid, end, color }, i) => {
      const t = (time + i * 0.37) % 1,
        s = 1 - t;
      const [x, y] = start.map(
        (a, j) => a * s * s + 2 * mid[j] * s * t + end[j] * t * t,
      );
      g.beginPath();
      g.arc(x, y, 2.7, 0, 2 * Math.PI);
      g.fillStyle = color;
      g.fill();
    });
    if (
      this.arcs.length &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      this.next = requestAnimationFrame(() => this.paint());
  }
}
