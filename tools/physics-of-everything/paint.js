import {
  W,
  H,
  N,
  colors,
  STONE,
  WATER,
  FIRE,
  STEAM,
  LAVA,
  LEAF,
  FLOWER,
  GLASS,
  ICE,
  OIL,
  SPRING,
} from "./engine.js";
const rgb = colors.map((c) =>
  c
    .slice(1)
    .match(/../g)
    .map((s) => parseInt(s, 16)),
);
function layer() {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  return canvas.getContext("2d", { willReadFrequently: true });
}
const stars = layer(),
  light = layer(),
  pixels = layer();
const data = pixels.createImageData(W, H),
  glow = light.createImageData(W, H);
const hash = (i) => ((Math.imul(i ^ 0xaa19, 1566083941) >>> 4) % 997) / 997;
export function sky(id) {
  const gradient = stars.createLinearGradient(0, 0, 0, H);
  const themes = [
    ["#0a1337", "#35377c", "#e88799"],
    ["#1a1435", "#8c3150", "#f96735"],
    ["#0a2347", "#23708f", "#aef5ed"],
    ["#31185e", "#af5591", "#efa165"],
    ["#0e1135", "#321c62", "#7659d2"],
    ["#271324", "#593558", "#f68049"],
    ["#081126", "#112344", "#273957"],
  ];
  const [a, b, c] = themes[id];
  gradient.addColorStop(0, a);
  gradient.addColorStop(0.58, b);
  gradient.addColorStop(1, c);
  stars.fillStyle = gradient;
  stars.fillRect(0, 0, W, H);
  for (let i = 0; i < 185; i++) {
    stars.fillStyle = i % 6 ? "#b3c5ff9c" : "white";
    const x = (hash(i * 83) * W) | 0,
      y = (hash(i * 131) * 96) | 0;
    stars.fillRect(x, y, 1, 1);
    if (i % 30 === 0) {
      stars.fillStyle = "#b3c5ff55";
      stars.fillRect(x - 1, y, 3, 1);
      stars.fillRect(x, y - 1, 1, 3);
    }
  }
  if (id === 6) return;
  const mx = 136,
    my = 27;
  const moon = stars.createRadialGradient(mx, my, 8, mx, my, 35);
  moon.addColorStop(0, "#fff3b747");
  moon.addColorStop(1, "#e9beff00");
  stars.fillStyle = moon;
  stars.fillRect(0, 0, W, H);
  for (let y = -12; y <= 12; y++)
    for (let x = -12; x <= 12; x++) {
      if (x * x + y * y <= 144) {
        stars.fillStyle = y > 4 ? "#ffd5b2" : "#fff0c9";
        stars.fillRect(mx + x, my + y, 1, 1);
      }
    }
  for (let k = 0; k < 3; k++) {
    stars.fillStyle = ["#3a33709e", "#222c57bb", "#101c3ad9"][k];
    for (let x = 0; x < W; x++) {
      const y =
        74 +
        k * 17 +
        12 * Math.sin(x / 22 + k * 2) +
        7 * Math.sin(x / 9 + id + k) +
        2 * Math.sin(x / 3) +
        hash(x + k) * 2;
      stars.fillRect(x, y | 0, 1, H);
    }
  }
}
export function paint(ctx, world) {
  const { ticks, cells, age } = world;
  const d = data.data,
    l = glow.data;
  l.fill(0);
  for (let i = 0; i < N; i++) {
    const t = cells[i],
      j = i * 4;
    if (!t) {
      d[j + 3] = 0;
      continue;
    }
    let [r, g, b] = rgb[t];
    const n = hash(i),
      motion = hash(i + (ticks >> 1) * 37);
    let shade = 0.85 + n * 0.23,
      alpha = 255,
      bloom = 0;
    if (t === WATER) {
      alpha = 206;
      shade =
        0.8 + 0.2 * Math.sin((i % W) / 6 + ticks * 0.09 + i / W) + n * 0.12;
      if (i < W || cells[i - W] !== t) {
        r = 115;
        g = 238;
        b = 255;
        shade = 1.04;
        bloom = 90;
      } else if (motion > 0.992) shade = 1.6;
    } else if (t === LAVA || t === FIRE) {
      g += motion * 95;
      b += motion * 25;
      r = 255;
      bloom = 245;
      shade = 0.95 + motion * 0.25;
    } else if (t === STEAM) {
      alpha = Math.max(45, 150 - age[i] * 0.7);
    } else if (t === STONE) {
      shade = 0.7 + n * 0.24 + 0.14 * Math.sin((i % W) * 0.7 + i / W);
      if (!cells[i - W]) shade = 1.38;
    } else if (t === LEAF) {
      shade = 0.73 + n * 0.45;
      if (!cells[i - W]) {
        r = 119;
        g = 248;
        b = 142;
        shade = 0.88 + n * 0.22;
      }
    } else if (t === FLOWER) {
      if (n > 0.6) {
        g = 216;
        b = 118;
      }
      bloom = 170;
    } else if (t === GLASS || t === ICE) {
      alpha = t === ICE ? 220 : 170;
      if (!cells[i - W] || n > 0.94) shade = 1.45;
    } else if (t === OIL) shade = 0.64 + n * 0.33;
    else if (t >= SPRING) {
      bloom = 245;
      shade = 1.05 + 0.25 * Math.sin(ticks * 0.14 + (i % W));
    }
    d[j] = r * shade;
    d[j + 1] = g * shade;
    d[j + 2] = b * shade;
    d[j + 3] = alpha;
    if (bloom) {
      l[j] = r;
      l[j + 1] = g;
      l[j + 2] = b;
      l[j + 3] = bloom;
    }
  }
  pixels.putImageData(data, 0, 0);
  light.putImageData(glow, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const layer of [stars, pixels])
    ctx.drawImage(layer.canvas, 0, 0, W * 4, H * 4);
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = 0.66;
  ctx.filter = "blur(11px)";
  ctx.drawImage(light.canvas, 0, 0, W * 4, H * 4);
  ctx.restore();
  // Mark the direction and strength of local gravity deviations.
  ctx.strokeStyle = "#dfd9ff80";
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  for (let y = 3; y < H; y += 5)
    for (let x = 3; x < W; x += 5) {
      const i = x + y * W,
        dx = world.pullX[i],
        dy = world.pullY[i],
        r = Math.hypot(dx, dy);
      if (r < 0.3) continue;
      const dot = (((ticks % 18) / 18 - 0.5) * 9) / r;
      const u = x * 4 + dx * dot,
        v = y * 4 + dy * dot;
      ctx.moveTo(u, v);
      ctx.lineTo(u + (dx * 6) / r, v + (dy * 6) / r);
    }
  ctx.stroke();
}
