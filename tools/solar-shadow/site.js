import { streets } from "./layers.js";
import { rad } from "./sun.js";
export function shape(type, w, d) {
  if (type === "tree")
    return Array.from({ length: 14 }, (_, i) => [
      (Math.cos((i * Math.PI) / 7) * w) / 2,
      (Math.sin((i * Math.PI) / 7) * w) / 2,
    ]);
  return [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ].map(([a, b]) => [a / 2, b / 2]);
}
export function make(type, x, y, h, w, d, turn = 0) {
  return { type, x, y, h, w, d, turn, points: shape(type, w, d) };
}
export function demo() {
  const items = [];
  for (let x of [-25, -12, 2, 17, 31]) {
    items.push(make("block", x, -16, x === 2 ? 8 : 6, 9, 9));
    items.push(make("block", x, 23, 7, 10, 8));
  }
  for (let x of [-18, -5, 10, 24])
    items.push(make("fence", x, -3, 1.8, 0.25, 20));
  for (let [x, y, h] of [
    [-24, 8, 9],
    [-13, -2, 6],
    [-7, 9, 8],
    [6, 6, 6],
    [16, -4, 8],
    [25, 10, 10],
    [32, 3, 7],
    [-30, -12, 5],
  ])
    items.push(make("tree", x, y, h, h * 0.65, h * 0.65));
  return {
    name: "Garden study · Bristol",
    demo: true,
    roads: [
      {
        name: "Orchard Lane",
        points: [
          [-40, 14],
          [40, 14],
        ],
        width: 6,
      },
      {
        name: "Garden Close",
        points: [
          [-40, -29],
          [40, -29],
        ],
        width: 6,
      },
    ],
    lat: 51.45,
    lon: -2.59,
    dx: 0,
    dy: 0,
    items,
    probe: [1, 0],
    radius: 40,
    date: "2026-06-21",
    time: 990,
    area: 10,
  };
}
export async function json(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw Error("Request failed");
  return r.json();
}
export async function buildings(lat, lon) {
  const [{ VectorTile, classifyRings }, { default: Pbf }, data] =
    await Promise.all([
      import("https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.4/+esm"),
      import("https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm"),
      json("https://tiles.openfreemap.org/planet"),
    ]);
  const z = 14,
    n = 2 ** z,
    cx = (n * (1 + lon / 180)) / 2,
    cy = (n * (1 - Math.asinh(Math.tan(lat * rad)) / Math.PI)) / 2;
  const metres = (40075016.69 * Math.cos(lat * rad)) / n;
  const items = [],
    roads = [];
  async function tile(x, y) {
    const url = data.tiles[0]
      .replace("{z}", z)
      .replace("{x}", x)
      .replace("{y}", y);
    if (!url.startsWith("https://tiles.openfreemap.org/"))
      throw Error("Unknown tile source");
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw Error("Tile fetch failed");
    const { layers } = new VectorTile(new Pbf(await r.arrayBuffer()));
    roads.push(...streets(layers, x, y, cx, cy, metres));
    const layer = layers.building;
    if (!layer) return;
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i),
        e = f.extent;
      if (f.properties.hide_3d || f.type !== 3) continue;
      for (const [ring] of classifyRings(f.loadGeometry())) {
        ring.pop();
        if (ring.length < 3 || ring.length > 2000) continue;
        const pts = ring.map((p) => [
          (x + p.x / e - cx) * metres,
          (cy - y - p.y / e) * metres,
        ]);
        const [a, b] = [0, 1].map(
          (k) => pts.reduce((sum, p) => sum + p[k], 0) / pts.length,
        );
        if (
          Math.abs(a) > 125 ||
          Math.abs(b) > 125 ||
          Math.floor(cx + a / metres) !== x ||
          Math.floor(cy - b / metres) !== y
        )
          continue;
        const h = Math.min(
          900,
          Math.max(1, Number(f.properties.render_height) || 6),
        );
        items.push({
          type: "building",
          x: a,
          y: b,
          h,
          turn: 0,
          points: pts.map(([u, v]) => [u - a, v - b]),
        });
      }
    }
  }
  const jobs = [];
  for (
    let x = Math.floor(cx - 125 / metres);
    x <= Math.floor(cx + 125 / metres);
    x++
  )
    for (
      let y = Math.floor(cy - 125 / metres);
      y <= Math.floor(cy + 125 / metres);
      y++
    )
      jobs.push(tile(x, y));
  await Promise.all(jobs);
  return {
    roads: roads.slice(0, 3000),
    items: items
      .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
      .slice(0, 180),
  };
}
