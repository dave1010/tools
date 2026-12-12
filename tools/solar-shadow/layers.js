import { rad } from "./sun.js";
import { photo } from "../workbench.js";

// OpenMapTiles centre lines are in the same tile frame as the building footprints.
const widths = {
  motorway: 13,
  trunk: 11,
  primary: 10,
  secondary: 9,
  tertiary: 8,
  minor: 6,
  service: 3,
  track: 2,
  path: 1.5,
  rail: 3,
  transit: 3,
};
export function streets(layers, x, y, cx, cy, metres) {
  const result = [];
  for (const key of ["transportation", "transportation_name"]) {
    const layer = layers[key];
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i),
        props = f.properties;
      if (f.type !== 2 || props.brunnel === "tunnel") continue;
      const label = key === "transportation_name";
      const name = label
        ? String(props.name || props.ref || "").slice(0, 90)
        : "";
      if (label && !name) continue;
      for (const points of f.loadGeometry()) {
        // Keep only segments intersecting the study window, including long straight roads.
        let line;
        for (let j = 1; j < points.length; j++) {
          const pair = [points[j - 1], points[j]].map((p) => [
            Math.round((x + p.x / f.extent - cx) * metres * 100) / 100,
            Math.round((cy - y - p.y / f.extent) * metres * 100) / 100,
          ]);
          if (
            [0, 1].some(
              (k) =>
                pair.every((p) => p[k] < -115) || pair.every((p) => p[k] > 115),
            )
          ) {
            line = null;
            continue;
          }
          if (!line) {
            line = { points: [pair[0]], width: widths[props.class] || 5, name };
            result.push(line);
          }
          line.points.push(pair[1]);
        }
      }
    }
  }
  return result;
}

export function drawGround(ctx, site, heat) {
  const r = site.radius;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-r, -r, 2 * r, 2 * r);
  ctx.clip();
  const image = site.overlay;
  if (image && !heat) {
    ctx.save();
    ctx.translate(image.x, image.y);
    ctx.rotate(-image.angle * rad);
    ctx.scale(1, -1);
    const h = (image.width * image.canvas.height) / image.canvas.width;
    ctx.globalAlpha = image.opacity / 100;
    ctx.drawImage(image.canvas, -image.width / 2, -h / 2, image.width, h);
    ctx.restore();
  }
  if (site.streets !== false) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = heat ? 0.43 : image ? 0.6 : 1;
    for (const casing of [true, false])
      for (const road of site.roads || []) {
        if (road.name) continue;
        ctx.beginPath();
        for (const p of road.points) ctx.lineTo(...p);
        ctx.lineWidth = road.width + (casing ? 0.8 : 0);
        ctx.strokeStyle = casing
          ? "#879596"
          : road.width >= 8
            ? "#ffe3a1"
            : "#f8f7ed";
        ctx.stroke();
      }
  }
  ctx.restore();
}

