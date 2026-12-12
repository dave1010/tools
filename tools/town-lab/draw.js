import { N, center, clamp } from "./model.js";
export const colors = {
  inspect: "#82bdca",
  home: "#e6a653",
  work: "#8d89c5",
  park: "#65b77a",
  school: "#e67265",
  road: "#879397",
  stop: "#1561b3",
  closed: "#c94140",
  clear: "#d4d9ca",
};
export const names = {
  inspect: "Inspect",
  home: "Homes",
  work: "Jobs",
  park: "Park",
  school: "School",
  road: "Road",
  stop: "Bus stop",
  closed: "Closure",
  clear: "Clear",
};
const tile = 1024 / N;
const base = document.createElement("canvas");
base.width = base.height = 1024;
const c = base.getContext("2d");
const path = (ctx, points, color, w) => {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x * tile, y * tile);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
};
function box(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
export function paint(m, s, layer) {
  const cells = m.cells;
  c.lineJoin = c.lineCap = "round";
  for (const [i, p] of cells.entries()) {
    const [u, v] = center(i),
      x = (u - 0.5) * tile,
      y = (v - 0.5) * tile;
    const color = colors[p.zone];
    box(
      x,
      y,
      tile,
      tile,
      p.zone === "water"
        ? "#96d2dc"
        : p.zone === "park"
          ? "#add7a0"
          : i % 3
            ? "#eeeada"
            : "#eae7d5",
    );
    if (p.zone === "park") {
      for (let k = 0; k < 4; k++) {
        const a = x + 6 + k * 6,
          b = y + 8 + ((i * 5 + k * 13) % 17);
        dot(c, a, b + 2, 6, "#418363");
        dot(c, a, b, 5, k % 2 ? "#63b57a" : "#82c775");
      }
    } else if (color) {
      const count =
        p.zone === "home"
          ? 1 + Math.floor(p.people / 24)
          : p.zone === "school"
            ? 1
            : 3;
      for (let j = 0; j < count; j++) {
        const a = x + 3 + (j % 2) * 14,
          b = y + 4 + Math.floor(j / 2) * 13,
          w = p.zone === "school" ? 24 : 11,
          h = p.zone === "school" ? 22 : 9;
        box(a + 2, b + 3, w, h, "#554e4340");
        box(a, b + 2, w, h, p.zone === "work" ? "#59557c" : "#ba7850");
        box(a, b, w, h, color);
        box(a + 1, b, w - 2, 3, "#ffffff62");
        if (p.zone === "school") {
          box(a + 10, b + 4, 4, 14, "white");
          box(a + 5, b + 9, 14, 4, "white");
        }
      }
    }
  }
  for (const width of [7, 4]) {
    const color = width === 7 ? "#adb3a7" : "#fffef5";
    if (m.streets.length) {
      // Clearing a road removes its original vector geometry inside that cell.
      c.save();
      c.beginPath();
      for (const [i, p] of cells.entries())
        if (p.road) {
          const [x, y] = center(i);
          c.rect((x - 0.5) * tile, (y - 0.5) * tile, tile, tile);
        }
      c.clip();
      for (const line of m.streets) path(c, line, color, width);
      c.restore();
    }
    for (const [i, p] of cells.entries())
      if (p.road && (!m.location || p.built)) {
        const [x, y] = center(i);
        dot(c, x * tile, y * tile, width, color);
        for (const j of [i - 1, i + 1, i - N, i + N])
          if (cells[j]?.road && Math.abs(center(j)[0] - x) <= 1)
            path(c, [[x, y], center(j)], color, width * 1.75);
      }
  }
  for (const [i, p] of cells.entries()) {
    const [u, v] = center(i),
      x = u * tile,
      y = v * tile;
    if (layer === "Traffic" && p.road)
      box(
        x - 16,
        y - 16,
        32,
        32,
        s.load[i] > 120
          ? "#d53b32b8"
          : s.load[i] > 65
            ? "#e79600a8"
            : "#209c7477",
      );
    if (layer === "Happiness" && p.zone === "home")
      box(
        x - 16,
        y - 16,
        32,
        32,
        "hsla(" + clamp(s.quality[i] - 0.45 * s.traffic) * 145 + ",75%,41%,.7)",
      );
    if (layer === "Bus access" && s.access[i])
      box(x - 16, y - 16, 32, 32, "#146ce55a");
    if (p.closed) {
      dot(c, x, y, 12, colors.closed);
      box(x - 8, y - 2, 16, 4, "white");
    }
    if (p.stop) {
      dot(c, x, y, 11, colors.stop);
      c.fillStyle = "white";
      c.font = "bold 15px system-ui";
      c.fillText("B", x - 5, y + 5);
    }
    c.strokeStyle = "#27443312";
    c.lineWidth = 1;
    c.strokeRect(x - 16, y - 16, 32, 32);
  }
  if (m.bus) {
    for (const line of m.bus.paths) path(c, line, "#184fa6", 6);
    for (const [x, y] of m.bus.stops) {
      dot(c, x * tile, y * tile, 6, "#184fa6");
      dot(c, x * tile, y * tile, 3, "white");
    }
  }
}
export function draw(ctx, m, s, time, hover) {
  ctx.drawImage(base, 0, 0);
  for (let i = 0; i < s.paths.length; i += Math.ceil(s.paths.length / 200)) {
    const route = s.paths[i];
    if (route.length < 2) continue;
    const t = (time / 480 + i * 2.37) % (route.length - 1);
    const [x, y] = center(route[Math.floor(t)]),
      [a, b] = center(route[Math.floor(t) + 1]);
    dot(
      ctx,
      (x + (a - x) * (t % 1)) * tile,
      (y + (b - y) * (t % 1)) * tile,
      3.6,
      "#31484a",
    );
  }
  for (const [x, y] of m.bus?.fleet || []) {
    dot(ctx, x * tile, y * tile, 14, "#173969");
    dot(ctx, x * tile, y * tile, 10, "#ffba48");
  }
  if (hover >= 0) {
    const [x, y] = center(hover);
    ctx.strokeStyle = "#103b3a";
    ctx.lineWidth = 3;
    ctx.strokeRect(x * tile - 16, y * tile - 16, 32, 32);
  }
}
