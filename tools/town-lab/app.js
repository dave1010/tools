import { $, download } from "../workbench.js";
import {
  N,
  demo,
  index,
  edit,
  advance,
  survey,
  costs,
  center,
  clamp,
} from "./model.js";
import { lines, vehicles, route, town, places } from "./map.js";
import { paint, draw, colors, names } from "./draw.js";
const ctx = $("map").getContext("2d");
let m = demo(),
  s,
  tool = "inspect",
  running = true,
  hover = -1,
  history = [],
  catalog = [],
  serial = 0;
const money = (n) => "£" + Math.round(n).toLocaleString("en-GB");
const pct = (x) => Math.round(x * 100) + "%";
const text = (id, t) => ($(id).textContent = t);
const status = (t) => text("status", t);
function play(value) {
  running = value;
  text("play", running ? "Pause" : "Run");
}
function detail() {
  const p = m.cells[hover];
  if (!p)
    return text(
      "detail",
      {
        "Land use":
          "Each square is 100 m · Population and journeys are simulated",
        "Bus access": "Blue · within 400 m of a stop",
        Traffic: "Road load · green light, amber busy, red overloaded",
        Happiness: "Households · red low to green high",
      }[$("layer").value],
    );
  const [x, y] = center(hover);
  const station = m.bus?.stops.find(([u, v]) => Math.hypot(x - u, y - v) < 0.8);
  text(
    "detail",
    [
      station?.[2],
      names[p.zone] || p.zone,
      p.zone === "home"
        ? p.people +
          " residents · " +
          (s.served[hover]
            ? pct(clamp(s.quality[hover] - 0.45 * s.traffic)) + " happy"
            : "No route to jobs")
        : "",
      p.closed
        ? "Closed"
        : p.road
          ? Math.round(s.load[hover]) + " drivers"
          : "",
      s.access[hover] ? "Bus nearby" : "",
    ]
      .filter(Boolean)
      .join(" · "),
  );
}
function update() {
  s = survey(m);
  paint(m, s, $("layer").value);
  draw(ctx, m, s, 0, hover);
  if (!m.baseline)
    m.baseline = { population: s.population, happiness: s.happiness };
  const signed = (n) => (n > 0 ? "+" : "") + n.toLocaleString();
  text(
    "baseline",
    "Since start · " +
      signed(s.population - m.baseline.population) +
      " residents · " +
      signed(Math.round(100 * (s.happiness - m.baseline.happiness))) +
      " happiness pts",
  );
  text("name", m.name);
  text("day", "Day " + m.day);
  text(
    "goal",
    s.happiness >= 0.7 && s.net >= 0 && s.population >= 1000
      ? "Thriving"
      : "Goal · 70% happy",
  );
  const stat = (k, v, bad = false) =>
    "<div>" + k + '<b class="' + (bad ? "bad" : "") + '">' + v + "</b></div>";
  $("report").innerHTML =
    stat("Residents", s.population.toLocaleString()) +
    stat("Happiness", pct(s.happiness), s.happiness < 0.45) +
    stat("Employment", pct(s.employed / Math.max(1, s.population * 0.55))) +
    stat("Congestion", pct(s.traffic), s.traffic > 0.35) +
    stat("Bus access", pct(s.covered / Math.max(1, s.population))) +
    stat("Bus commuters", Math.round(s.riders));
  $("budget").innerHTML =
    stat("Treasury", money(m.cash), m.cash < 0) +
    stat("Daily balance", (s.net >= 0 ? "+" : "") + money(s.net), s.net < 0) +
    stat("Tax receipts", money(s.revenue)) +
    stat("Services", money(s.expenses));
  text(
    "advice",
    m.cash < 0
      ? "In debt. Increase tax or reduce service costs."
      : s.employed < s.population * 0.44
        ? "Add jobs beside roads near housing."
        : s.traffic > 0.25
          ? "Ease congestion with closer jobs or more frequent buses."
          : "Add schools, parks and stops near homes to improve happiness.",
  );
  for (const id of ["tax", "interval"]) {
    if (document.activeElement !== $(id)) $(id).value = m[id];
    text(id + "Value", m[id] + (id === "tax" ? "%" : " min"));
  }
  const c = $("chart").getContext("2d"),
    data = [...m.history, s.population];
  c.clearRect(0, 0, 600, 76);
  c.strokeStyle = "#288679";
  c.lineWidth = 4;
  c.beginPath();
  const high = Math.max(...data),
    low = Math.min(...data);
  data.forEach((v, i) =>
    c.lineTo(
      (i * 600) / Math.max(1, data.length - 1),
      70 - (64 * (v - low)) / Math.max(1, high - low),
    ),
  );
  c.stroke();
  $("chart").hidden = data.length < 2;
  const bus = m.bus;
  text(
    "bus",
    bus
      ? bus.name +
          " · " +
          bus.stops.length +
          " stops · " +
          (bus.fleet
            ? bus.fleet.length +
              " vehicle positions fetched " +
              new Date(bus.updated).toLocaleTimeString()
            : "Vehicle positions unavailable") +
          ". Gold dots show the last snapshot."
      : "Load a real town, then apply a route. Try Bournemouth + m1.",
  );
  $("refresh").disabled = $("remove").disabled = !bus;
  $("add").disabled = !catalog.length || !m.location;
  $("undo").disabled = !history.length;
  detail();
}
function remember() {
  history.push({
    ...m,
    cells: structuredClone(m.cells),
    history: [...m.history],
  });
  if (history.length > 40) history.shift();
}
function replace(next) {
  serial++;
  m = next;
  hover = -1;
  history = [];
  play(false);
  status("");
  update();
}
$("undo").onclick = () => {
  if (history.length) {
    serial++;
    m = history.pop();
    play(false);
    update();
  }
};
$("demo").onclick = () => replace(demo());
$("play").onclick = () => play(!running);
function tick() {
  advance(m, s);
  update();
}
$("step").onclick = () => {
  play(false);
  tick();
};
$("layer").onchange = update;
for (const id of ["tax", "interval"]) {
  $(id).oninput = () =>
    text(id + "Value", $(id).value + (id === "tax" ? "%" : " min"));
  $(id).onchange = () => {
    remember();
    m[id] = Number($(id).value);
    update();
  };
}
function choose(k) {
  tool = k;
  for (const b of $("tools").children)
    b.classList.toggle("active", b.dataset.tool === tool);
  text(
    "price",
    k === "inspect" ? "Point to inspect" : money(costs[k]) + " per cell",
  );
}
for (const [id, title] of Object.entries(names)) {
  const b = document.createElement("button");
  b.dataset.tool = id;
  b.innerHTML = '<i style="background:' + colors[id] + '"></i>' + title;
  b.onclick = () => choose(id);
  $("tools").append(b);
}
let stroke = null;
function pointer(e) {
  const rect = $("map").getBoundingClientRect();
  hover = index(
    ((e.clientX - rect.left) * N) / rect.width,
    ((e.clientY - rect.top) * N) / rect.height,
  );
  if (stroke && tool !== "inspect" && hover >= 0 && !stroke.has(hover)) {
    if (!stroke.size) remember();
    stroke.add(hover);
    if (edit(m, hover, tool)) {
      status("");
      update();
    } else
      status(
        m.cash < costs[tool]
          ? "Insufficient funds."
          : tool === "stop" || tool === "closed"
            ? "Choose a road square."
            : "No change here.",
      );
  }
  detail();
}
$("map").onpointerdown = (e) => {
  stroke = new Set();
  $("map").setPointerCapture(e.pointerId);
  pointer(e);
};
$("map").onpointermove = pointer;
$("map").onlostpointercapture = () => (stroke = null);
$("map").onpointerleave = () => {
  hover = -1;
  detail();
};
function run(task) {
  return async () => {
    const id = ++serial;
    status("Loading…");
    try {
      await task(() => id === serial);
    } catch (e) {
      if (id === serial)
        status(
          e.message.startsWith("Failed")
            ? "Network unavailable. Try again or use the demo."
            : e.message,
        );
    }
  };
}
async function routes() {
  if (!catalog.length) {
    catalog = await lines();
    $("line").replaceChildren(
      ...catalog.map((l) => new Option(l.name + " · " + l.description, l.id)),
    );
  }
}
function load(place, bus = false) {
  $("results").replaceChildren();
  run(async (current) => {
    const next = await town(place);
    if (!current()) return;
    replace(next);
    if (bus) apply("WDBC:m1");
  })();
}
$("search").onsubmit = (e) => {
  e.preventDefault();
  $("results").replaceChildren();
  run(async (current) => {
    const list = await places($("query").value.trim());
    if (!current()) return;
    status(list.length ? "" : "No match. Try latitude, longitude.");
    if (list.length === 1) return load(list[0]);
    for (const p of list) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = p[0];
      b.onclick = () => load(p);
      $("results").append(b);
    }
  })();
};
$("query").oninput = () => {
  serial++;
  $("results").replaceChildren();
  status("");
};
$("bournemouth").onclick = () => load(["Bournemouth", 50.72, -1.877], true);
$("routes").onclick = run(async (current) => {
  await routes();
  if (current()) {
    update();
    status("");
  }
});
function apply(id, refresh = false) {
  run(async (current) => {
    await routes();
    if (!current()) return;
    const line = catalog.find((l) => l.id === id);
    if (!line) throw Error("Choose an available route.");
    $("line").value = id;
    const data = refresh
      ? {
          ...m.bus,
          fleet: await vehicles(m.location, line),
          updated: Date.now(),
        }
      : await route(m.location, line);
    if (!current()) return;
    remember();
    m.bus = data;
    status("");
    update();
  })();
}
$("add").onclick = () => apply($("line").value);
$("refresh").onclick = () => apply(m.bus.id, true);
$("remove").onclick = () => {
  serial++;
  remember();
  delete m.bus;
  status("");
  update();
};
$("save").onclick = () =>
  download(
    new Blob([JSON.stringify({ version: 1, town: m })], {
      type: "application/json",
    }),
    "town.json",
  );
