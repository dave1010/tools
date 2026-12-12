// Positions use cells. One simulation step is one day.
export const cols = 44,
  rows = 26;
export const scenarios = [
  "Willow valley",
  "Predator island",
  "Long winter",
  "Rabbit boom",
];
export const names = ["Spring", "Summer", "Autumn", "Winter"];
export const colors = [
  "#f5e4bb",
  "#df643e",
  "#946ad3",
  "#2470bb",
  "#cf6192",
  "#dec227",
];
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
function rand(w) {
  w.seed = (Math.imul(1664525, w.seed) + 1013904223) >>> 0;
  return w.seed / 4294967296;
}
export function cell(x, y) {
  return Math.floor(x) + cols * Math.floor(y);
}
export function climate(w) {
  const year = w.day % 120;
  const season = Math.floor(year / 30);
  let temp = 12 + 15 * Math.sin(((year - 15) * Math.PI) / 60) + w.warming;
  const rain =
    w.drought > 0 ? 0 : w.rain * (0.8 + 0.2 * Math.cos((year * Math.PI) / 30));
  return { season, temp, rain, growth: clamp((temp + 7) / 23, 0.08, 1) * rain };
}
export function create(scenario = 0, seed = 2718) {
  const w = {
    day: 0,
    seed,
    scenario,
    terrain: [],
    plants: [],
    animals: [],
    archive: [],
    traits: [],
    births: 0,
    deaths: 0,
    kills: 0,
    next: 1,
    warming: scenario === 2 ? -10 : 0,
    rain: 1,
    mutation: 8,
    drought: 0,
    history: [],
    species: [
      {
        name: "Hare",
        hunter: false,
        speed: 1.25,
        sight: 4,
        fur: 0.55,
        fertility: 0.8,
      },
      {
        name: "Fox",
        hunter: true,
        speed: 1.55,
        sight: 6,
        fur: 0.75,
        fertility: 0.5,
      },
    ],
  };
  const phase = rand(w) * 3;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const edge = ((x - 22) / 20) ** 2 + ((y - 13) / 11) ** 2;
      const pond = ((x - 32) / 6) ** 2 + ((y - 8) / 3.8) ** 2;
      const water =
        scenario === 1
          ? edge > 1 + rand(w) * 0.2
          : pond < 1 + rand(w) * 0.35 ||
            Math.abs(x - 6 - 4 * Math.sin(y * 0.22 + phase)) < 1.25;
      const forest =
        Math.sin(x * 0.28 + phase) +
        Math.sin(y * 0.63 + x * 0.31) +
        Math.cos(y * 0.39);
      w.terrain.push(water ? 0 : forest + rand(w) > 0.0 + 1.9 ? 2 : 1);
      w.plants.push(water ? 0 : rand(w) * 0.6 + 0.4);
    }
  release(w, 0, scenario === 3 ? 190 : 74);
  release(w, 1, scenario === 1 ? 17 : scenario === 3 ? 0 : 10);
  record(w);
  return w;
}
export function release(w, index, count, point) {
  const s = w.species[index];
  let created = 0;
  for (let j = 0; j < count && w.animals.length < 400; j++) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const x = point ? point[0] + (rand(w) - 0.5) * 1.5 : rand(w) * cols;
      const y = point ? point[1] + (rand(w) - 0.5) * 1.5 : rand(w) * rows;
      if (x < 0 || y < 0 || x >= cols || y >= rows || !w.terrain[cell(x, y)])
        continue;
      w.animals.push({
        id: w.next++,
        species: index,
        parent: 0,
        generation: 1,
        x,
        y,
        age: Math.floor(rand(w) * 24),
        energy: 64 + 20 * rand(w),
        angle: rand(w) * Math.PI * 2,
        speed: s.speed,
        sight: s.sight,
        fur: s.fur,
        fertility: s.fertility,
        brain: [1, 1.5, 0.3, 0.35],
      });
      created++;
      break;
    }
  }
  return created;
}
function offspring(w, p) {
  const mutate = (n, a, b) =>
    clamp(n + (rand(w) - 0.5) * w.mutation * 0.02 * (b - a), a, b);
  w.births++;
  p.energy -= 46;
  return {
    ...p,
    id: w.next++,
    parent: p.id,
    generation: p.generation + 1,
    energy: 44,
    age: 0,
    speed: mutate(p.speed, 0.5, 2.5),
    sight: mutate(p.sight, 1, 9),
    fur: mutate(p.fur, 0, 1),
    fertility: mutate(p.fertility, 0.1, 1),
    brain: p.brain.map((value) => mutate(value, 0, 2)),
  };
}
function distance(a, b) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}
function move(w, a, hunter) {
  let nearest = null,
    best = a.sight ** 2;
  for (const b of w.animals) {
    if (hunter === w.species[b.species].hunter || b.energy <= 0) continue;
    const d = distance(a, b);
    if (d < best) {
      best = d;
      nearest = b;
    }
  }
  const angle = nearest
    ? Math.atan2(nearest.y - a.y, nearest.x - a.x)
    : a.angle;
  // A shared linear policy evaluates eight candidate directions. The four
  // inherited weights control food seeking, flight, persistence and cover.
  let max = -Infinity,
    nx = a.x,
    ny = a.y,
    heading = a.angle;
  const speed = a.speed * 0.43 * (hunter && nearest ? 1.2 : 0.85);
  const [food, fear, inertia, cover] = a.brain;
  for (let i = 0; i < 8; i++) {
    const turn = angle + (i * Math.PI) / 4 + (rand(w) - 0.5) * 0.32;
    const x = a.x + speed * Math.cos(turn),
      y = a.y + speed * Math.sin(turn);
    if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
    const j = cell(x, y);
    if (!w.terrain[j] || !w.terrain[cell((a.x + x) / 2, (a.y + y) / 2)])
      continue;
    const dot = Math.cos(turn - angle);
    const forest = w.terrain[j] === 2;
    const gain = hunter
      ? nearest
        ? dot * food
        : 0
      : w.plants[j] * food + (nearest ? -fear * dot + (forest ? cover : 0) : 0);
    const score =
      Math.tanh(gain + inertia * Math.cos(turn - a.angle)) + 0.25 * rand(w);
    if (score > max) {
      max = score;
      nx = x;
      ny = y;
      heading = turn;
    }
  }
  a.x = nx;
  a.y = ny;
  a.angle = heading;
  const location = cell(nx, ny);
  if (hunter) {
    if (
      nearest &&
      distance(a, nearest) < 0.8 &&
      a.energy < 92 &&
      rand(w) < (w.terrain[cell(nearest.x, nearest.y)] === 2 ? 0.26 : 0.68)
    ) {
      nearest.energy = 0;
      a.energy += 44;
      w.kills++;
    }
  } else {
    const bite = Math.min(w.plants[location], 0.19);
    w.plants[location] -= bite;
    a.energy += bite * 30;
  }
}
export function record(w) {
  const counts = w.species.map(() => 0);
  for (const a of w.animals) counts[a.species]++;
  w.history.push({
    day: w.day,
    counts,
    grass: Math.round(
      (100 * w.plants.reduce((a, b) => a + b, 0)) / w.terrain.length,
    ),
  });
  if (w.history.length > 480) w.history.shift();
}
export function step(w) {
  w.day++;
  const { temp, growth } = climate(w);
  if (w.drought) w.drought--;
  for (let i = 0; i < w.plants.length; i++) {
    if (!w.terrain[i]) continue;
    w.plants[i] = clamp(
      w.plants[i] + growth * (w.terrain[i] === 2 ? 0.009 : 0.017) - 0.002,
      0,
      1,
    );
  }
  const young = [];
  // Alternate first mover by rotating the queue, reducing ordering bias.
  if (w.animals.length) w.animals.push(w.animals.shift());
  for (const a of w.animals) {
    if (a.energy <= 0) continue;
    const hunter = w.species[a.species].hunter;
    move(w, a, hunter);
    const mismatch = Math.max(0, Math.abs(temp + 24 * a.fur - 29) - 8);
    a.energy = Math.min(
      130,
      a.energy -
        (hunter ? 1.7 : 1.35) -
        a.speed ** 2 * 0.32 -
        a.sight * 0.12 -
        a.fertility * 0.45 -
        mismatch * 0.12,
    );
    a.age++;
    if (a.age > (hunter ? 164 : 110)) a.energy = 0;
    if (
      a.energy > 94 &&
      a.age > 15 &&
      rand(w) < a.fertility * 0.13 &&
      w.animals.length + young.length < 400
    ) {
      young.push(offspring(w, a));
    }
  }
  w.animals = w.animals
    .filter((a) => {
      if (a.energy > 0) return true;
      w.deaths++;
      w.archive.push(a);
      return false;
    })
    .concat(young);
  if (w.archive.length > 1600) w.archive.splice(0, w.archive.length - 1600);
  record(w);
}
export function paint(w, x, y, kind, radius = 2) {
  for (let j = 0; j < w.terrain.length; j++) {
    if (
      ((j % cols) + 0.5 - x) ** 2 + (Math.floor(j / cols) + 0.5 - y) ** 2 >
      radius ** 2
    )
      continue;
    if (kind === 3) {
      w.plants[j] = 0;
      if (w.terrain[j]) w.terrain[j] = 1;
    } else {
      w.terrain[j] = kind;
      w.plants[j] = kind ? 1 : 0;
    }
  }
  for (const a of w.animals)
    if (!w.terrain[cell(a.x, a.y)]) {
      let nearest = -1,
        best = Infinity;
      for (let i = 0; i < w.terrain.length; i++) {
        if (!w.terrain[i]) continue;
        const d = distance(a, {
          x: (i % cols) + 0.5,
          y: Math.floor(i / cols) + 0.5,
        });
        if (d < best) {
          nearest = i;
          best = d;
        }
      }
      if (nearest === -1) {
        w.terrain[cell(a.x, a.y)] = 1;
        continue;
      }
      a.x = (nearest % cols) + 0.5;
      a.y = Math.floor(nearest / cols) + 0.5;
    }
}
export function disaster(w, type) {
  if (type === "drought") {
    w.drought = 35;
    return;
  }
  if (type === "freeze") {
    w.warming = -15;
    return;
  }
  const x = cols * (0.2 + 0.6 * rand(w)),
    y = rows * (0.2 + 0.6 * rand(w));
  paint(w, x, y, 3, 9);
  for (const a of w.animals)
    if ((a.x - x) ** 2 + (a.y - y) ** 2 < 81) a.energy *= 0.35;
}
export function valid(w) {
  const range = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
  const list = (a, n) => Array.isArray(a) && a.length <= n;
  const nat = (x) => Number.isSafeInteger(x) && x >= 0;
  const genes = (s) =>
    range(s.speed, 0.5, 2.5) &&
    range(s.sight, 1, 9) &&
    range(s.fur, 0, 1) &&
    range(s.fertility, 0.1, 1);
  const animal = (a) =>
    nat(a.id) &&
    nat(a.parent) &&
    nat(a.generation) &&
    nat(a.age) &&
    nat(a.species) &&
    a.species < w.species.length &&
    genes(a) &&
    range(a.x, 0, cols) &&
    a.x < cols &&
    range(a.y, 0, rows) &&
    a.y < rows &&
    range(a.energy, -100, 200) &&
    Number.isFinite(a.angle) &&
    list(a.brain, 4) &&
    a.brain.length === 4 &&
    a.brain.every((v) => range(v, 0, 2));
  return (
    w &&
    [
      w.day,
      w.seed,
      w.births,
      w.deaths,
      w.kills,
      w.drought,
      w.next,
      w.scenario,
    ].every(nat) &&
    w.scenario < 4 &&
    range(w.warming, -15, 15) &&
    range(w.rain, 0, 2) &&
    range(w.mutation, 0, 30) &&
    list(w.species, 6) &&
    w.species.length > 0 &&
    w.species.every(
      (s) =>
        typeof s.name === "string" &&
        s.name.length <= 20 &&
        typeof s.hunter === "boolean" &&
        genes(s),
    ) &&
    list(w.animals, 400) &&
    w.animals.every(animal) &&
    list(w.archive, 1600) &&
    w.archive.every(animal) &&
    list(w.terrain, cols * rows) &&
    w.terrain.length === cols * rows &&
    w.terrain.every((n) => [0, 1, 2].includes(n)) &&
    list(w.plants, cols * rows) &&
    w.plants.length === cols * rows &&
    w.plants.every((n) => range(n, 0, 1)) &&
    list(w.history, 480) &&
    w.history.length > 0 &&
    w.history.every(
      (h) =>
        nat(h.day) &&
        range(h.grass, 0, 100) &&
        list(h.counts, 6) &&
        h.counts.every(nat),
    )
  );
}