export function roadLabels(ctx, site, project) {
  if (site.streets === false) return;
  const names = new Map(),
    placed = [];
  for (const road of site.roads || []) {
    if (!road.name) continue;
    for (let i = 1; i < road.points.length; i++) {
      const [x, y] = road.points[i - 1],
        [a, b] = road.points[i];
      const t = Math.min(
        0.85,
        Math.max(
          0.15,
          -(x * (a - x) + y * (b - y)) / ((a - x) ** 2 + (b - y) ** 2 || 1),
        ),
      );
      const u = x + t * (a - x),
        v = y + t * (b - y);
      const d = Math.hypot(u, v);
      if (
        Math.max(Math.abs(u), Math.abs(v)) > site.radius ||
        names.get(road.name)?.d <= d
      )
        continue;
      const [x1, y1] = project(x, y),
        [x2, y2] = project(a, b);
      const angle = Math.atan2(y2 - y1, x2 - x1);
      names.set(road.name, {
        p: project(u, v),
        d,
        angle: Math.abs(angle) > Math.PI / 2 ? angle + Math.PI : angle,
      });
    }
  }
  ctx.save();
  ctx.font = "600 11px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#fffffff2";
  ctx.fillStyle = "#34434c";
  for (const [
    name,
    {
      p: [x, y],
      angle,
    },
  ] of [...names].sort((a, b) => a[1].d - b[1].d)) {
    const size = Math.min(145, ctx.measureText(name).width);
    const w = 8 + (Math.abs(Math.cos(angle)) * size) / 2,
      h = 8 + (Math.abs(Math.sin(angle)) * size) / 2;
    if (
      x < w ||
      x > ctx.canvas.clientWidth - w ||
      y < h + 8 ||
      y > ctx.canvas.clientHeight - h - 8 ||
      placed.some(
        (box) =>
          Math.abs(box.x - x) < w + box.w && Math.abs(box.y - y) < h + box.h,
      )
    )
      continue;
    placed.push({ x, y, w, h });
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeText(name, 0, 0, 145);
    ctx.fillText(name, 0, 0, 145);
    ctx.restore();
  }
  ctx.restore();
}

export function usCoverage({ lat, lon, demo }) {
  return !demo && lat >= 24 && lat <= 50 && lon >= -125 && lon <= -66;
}
export async function aerial(site) {
  const { lat, lon, radius } = site;
  const n = 2 ** 16,
    x = ((1 + lon / 180) * n) / 2,
    y = ((1 - Math.asinh(Math.tan(lat * rad)) / Math.PI) * n) / 2;
  const metres = (40075016.686 * Math.cos(lat * rad)) / n;
  const margin = radius / metres;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(2 * margin * 256);
  const ctx = canvas.getContext("2d");
  const k = canvas.width / (margin * 2);
  async function tile(i, j) {
    const url =
      "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/16/" +
      j +
      "/" +
      i;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw Error("No imagery");
    const bmp = await createImageBitmap(await res.blob());
    ctx.drawImage(bmp, (i - x + margin) * k, (j - y + margin) * k, k, k);
    bmp.close();
  }
  const jobs = [];
  for (let i = Math.floor(x - margin); i <= Math.floor(x + margin); i++)
    for (let j = Math.floor(y - margin); j <= Math.floor(y + margin); j++)
      jobs.push(tile(i, j));
  await Promise.all(jobs);
  return canvas;
}

export function savedSite(site) {
  if (!site.overlay) return site;
  const { canvas, ...settings } = site.overlay;
  return {
    ...site,
    overlay: { ...settings, data: canvas.toDataURL("image/jpeg", 0.92) },
  };
}
export async function readLayers(site) {
  if (site.streets !== undefined && typeof site.streets !== "boolean")
    throw Error();
  if (
    site.roads !== undefined &&
    !(
      Array.isArray(site.roads) &&
      site.roads.length <= 3000 &&
      site.roads.every(
        (line) =>
          typeof line.name === "string" &&
          line.name.length <= 90 &&
          Number.isFinite(line.width) &&
          line.width > 0 &&
          line.width <= 20 &&
          Array.isArray(line.points) &&
          line.points.every(
            (p) =>
              Array.isArray(p) &&
              p.length === 2 &&
              p.every((v) => Number.isFinite(v) && Math.abs(v) < 10000),
          ),
      )
    )
  )
    throw Error();
  const o = site.overlay;
  if (!o) return;
  if (
    ![o.x, o.y, o.angle, o.width, o.opacity].every(Number.isFinite) ||
    o.width < 1 ||
    o.width > 10000 ||
    Math.abs(o.angle) > 180 ||
    o.opacity < 0 ||
    o.opacity > 100 ||
    typeof o.data !== "string" ||
    !o.data.startsWith("data:image/jpeg;base64,")
  )
    throw Error();
  o.canvas = await photo(await (await fetch(o.data)).blob(), 2048);
  delete o.data;
}
