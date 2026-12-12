import { demoPoint, clamp } from "./analysis.js";

const mint = "#70f8cb",
  blue = "#83b3ff",
  yellow = "#ffee97";
function line(c, a, b, color, width = 2) {
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function dot(c, p, r, color) {
  c.beginPath();
  c.arc(p.x, p.y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function label(c, x, y, text, color) {
  c.font = "bold 15px monospace";
  const w = c.measureText(text).width + 18;
  const left = clamp(x - w / 2, 2, c.canvas.width - w - 2);
  const top = clamp(y - 15, 3, c.canvas.height - 30);
  c.fillStyle = "#020b1edb";
  c.fillRect(left, top, w, 27);
  c.fillStyle = color;
  c.fillText(text, left + 9, top + 19);
}

export function demo(c, t) {
  const p = demoPoint(t);
  const sky = c.createRadialGradient(610, 200, 10, 680, 350, 800);
  sky.addColorStop(0, "#304569");
  sky.addColorStop(1, "#111b32");
  c.fillStyle = sky;
  c.fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 1280; i += 25)
    line(
      c,
      { x: i, y: 0 },
      { x: i, y: 660 },
      i % 100 === 0 ? "#587da54a" : "#799ab913",
      1,
    );
  for (let i = 10; i <= 660; i += 25)
    line(
      c,
      { x: 0, y: i },
      { x: 1280, y: i },
      i % 100 === 60 ? "#587da54a" : "#799ab913",
      1,
    );
  c.fillStyle = "#9fb9d9";
  c.font = "16px monospace";
  for (let i = 1; i <= 6; i++) c.fillText(i + " m", 18, 665 - 100 * i);
  c.fillStyle = "#060e1c";
  c.fillRect(0, 660, 1280, 60);
  line(c, { x: 0, y: 660 }, { x: 1280, y: 660 }, "#709fd2", 2);
  c.fillStyle = "#7997bd";
  c.font = "15px monospace";
  for (let i = 100; i < 1280; i += 100) {
    line(c, { x: i, y: 660 }, { x: i, y: 669 }, "#7194be", 2);
    c.fillText(i / 100 + " m", i - 12, 694);
  }
  c.save();
  c.translate(p.x, 663);
  c.scale(1, 0.14);
  const r = 65 + (618 - p.y) * 0.19;
  c.globalAlpha = 0.85 - 0.001 * (618 - p.y);
  const shadow = c.createRadialGradient(0, 0, 1, 0, 0, r);
  shadow.addColorStop(0, "#ff9048");
  shadow.addColorStop(1, "#ff904800");
  dot(c, { x: 0, y: 0 }, r, shadow);
  c.restore();
  c.save();
  c.translate(p.x, p.y);
  const ball = c.createRadialGradient(-17, -21, 1, 0, 0, 42);
  ball.addColorStop(0, "#ffe1ad");
  ball.addColorStop(0.25, "#ffb550");
  ball.addColorStop(0.67, "#ff7930");
  ball.addColorStop(0.95, "#b33c16");
  ball.addColorStop(1, "#ef8655");
  c.shadowColor = "#fb8d3640";
  c.shadowBlur = 36;
  dot(c, { x: 0, y: 0 }, 42, ball);
  c.shadowBlur = 0;
  c.clip();
  c.rotate(-(0.3 + t * 4.4));
  c.lineWidth = 3;
  c.strokeStyle = "#441e15";
  c.beginPath();
  c.moveTo(-42, 0);
  c.lineTo(42, 0);
  c.moveTo(0, -42);
  c.lineTo(0, 42);
  for (const s of [-1, 1]) {
    c.moveTo(s * 14, -42);
    c.quadraticCurveTo(s * 44, 0, s * 14, 42);
  }
  c.stroke();
  c.restore();
}

export function annotate(c, state, n, trail, transient, stamp) {
  const { points, ruler, metres } = state,
    p = points[n];
  const u = Math.max(0.48, c.canvas.width / 1280, c.canvas.height / 1100);
  c.save();
  if (trail) {
    const keys = Object.keys(points);
    c.lineWidth = 2 * u;
    c.strokeStyle = mint;
    c.beginPath();
    for (const key of keys) {
      if (+key > n) break;
      const q = points[key];
      c.lineTo(q.x, q.y);
    }
    c.stroke();
    for (const key of keys) {
      const q = points[key];
      if (+key <= n || n % 2 === 0)
        dot(c, q, (+key <= n ? 3 : 1.75) * u, +key <= n ? mint : "#d2e7ff88");
    }
  }
  c.shadowColor = "#000";
  c.shadowBlur = 3;
  if (ruler) {
    const [a, b] = ruler;
    line(c, a, b, yellow, 3 * u);
    for (const q of ruler) dot(c, q, 5 * u, yellow);
    label(c, (a.x + b.x) / 2, (a.y + b.y) / 2 - 20, metres + " m", yellow);
  }
  if (p) {
    c.beginPath();
    c.arc(p.x, p.y, 13 * u, 0, Math.PI * 2);
    c.strokeStyle = mint;
    c.lineWidth = 2 * u;
    c.stroke();
    line(
      c,
      { x: p.x - 20 * u, y: p.y },
      { x: p.x + 20 * u, y: p.y },
      mint,
      1.8 * u,
    );
    line(
      c,
      { x: p.x, y: p.y - 20 * u },
      { x: p.x, y: p.y + 20 * u },
      mint,
      1.8 * u,
    );
    if (p.b) {
      line(c, p, p.b, "#fff", 2 * u);
      dot(c, p.b, 5 * u, "#fff");
    }
  }
  if (transient) dot(c, transient, 6 * u, yellow);
  if (stamp) label(c, 90, 24, stamp, "white");
  c.restore();
}

export function surface(canvas) {
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(2, devicePixelRatio);
  if (canvas.width !== Math.round(box.width * dpr))
    canvas.width = box.width * dpr;
  if (canvas.height !== Math.round(box.height * dpr))
    canvas.height = box.height * dpr;
  const c = canvas.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, box.width, box.height);
  return { c, w: box.width, h: box.height };
}

export function plot(canvas, state, rows, n, key, unit) {
  const { c, w, h } = surface(canvas),
    { start, end, fps } = state;
  const selected = rows.filter((r) => r[key] != null);
  c.font = "11px monospace";
  c.fillStyle = "#98adc8";
  if (!selected.length) {
    c.fillText("More marks needed", 12, 36);
    return;
  }
  let low = Infinity,
    high = -Infinity;
  for (const r of selected) {
    low = Math.min(low, r[key]);
    high = Math.max(high, r[key]);
  }
  if (high - low < 0.001) {
    low--;
    high++;
  }
  const X = (i) => 64 + ((w - 84) * (i - start)) / (end - start || 1);
  const Y = (v) => h - 26 - ((v - low) / (high - low)) * (h - 47);
  for (let i = 0; i < 5; i++) {
    const v = low + ((high - low) * i) / 4,
      y = Y(v);
    line(c, { x: 62, y }, { x: w - 16, y }, "#314159", 1);
    c.fillText(Number(v.toPrecision(3)).toString(), 3, y + 4, 54);
  }
  c.fillText(unit, 3, 10);
  for (let i = 0; i <= 4; i++) {
    const sample = start + ((end - start) * i) / 4;
    c.fillText((sample / fps).toFixed(2) + "s", X(sample) - 16, h - 5, 38);
  }
  const color = key === "y" ? mint : blue;
  c.beginPath();
  c.lineWidth = 2;
  c.strokeStyle = color;
  for (const r of selected) c.lineTo(X(r.n), Y(r[key]));
  c.stroke();
  if (selected.length < 160)
    for (const r of selected) dot(c, { x: X(r.n), y: Y(r[key]) }, 2, color);
  if (n >= start && n <= end) {
    const x = X(n);
    line(c, { x, y: 14 }, { x, y: h - 21 }, "#c1d3f580", 1);
    const sample = selected.find((r) => r.n === n);
    if (sample) dot(c, { x, y: Y(sample[key]) }, 5, "#fff");
  }
}
