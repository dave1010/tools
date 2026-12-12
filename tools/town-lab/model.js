// One square represents a 100 m neighbourhood. All money is in pounds.
export const N = 32;
export const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
export const index = (x, y) =>
  inside(x, y) ? Math.floor(x) + Math.floor(y) * N : -1;
export const center = (i) => [(i % N) + 0.5, Math.floor(i / N) + 0.5];
export const costs = {
  home: 1200,
  work: 1800,
  park: 900,
  school: 4500,
  road: 500,
  closed: 100,
  stop: 750,
  clear: 150,
};
export const clamp = (x, max = 1) => Math.min(max, Math.max(0, x));
export function empty(name, location) {
  return {
    name,
    location,
    day: 1,
    cash: 80000,
    tax: 10,
    interval: 15,
    cells: Array.from({ length: N * N }, () => ({
      zone: "land",
      road: false,
      people: 0,
    })),
    streets: [],
    history: [],
  };
}
export function demo() {
  const m = empty("Port Willow");
  for (const [i, c] of m.cells.entries()) {
    const [x, y] = center(i);
    if (
      y > 25 + 2 * Math.sin(x / 5) ||
      Math.abs(x - 19 - 2 * Math.sin(y / 4)) < 1.3
    )
      c.zone = "water";
    if (
      (x % 4 === 2.5 && c.zone !== "water") ||
      y === 6.5 ||
      y === 18.5 ||
      (y % 4 === 2.5 && c.zone !== "water")
    )
      c.road = true;
    if (c.road || c.zone === "water" || y < 3 || x < 2 || x > 30) continue;
    if ((x - 9) ** 2 + (y - 13) ** 2 < 8 || (x - 27) ** 2 + (y - 7) ** 2 < 9)
      c.zone = "park";
    else if ((x > 21 && y > 12) || (x > 12 && x < 16 && y < 10))
      c.zone = "work";
    else if (i % 7 !== 0) {
      c.zone = "home";
      c.people = 20 + (i % 35);
    }
  }
  for (const i of [232, 520, 375])
    Object.assign(m.cells[i], { zone: "school", people: 0 });
  for (let x = 2; x < 31; x += 4) m.cells[18 * N + x].stop = true;
  return m;
}
export function edit(m, i, tool) {
  const c = m.cells[i];
  if (!c || !Object.hasOwn(costs, tool) || m.cash < costs[tool]) return false;
  if (tool === "road") {
    if (c.road && !c.closed) return false;
    c.road = true;
    c.closed = false;
    c.built = true;
  } else if (tool === "closed") {
    if (!c.road) return false;
    c.closed = !c.closed;
  } else if (tool === "stop") {
    if (!c.road || c.closed) return false;
    c.stop = !c.stop;
  } else {
    if (c.zone === "water" && !(tool === "clear" && c.road)) return false;
    if (tool === "clear") {
      if (c.zone === "land" && !c.road) return false;
      Object.assign(c, {
        zone: c.zone === "water" ? "water" : "land",
        road: false,
        stop: false,
        closed: false,
        built: false,
        people: 0,
      });
    } else {
      if (tool === c.zone) return false;
      c.zone = tool;
      c.people = 0;
    }
  }
  m.cash -= costs[tool];
  return true;
}
const neighbours = Array.from({ length: N * N }, (_, i) => {
  const [x, y] = center(i);
  return [
    index(x - 1, y),
    index(x + 1, y),
    index(x, y - 1),
    index(x, y + 1),
  ].filter((j) => j >= 0);
});
const distance = (a, b) =>
  Math.hypot((a % N) - (b % N), Math.floor(a / N) - Math.floor(b / N));
