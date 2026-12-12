// Mapzen elevation tiles encode metres in the RGB channels of a Terrarium PNG.
// https://github.com/tilezen/joerd/blob/master/docs/formats.md
const tileSize = 256;
const radius = 2000;
const radians = Math.PI / 180;

async function heights(z, x, y, signal) {
  const count = 2 ** z;
  const col = (x + count) % count;
  const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${col}/${y}.png`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Elevation tile unavailable");
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
  });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = tileSize;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = ctx.getImageData(0, 0, tileSize, tileSize);
  const values = new Float32Array(tileSize * tileSize);
  for (let i = 0; i < values.length; i++) {
    const j = i * 4;
    values[i] = data[j] * 256 + data[j + 1] + data[j + 2] / 256 - 32768;
  }
  return values;
}

// East and north in local metres. Estimate the best-fitting ground plane from
// opposing samples on a circle, smoothing out single-pixel changes near the pin.
export function profile(sample, spacing) {
  let dx = 0,
    dy = 0;
  const elevation = sample(0, 0);
  const horizon = [];
  for (let azimuth = 0; azimuth < 360; azimuth++) {
    const east = Math.sin(azimuth * radians);
    const north = Math.cos(azimuth * radians);
    if (azimuth % 15 === 0) {
      const rise = sample(100 * east, 100 * north) - elevation;
      dx += (rise * east) / 1200;
      dy += (rise * north) / 1200;
    }
    let slope = 0;
    for (let d = 100; d <= radius; d += spacing) {
      const rise = sample(d * east, d * north) - elevation;
      slope = Math.max(slope, rise / d);
    }
    horizon.push(Math.atan(slope) / radians);
  }
  return { dx, dy, elevation, horizon };
}

export async function terrain(lat, lon) {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 85 ||
    Math.abs(lon) > 180
  ) {
    throw new Error("Outside elevation coverage");
  }
  // Pick a zoom with 18–36 metres per pixel, so even on a tile boundary
  // a 4 km wide window spans at most four tiles.
  const phi = lat * radians;
  const circumference = 40075016.686 * Math.cos(phi);
  const z = Math.floor(Math.log2(circumference / (18 * tileSize)));
  const width = tileSize * 2 ** z;
  const spacing = circumference / width;
  const x = width * (lon / 360 + 0.5) - 0.5;
  const y = (width * (1 - Math.asinh(Math.tan(phi)) / Math.PI)) / 2 - 0.5;
  const reach = radius / spacing + 1;
  const left = Math.floor((x - reach) / tileSize);
  const top = Math.floor((y - reach) / tileSize);
  const right = Math.floor((x + reach) / tileSize);
  const bottom = Math.floor((y + reach) / tileSize);
  const tiles = [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const jobs = [];
    for (let j = top; j <= bottom; j++) {
      for (let i = left; i <= right; i++)
        jobs.push(heights(z, i, j, controller.signal));
    }
    tiles.push(...(await Promise.all(jobs)));
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }

  function pixel(i, j) {
    const column = Math.floor(i / tileSize);
    const row = Math.floor(j / tileSize);
    const tile = tiles[(row - top) * (right - left + 1) + column - left];
    return tile[(j - row * tileSize) * tileSize + (i - column * tileSize)];
  }

  // Bilinear interpolation across tile edges. Mercator y increases southward.
  return profile((east, north) => {
    const u = x + east / spacing;
    const v = y - north / spacing;
    const i = Math.floor(u),
      j = Math.floor(v);
    const fx = u - i,
      fy = v - j;
    const a = pixel(i, j) * (1 - fx) + pixel(i + 1, j) * fx;
    const b = pixel(i, j + 1) * (1 - fx) + pixel(i + 1, j + 1) * fx;
    return a * (1 - fy) + b * fy;
  }, spacing);
}
