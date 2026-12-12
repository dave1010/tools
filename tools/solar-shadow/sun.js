export const rad = Math.PI / 180;
// NOAA fractional year approximation. Clock minutes are UTC, longitude positive east.
export function sun(site, minutes, date = site.date) {
  const year = Number(date.slice(0, 4));
  const day = (Date.parse(date) - Date.UTC(year, 0, 1)) / 86400000;
  const g =
    (2 * Math.PI * (day + minutes / 1440 - 0.5)) /
    ((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000);
  const { sin, cos } = Math;
  const eq =
    229.18 *
    (0.000075 +
      0.001868 * cos(g) -
      0.032077 * sin(g) -
      0.014615 * cos(2 * g) -
      0.040849 * sin(2 * g));
  const dec =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g);
  const H = ((minutes + eq) / 4 + site.lon - 180) * rad,
    lat = site.lat * rad;
  const east = -cos(dec) * sin(H);
  const north = cos(lat) * sin(dec) - sin(lat) * cos(dec) * cos(H);
  const up = sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(H);
  const az = (Math.atan2(east, north) / rad + 360) % 360;
  const alt = Math.atan2(up, Math.hypot(east, north)) / rad;
  const slope = up - east * site.dx - north * site.dy;
  const lit =
    slope > 0 && alt > Math.max(0, site.horizon?.[Math.round(az) % 360] || 0);
  return {
    east,
    north,
    up,
    alt,
    az,
    lit,
    sx: lit ? -east / slope : 0,
    sy: lit ? -north / slope : 0,
  };
}
export function outline(obj) {
  const c = Math.cos(obj.turn * rad),
    s = Math.sin(obj.turn * rad);
  return obj.points.map(([a, b]) => [
    obj.x + a * c - b * s,
    obj.y + a * s + b * c,
  ]);
}
// Fill each footprint and the swept edges, retaining concave corners.
export function shadows(ctx, shapes, sun) {
  for (const { p, h } of shapes) {
    const x = sun.sx * h,
      y = sun.sy * h;
    ctx.beginPath();
    for (const [a, b] of p) ctx.lineTo(a, b);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < p.length; i++) {
      const [a, b] = p[i],
        [u, v] = p[(i + 1) % p.length];

      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(u, v);
      ctx.lineTo(u + x, v + y);
      ctx.lineTo(a + x, b + y);
      ctx.fill();
    }
  }
}
// Find a point inside a possibly concave roof by intersecting it with
// a centre scanline and choosing the midpoint of the widest interval.
export function roofPoint(item) {
  const p = outline(item);
  const ys = p.map((v) => v[1]);
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const cross = [];
  p.forEach(([a, b], i) => {
    const [u, v] = p[(i + 1) % p.length];
    if (b > y != v > y) cross.push(a + ((u - a) * (y - b)) / (v - b));
  });
  cross.sort((a, b) => a - b);
  let longest = 0,
    x = item.x;
  for (let i = 1; i < cross.length; i += 2) {
    if (cross[i] - cross[i - 1] > longest) {
      longest = cross[i] - cross[i - 1];
      x = (cross[i] + cross[i - 1]) / 2;
    }
  }
  return [x, y];
}

export function covered(shapes, [x, y], s, z = 0) {
  for (const { p, h } of shapes) {
    if (h <= z) continue;
    const dx = -s.sx * (h - z),
      dy = -s.sy * (h - z);
    let inside = false;
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i],
        [bx, by] = p[(i + 1) % p.length];
      if (ay > y != by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay))
        inside = !inside;
      const u = bx - ax,
        v = by - ay,
        d = dx * v - dy * u;
      if (!d) continue;
      const t = ((ax - x) * v - (ay - y) * u) / d,
        r = ((ax - x) * dy - (ay - y) * dx) / d;
      if (t >= 0 && t <= 1 && r >= 0 && r <= 1) return true;
    }
    if (inside) return true;
  }
  return false;
}