export function survey(m) {
  const { cells } = m;
  const ids = (type) => cells.flatMap((c, i) => (c.zone === type ? [i] : []));
  const roads = cells.map((c) => c.road && !c.closed);
  const stops = new Set(
    cells.flatMap((c, i) => (roads[i] && c.stop ? [i] : [])),
  );
  for (const p of m.bus?.stops || []) stops.add(index(...p));
  const homes = ids("home"),
    jobs = ids("work"),
    parks = ids("park"),
    schools = ids("school");
  const near = (i, list, r) => {
    for (const j of list) if (distance(i, j) <= r) return true;
    return false;
  };
  const access = (i) => [i, ...neighbours[i]].filter((j) => roads[j]);
  const destinations = new Map();
  for (const i of jobs)
    for (const j of access(i)) {
      if (!destinations.has(j)) destinations.set(j, []);
      destinations.get(j).push(i);
    }
  const vacancies = cells.map((c) => (c.zone === "work" ? 85 : 0));
  const load = new Float64Array(cells.length),
    paths = [],
    quality = [],
    served = [],
    accessMap = cells.map((_, i) => near(i, stops, 4));
  let population = 0,
    employed = 0,
    riders = 0,
    covered = 0;
  // Assign workers to reachable jobs in road-distance order with finite capacity.
  for (const i of homes) {
    const n = cells[i].people;
    population += n;
    const bus = accessMap[i];
    if (bus) covered += n;
    const queue = access(i),
      prev = new Map(queue.map((j) => [j, -1]));
    let need = n * 0.55,
      found = false;
    for (let k = 0; k < queue.length; k++) {
      const j = queue[k];
      for (const target of destinations.get(j) || []) {
        found = true;
        const count = Math.min(need, vacancies[target]);
        if (count <= 0) continue;
        vacancies[target] -= count;
        need -= count;
        employed += count;
        const transit =
          bus && accessMap[target] ? count * clamp(10 / m.interval, 0.8) : 0;
        riders += transit;
        const route = [];
        for (let a = j; a !== -1; a = prev.get(a)) {
          route.push(a);
          load[a] += count - transit;
        }
        paths.push(route.reverse());
      }
      if (found && need < 0.01) break;
      for (const a of neighbours[j])
        if (roads[a] && !prev.has(a)) {
          prev.set(a, j);
          queue.push(a);
        }
    }
    served[i] = found;
    quality[i] = clamp(
      0.42 +
        (near(i, parks, 4) ? 0.2 : 0) +
        (near(i, schools, 7) ? 0.2 : 0) +
        (bus ? 0.14 : 0) -
        (m.tax - 10) * 0.023 -
        (found ? 0 : 0.55) -
        (need / Math.max(n, 1)) * 0.38,
    );
  }
  const traffic =
    load.reduce((s, x) => s + Math.max(0, x - 120), 0) /
    Math.max(
      1,
      load.reduce((s, x) => s + x, 0),
    );
  const happiness =
    homes.reduce(
      (s, i) => s + cells[i].people * clamp(quality[i] - 0.45 * traffic),
      0,
    ) / Math.max(1, population);
  const revenue = Math.round(employed * m.tax * 0.105);
  const expenses = Math.round(
    roads.filter(Boolean).length * 1.4 +
      parks.length * 5 +
      schools.length * 150 +
      (stops.size * 105) / m.interval,
  );
  return {
    access: accessMap,
    load,
    paths,
    homes,
    jobs,
    quality,
    served,
    traffic,
    population,
    employed,
    riders,
    covered,
    happiness,
    revenue,
    expenses,
    net: revenue - expenses,
  };
}
export function advance(m, s) {
  m.cash += s.net;
  m.day++;
  for (const i of s.homes) {
    const c = m.cells[i];
    const target = s.served[i]
      ? Math.round(
          80 * clamp(s.quality[i] - 0.45 * s.traffic - (m.cash < 0 ? 0.28 : 0)),
        )
      : 0;
    c.people +=
      Math.sign(target - c.people) *
      Math.ceil(Math.abs(target - c.people) * 0.08);
  }
  m.history.push(s.population);
  if (m.history.length > 90) m.history.shift();
}
