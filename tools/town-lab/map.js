import { empty, inside, index, center, N } from "./model.js";
const rad = Math.PI / 180;
const more = "https://morebus.arcticapi.com";
async function request(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(16000) });
  if (!res.ok) throw Error("Service unavailable");
  return res;
}
const json = async (url) => (await request(url)).json();
export async function places(query) {
  const numbers = query.split(",").map((v) => (v.trim() ? Number(v) : NaN));
  if (numbers.length === 2 && numbers.every(Number.isFinite))
    return [[query, ...numbers]];
  try {
    const result = await json(
      "https://photon.komoot.io/api/?limit=5&q=" + encodeURIComponent(query),
    );
    return result.features.map(({ properties: p, geometry: g }) => [
      [...new Set([p.name, p.city, p.state, p.country].filter(Boolean))].join(
        ", ",
      ),
      g.coordinates[1],
      g.coordinates[0],
    ]);
  } catch {
    // Some Photon responses omit CORS headers on hosted previews.
    const { results = [] } = await json(
      "https://geocoding-api.open-meteo.com/v1/search?count=5&name=" +
        encodeURIComponent(query),
    );
    return results.map((p) => [
      [...new Set([p.name, p.admin1, p.country].filter(Boolean))].join(", "),
      p.latitude,
      p.longitude,
    ]);
  }
}
export function projection(lat, lon) {
  const n = 8192,
    scale = (40075016.686 * Math.cos(lat * rad)) / n / 100;
  const x = (a) => (n * (1 + a / 180)) / 2,
    y = (b) => (n * (1 - Math.asinh(Math.tan(b * rad)) / Math.PI)) / 2;
  const cx = x(lon),
    cy = y(lat);
  const local = (a, b) => [N / 2 + (a - cx) * scale, N / 2 + (b - cy) * scale];
  return { cx, cy, scale, local, point: ([a, b]) => local(x(a), y(b)) };
}
function contains([x, y], ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
}
export async function town([name, lat, lon]) {
  if (!(Math.abs(lat) <= 75 && Math.abs(lon) < 179.9))
    throw Error(
      "Choose a location between 75° S and 75° N away from the date line.",
    );
  const [{ VectorTile }, { default: Pbf }, source] = await Promise.all([
    import("https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.4/+esm"),
    import("https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm"),
    json("https://tiles.openfreemap.org/planet"),
  ]);
  const m = empty(name, [lat, lon]);
  const { cx, cy, local, scale } = projection(lat, lon),
    edge = N / 2 / scale;
  async function tile(x, y) {
    const url = source.tiles[0]
      .replace("{z}", 13)
      .replace("{x}", x)
      .replace("{y}", y);
    if (!url.startsWith("https://tiles.openfreemap.org/"))
      throw Error("Unexpected tile source");
    const { layers } = new VectorTile(
      new Pbf(await (await request(url)).arrayBuffer()),
    );
    const zones = [],
      streets = [];
    for (const key of ["landuse", "park", "water", "transportation"]) {
      const layer = layers[key];
      if (!layer) continue;
      for (let i = 0; i < layer.length; i++) {
        const f = layer.feature(i),
          kind = f.properties.class;
        const zone =
          key === "water"
            ? "water"
            : key === "park" ||
                [
                  "grass",
                  "wood",
                  "recreation_ground",
                  "cemetery",
                  "forest",
                ].includes(kind)
              ? "park"
              : ["commercial", "industrial", "retail"].includes(kind)
                ? "work"
                : kind === "residential"
                  ? "home"
                  : kind === "school"
                    ? "school"
                    : null;
        if (
          key === "transportation"
            ? f.type !== 2 ||
              ![
                "motorway",
                "trunk",
                "primary",
                "secondary",
                "tertiary",
                "minor",
                "service",
                "residential",
              ].includes(kind)
            : !zone || f.type !== 3
        )
          continue;
        const rings = f
          .loadGeometry()
          .map((line) =>
            line.map((p) => local(x + p.x / f.extent, y + p.y / f.extent)),
          );
        if (key === "transportation") {
          for (const line of rings) {
            let connected = false;
            for (let j = 1; j < line.length; j++) {
              const [a, b] = line[j - 1],
                [c, d] = line[j];
              if (
                Math.max(a, c) < 0 ||
                Math.max(b, d) < 0 ||
                Math.min(a, c) > N ||
                Math.min(b, d) > N
              ) {
                connected = false;
                continue;
              }
              if (!connected)
                streets.push([
                  [a, b],
                  [c, d],
                ]);
              else streets.at(-1).push([c, d]);
              connected = true;
            }
          }
        } else zones.push({ zone, rings });
      }
    }
    return { zones, streets };
  }
  const jobs = [];
  for (let x = Math.floor(cx - edge); x <= cx + edge; x++)
    for (let y = Math.floor(cy - edge); y <= cy + edge; y++)
      jobs.push(tile(x, y));
  const tiles = await Promise.all(jobs);
  const priority = ["land", "home", "work", "park", "school", "water"];
  for (const { zones, streets } of tiles) {
    for (const { zone, rings } of zones) {
      const flat = rings.flat();
      let left = N,
        right = 0,
        top = N,
        bottom = 0;
      for (const [x, y] of flat) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      for (
        let y = Math.max(0, Math.floor(top));
        y <= Math.min(N - 1, bottom);
        y++
      )
        for (
          let x = Math.max(0, Math.floor(left));
          x <= Math.min(N - 1, right);
          x++
        ) {
          const i = index(x, y),
            c = m.cells[i];
          if (
            priority.indexOf(c.zone) < priority.indexOf(zone) &&
            rings.reduce((hit, r) => hit !== contains(center(i), r), false)
          )
            c.zone = zone;
        }
    }
    for (const line of streets) {
      m.streets.push(line);
      for (let j = 1; j < line.length; j++) {
        const [a, b] = line[j - 1],
          [c, d] = line[j];
        const steps = Math.ceil(Math.hypot(c - a, d - b) * 6) || 1;
        let prev = -1;
        for (let k = 0; k <= steps; k++) {
          const i = index(a + ((c - a) * k) / steps, b + ((d - b) * k) / steps);
          if (i >= 0) {
            m.cells[i].road = true;
            if (prev >= 0 && Math.abs(i - prev) > 1 && Math.abs(i - prev) !== N)
              m.cells[Math.floor(i / N) * N + (prev % N)].road = true;
          }
          prev = i;
        }
      }
    }
  }
  if (!m.streets.length)
    throw Error("No roads found. Try a nearby town centre.");
  // Fill gaps in mapped land use with a repeatable mix of housing and businesses.
  for (const [i, c] of m.cells.entries()) {
    if (c.road && c.zone === "land" && i % 3 !== 0)
      c.zone = i % 5 === 0 ? "work" : "home";
    if (c.zone === "home") c.people = 20 + (i % 34);
  }
  return m;
}
export async function lines() {
  return (await json(more + "/network/lines"))._embedded[
    "transmodel:line"
  ].filter((l) => l.mode === "bus" && l._links.shapes && l._links.stops);
}
async function feed(link) {
  if (!link?.href?.startsWith("/network/")) throw Error("No feed");
  return json(more + link.href);
}
export async function vehicles(location, line) {
  const { point } = projection(...location);
  const data = await feed(line._links.vehicles);
  return data.features
    .map((f) => point(f.geometry.coordinates))
    .filter((p) => inside(...p));
}
export async function route(location, line) {
  const { point } = projection(...location);
  const [geo, places, fleet] = await Promise.all([
    feed(line._links.shapes),
    feed(line._links.stops),
    vehicles(location, line).catch(() => null),
  ]);
  const paths = [];
  for (const f of geo.features) {
    if (f.geometry.type !== "LineString") continue;
    let path = [];
    for (const coord of f.geometry.coordinates) {
      const p = point(coord);
      if (inside(...p)) path.push(p);
      else {
        if (path.length > 1) paths.push(path);
        path = [];
      }
    }
    if (path.length > 1) paths.push(path);
  }
  const stops = places._embedded["naptan:stop"]
    .map((s) => [...point(s.location.coordinates), s.commonName])
    .filter((p) => inside(...p));
  if (!stops.length && !paths.length)
    throw Error("That line misses this area. Try Bournemouth with m1.");
  return {
    id: line.id,
    name: line.name,
    paths,
    stops,
    fleet,
    updated: Date.now(),
  };
}