$("png").onclick = () => {
  const out = document.createElement("canvas");
  out.width = 1024;
  out.height = 1070;
  const c = out.getContext("2d");
  c.drawImage($("map"), 0, 0);
  c.fillStyle = "#153a3b";
  c.fillRect(0, 1024, 1024, 46);
  c.fillStyle = "white";
  c.font = "17px system-ui";
  c.fillText(
    m.name +
      " · Simulation · OpenFreeMap · OpenMapTiles · © OpenStreetMap contributors" +
      (m.bus ? " · Morebus" : ""),
    14,
    1053,
    995,
  );
  out.toBlob((blob) => download(blob, "town.png"));
};
$("open").onclick = () => $("file").click();
$("file").onchange = async () => {
  const f = $("file").files[0];
  $("file").value = "";
  if (!f) return;
  try {
    if (f.size > 10000000) throw Error();
    const { town: t, version } = JSON.parse(await f.text());
    const point = (p) =>
      Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
    const paths = (a) =>
      Array.isArray(a) &&
      a.every((path) => Array.isArray(path) && path.every(point));
    if (
      version !== 1 ||
      typeof t.name !== "string" ||
      !Array.isArray(t.cells) ||
      t.cells.length !== N * N ||
      !t.cells.every(
        (c) =>
          ["home", "work", "water", "land", "park", "school"].includes(
            c.zone,
          ) &&
          Number.isInteger(c.people) &&
          c.people >= 0 &&
          c.people <= 80,
      ) ||
      !paths(t.streets) ||
      !Array.isArray(t.history) ||
      t.history.length > 90 ||
      !t.history.every(Number.isFinite) ||
      ![t.tax, t.day, t.interval, t.cash].every(Number.isFinite) ||
      t.interval < 5 ||
      t.interval > 60 ||
      t.tax < 3 ||
      t.tax > 22 ||
      (t.location && !point(t.location)) ||
      (t.bus &&
        (!t.location ||
          !paths(t.bus.paths) ||
          !Array.isArray(t.bus.stops) ||
          !t.bus.stops.every(point) ||
          (t.bus.fleet &&
            (!Array.isArray(t.bus.fleet) || !t.bus.fleet.every(point)))))
    )
      throw Error();
    if (
      t.baseline &&
      ![t.baseline.population, t.baseline.happiness].every(Number.isFinite)
    )
      throw Error();
    replace(t);
  } catch {
    status("Choose a Town Lab project.");
  }
};
choose(tool);
update();
let last = 0,
  elapsed = 0,
  motion = 0;
function loop(now) {
  const delta = Math.min(100, now - last);
  if (delta >= 32) {
    last = now;
    if (running) {
      motion += delta;
      elapsed += delta * Number($("speed").value);
      if (elapsed >= 1500) {
        tick();
        elapsed = 0;
      }
    }
    draw(ctx, m, s, motion, hover);
  }
  requestAnimationFrame(loop);
}
play(!matchMedia("(prefers-reduced-motion: reduce)").matches);
requestAnimationFrame(loop);
