import { sun, outline, shadows, covered } from "./sun.js";
const size = 160;
const canvas = new OffscreenCanvas(size, size);
const ctx = canvas.getContext("2d", { willReadFrequently: true });
// Probe uses exact geometric intersection, independent of heatmap resolution.
onmessage = ({ data: site }) => {
  const shapes = site.items.map((o) => ({ p: outline(o), h: o.h }));
  const rows = new Float32Array(size * size),
    year = Number(site.date.slice(0, 4));
  for (const period of ["day", "year"]) {
    rows.fill(0);
    const daily = period === "day",
      step = daily ? 15 : 30;
    let hours = 0,
      energy = 0,
      possible = 0;
    const samples = [];
    for (let m = 0; m < (daily ? 1 : 12); m++) {
      const days = daily ? 1 : new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
      const date = daily
        ? site.date
        : new Date(Date.UTC(year, m, 15)).toISOString().slice(0, 10);
      const weight = (days * step) / 60;
      for (let t = step / 2; t < 1440; t += step) {
        const s = sun(site, t, date);
        if (!s.lit) continue;
        possible += weight;
        if (!covered(shapes, site.probe, s, site.items[site.roof]?.h)) {
          samples.push(t);
          hours += weight;
          energy += s.up * 0.85 * weight;
        }
        const k = size / (site.radius * 2);
        ctx.setTransform(k, 0, 0, -k, size / 2, size / 2);
        ctx.clearRect(
          -site.radius,
          -site.radius,
          site.radius * 2,
          site.radius * 2,
        );
        shadows(ctx, shapes, s);
        const mask = ctx.getImageData(0, 0, size, size).data;
        for (let i = 0; i < rows.length; i++)
          if (mask[i * 4 + 3] < 128) rows[i] += weight;
      }
    }
    postMessage({ period, rows, size, hours, energy, possible, samples });
  }
};
