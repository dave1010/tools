import { colors, climate, cols, rows, clamp } from "./world.js";
const size = 24;
const noise = (n) => Math.abs(Math.sin(n * 78.233) * 43758.5453) % 1;
const lerp = (a, b, t) => a.map((x, i) => Math.round(x * (1 - t) + b[i] * t));
const rgb = (a) => "rgb(" + a.join(",") + ")";
function ellipse(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
  c.fill();
}
function poly(c, color, ...p) {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
const ground = document.createElement("canvas");
ground.width = cols * size;
ground.height = rows * size;
let day = -1,
  site = null;
export function invalidate() {
  day = -1;
}
function terrain(w) {
  day = w.day;
  site = w;
  const c = ground.getContext("2d");
  const { season, temp } = climate(w);
  const snow = clamp(-temp / 10, 0, 0.85);
  const lush = [
    [138, 188, 92],
    [127, 175, 77],
    [184, 162, 72],
    [126, 154, 119],
  ][season];
  const palette = [];
  const earth = [193, 157, 92];
  for (let i = 0; i < w.terrain.length; i++) {
    const type = w.terrain[i];
    const shade = noise(i + 37);
    let color = lerp(earth, lush, w.plants[i]);
    if (type === 2) color = lerp(color, [37, 96, 61], 0.58);
    if (type === 0)
      color = lerp(
        [65, 143, 157],
        [81, 184, 185],
        0.5 + 0.2 * Math.cos(i * 0.29),
      );
    color = lerp(color, [229, 237, 221], snow);
    palette.push(rgb(color.map((v) => Math.round(v + shade * 10 - 5))));
    c.fillStyle = palette[i];
    c.fillRect((i % cols) * size, Math.floor(i / cols) * size, size, size);
  }
  for (let i = 0; i < w.terrain.length; i++) {
    const x = ((i % cols) + 0.5) * size,
      y = (Math.floor(i / cols) + 0.5) * size;
    const type = w.terrain[i];
    if (!type) continue;
    // Rounded edges and a band of wet sand soften the grid along the banks.
    for (const d of [-1, 1, cols, -cols]) {
      if (
        w.terrain[i + d] !== 0 ||
        (Math.floor(i / cols) !== Math.floor((i + d) / cols) &&
          Math.abs(d) === 1)
      )
        continue;
      const dx = d % cols,
        dy = Math.trunc(d / cols);
      ellipse(c, x + dx * 5, y + dy * 5, 16, 16, "#bde6ce91");
      ellipse(c, x + dx * 3, y + dy * 3, 15, 15, "#ead398");
    }
    ellipse(c, x, y, 14, 14, palette[i]);
    for (let j = 0; j < 6; j++) {
      const a = x - 11 + noise(i * 47 + j) * 22,
        b = y - 11 + noise(27 + i * 23 + j) * 22;
      ellipse(c, a, b, 2, 1, "#2f521929");
      if (w.plants[i] > 0.3)
        poly(
          c,
          j % 2 ? "#f1fabc80" : "#38612272",
          a,
          b,
          a - 2,
          b - 4,
          a + 1,
          b - 2,
          a + 3,
          b - 5,
          a + 2,
          b,
        );
      if (j === 0 && noise(i + 3) > 0.79 && season !== 3 && w.plants[i] > 0.6) {
        ellipse(c, a, b - 3, 2.2, 2.2, i % 2 ? "#ffe791" : "#fff5e2");
        ellipse(c, a, b - 3, 1, 1, "#ea8f20");
      }
    }
  }
  for (let i = 0; i < w.terrain.length; i++) {
    if (w.terrain[i] !== 2 || noise(i + 20) < 0.27) continue;
    const x = ((i % cols) + 0.5) * size + noise(i + 182) * 9 - 4,
      y = (Math.floor(i / cols) + 0.78) * size;
    const h = 21 + noise(i + 46) * 18;
    ellipse(c, x + 5, y, 15, 6, "#153b3347");
    c.fillStyle = "#715032";
    c.fillRect(x - 2, y - 13, 4, 13);
    if (noise(i + 12) > 0.55) {
      for (let j = 0; j < 3; j++) {
        const b = y - 4 - (j * (h - 17)) / 2,
          t = b - 18 + j;
        poly(
          c,
          ["#185043", "#22634a", "#267652"][j],
          x - 13 + j * 2,
          b,
          x,
          t,
          x + 13 - j * 2,
          b,
        );
        poly(
          c,
          snow > 0.2 ? "#c3dfc9" : "#509659",
          x - 12 + j * 2,
          b - 1,
          x,
          t,
          x,
          b - 5,
        );
      }
    } else {
      const t = y - h * 0.61;
      ellipse(c, x, t, 15, 15, season === 2 ? "#ad6638" : "#245b40");
      ellipse(c, x - 1, t - 4, 14, 12, season === 2 ? "#d58643" : "#398147");
      ellipse(
        c,
        x - 6,
        t - 9,
        8,
        7,
        snow > 0.2 ? "#c5ddc7" : season === 2 ? "#efb94c" : "#6ba94f",
      );
      ellipse(c, x + 5, t - 6, 5, 4, "#ffffff24");
    }
  }
}
function critter(c, w, a, t, chosen) {
  const s = w.species[a.species],
    fox = s.hunter;
  const x = a.x * size,
    y = a.y * size;
  const color = colors[a.species],
    outline = "#382f2a";
  c.save();
  c.translate(x, y);
  if (chosen) {
    c.strokeStyle = "#fffb86";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 20, 0, 2 * Math.PI);
    c.stroke();
    c.strokeStyle = "#fff9";
    c.setLineDash([4, 5]);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, a.sight * size, 0, 2 * Math.PI);
    c.stroke();
  }
  const hop = Math.sin(t * 0.012 + a.id * 13);
  const scale = (fox ? 1.25 : 1) * (a.age < 12 ? 0.73 : 1);
  c.scale(Math.cos(a.angle) > 0 ? scale : -scale, scale);
  ellipse(c, 1, 6, 10, 4, "#17381f60");
  c.translate(0, -Math.abs(hop) * 2);
  if (fox) {
    poly(c, outline, -5, 0, -11, -5, -18, -5, -14, 2, -7, 5);
    poly(c, color, -5, 1, -11, -4, -16, -4, -13, 2, -7, 4);
    poly(c, "#fff0d4", -13, -4, -17, -4, -14, 0);
  } else ellipse(c, -7, -0.5, 3, 3, "#fffae7");
  ellipse(c, -1, 1, 8, 5.7, outline);
  ellipse(c, -1, 0.5, 7, 5, color);
  for (const k of [-1, 1]) {
    const u = 4 + k * 2;
    poly(c, outline, u - 2, -4, u - 3, fox ? -11 : -15, u + 2, -6, u + 2, -3);
    if (!fox) poly(c, color, u - 1, -4, u - 2, -13, u + 1, -5);
    ellipse(c, k * 4 + hop * k, 5, 2.5, 1.7, outline);
  }
  ellipse(c, 5, -2, 5.8, 5.2, outline);
  ellipse(c, 5, -2, 4.9, 4.4, color);
  ellipse(c, 8, 0, 3, 2, "#fff3dc");
  ellipse(c, 10, 0.1, 1.2, 1, outline);
  ellipse(c, 7, -3, 1.2, 1.5, "#152121");
  c.restore();
}
export function draw(canvas, w, t, chosen, hover, brush, previous, mix) {
  const c = canvas.getContext("2d");
  if (day !== w.day || site !== w) terrain(w);
  c.drawImage(ground, 0, 0);
  const { temp, rain } = climate(w);
  for (let i = 0; i < w.terrain.length; i++)
    if (w.terrain[i] === 0) {
      const x = ((i % cols) + 0.5) * size,
        y = (Math.floor(i / cols) + 0.5) * size;
      ellipse(
        c,
        x + 3 * Math.sin(t * 0.001 + i),
        y,
        5 + 2 * Math.cos(t * 0.002 + i),
        1,
        "#c6f4eea0",
      );
    }
  for (const a of w.animals) {
    const old = previous.get(a.id);
    const pos =
      old && mix < 1
        ? {
            ...a,
            x: a.x * mix + old[0] * (1 - mix),
            y: a.y * mix + old[1] * (1 - mix),
          }
        : a;
    critter(c, w, pos, t, a.id === chosen);
  }
  if (rain > 1.2 || (temp < 0 && rain > 0.3)) {
    for (let i = 0; i < 125; i++) {
      const x = noise(i + 72) * canvas.width,
        y =
          (t * (temp < 0 ? 0.03 : 0.4) + noise(i + 22) * canvas.height) %
          canvas.height;
      ellipse(c, x, y, temp < 0 ? 2 : 0.8, temp < 0 ? 2 : 6, "#f7fcffe0");
    }
  }
  if (hover && brush !== -1) {
    c.strokeStyle = "#fff";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(
      hover[0] * size,
      hover[1] * size,
      brush === 4 ? 16 : 48,
      0,
      2 * Math.PI,
    );
    c.stroke();
  }
}
export function chart(canvas, w) {
  const width = (canvas.width = canvas.clientWidth * 2),
    height = (canvas.height = canvas.clientHeight * 2);
  const c = canvas.getContext("2d");
  const points = w.history;
  const max = Math.max(100, ...points.map((h) => Math.max(...h.counts)));
  c.strokeStyle = "#d7e2dd";
  c.font = "20px system-ui";
  for (let i = 0; i <= 2; i++) {
    const y = 18 + (i * (height - 34)) / 2;
    c.beginPath();
    c.moveTo(52, y);
    c.lineTo(width, y);
    c.stroke();
    c.fillStyle = "#5c7068";
    c.fillText(Math.round((max * (2 - i)) / 2), 0, y + 6);
  }
  for (let i = -1; i < w.species.length; i++) {
    c.strokeStyle = i < 0 ? "#488344" : i === 0 ? "#ad782e" : colors[i];
    c.lineWidth = 4;
    c.setLineDash(i < 0 ? [8, 6] : []);
    c.beginPath();
    points.forEach((h, j) =>
      c.lineTo(
        52 + ((width - 54) * j) / Math.max(20, points.length - 1),
        height -
          16 -
          ((i < 0 ? h.grass : h.counts[i] || 0) * (height - 34)) / max,
      ),
    );
    c.stroke();
    const val = i < 0 ? points.at(-1).grass : points.at(-1).counts[i] || 0;
    ellipse(
      c,
      52 +
        ((width - 54) * (points.length - 1)) / Math.max(20, points.length - 1),
      height - 16 - (val * (height - 34)) / max,
      6,
      6,
      c.strokeStyle,
    );
  }
}
