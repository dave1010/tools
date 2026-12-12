import {
  create,
  climate,
  colors,
  names,
  scenarios,
  step,
  paint,
  release,
  disaster,
  record,
  cols,
  rows,
  clamp,
  valid,
} from "./world.js";
import { draw, chart, invalidate } from "./paint.js";
import { $, download } from "/tools/workbench.js";
let w = create(),
  playing = true,
  active = 0,
  brush = -1,
  focus = 0,
  tab = "traits",
  hover,
  painting = false;
let past = [],
  latest = null,
  last = performance.now(),
  pausedAt = last,
  previous = new Map();
const click = (id, fn) => ($(id).onclick = fn);
const notify = (msg) => ($("message").textContent = msg);
const buttons = (key, fn) =>
  document
    .querySelectorAll("[data-" + key + "]")
    .forEach((b) => (b.onclick = () => fn(b.dataset[key])));
function running(v) {
  playing = v;
  $("play").textContent = v ? "Ⅱ Pause" : "▶ Play";
  last = performance.now();
  if (!v) pausedAt = last;
}
function branch() {
  if (!latest) return;
  past = past.filter((item) => item.day <= w.day);
  latest = null;
  notify("New timeline from day " + w.day);
}
function snapshot() {
  if (past.at(-1)?.day === w.day) past.pop();
  past.push(structuredClone(w));
  if (past.length > 41) past.shift();
}
function edit() {
  branch();
  if (w.history.at(-1)?.day === w.day) w.history.pop();
  record(w);
  invalidate();
  snapshot();
  refresh();
}
function advance() {
  branch();
  previous = new Map(w.animals.map((a) => [a.id, [a.x, a.y]]));
  step(w);
  if (w.day % 10 === 0) snapshot();
  if (!w.animals.length) {
    running(false);
    notify("No animals remain. Release a group or rewind.");
  }
  refresh();
}
function reset(next) {
  w = next;
  past = [];
  latest = null;
  previous.clear();
  focus = 0;
  active = 0;
  running(false);
  choose(-1);
  switchTab("traits");
  $("scenario").value = w.scenario;
  snapshot();
  controls();
  refresh();
}
function dot(color) {
  const el = document.createElement("i");
  el.className = "dot";
  el.style.background = color;
  return el;
}
function switchTab(key) {
  tab = key;
  for (const name of ["traits", "inspect", "climate"])
    $(name).hidden = name !== key;
  document
    .querySelectorAll("[data-tab]")
    .forEach((b) => b.classList.toggle("dark", key === b.dataset.tab));
  if (tab === "inspect") {
    if (!focus) focus = w.animals.find((a) => a.species === active)?.id || 0;
    list();
    detail();
  }
}
function list() {
  const options = [new Option("Choose an animal", "0")];
  for (const a of w.animals)
    options.push(new Option(w.species[a.species].name + " #" + a.id, a.id));
  $("animals").replaceChildren(...options);
  $("animals").value = focus;
}
function detail() {
  const all = [...w.animals, ...w.archive];
  const a = all.find((a) => a.id === focus);
  $("detail").replaceChildren();
  if (!a) {
    $("detail").textContent = "Select a living animal to inspect its family.";
    return;
  }
  const display = (tag, str) => {
    const e = document.createElement(tag);
    e.textContent = str;
    $("detail").append(e);
    return e;
  };
  const relative = (b) => {
    const btn = display(
      "button",
      w.species[b.species].name +
        " #" +
        b.id +
        " · Gen " +
        b.generation +
        (b.energy <= 0 ? " · deceased" : ""),
    );
    btn.onclick = () => {
      focus = b.id;
      list();
      detail();
    };
  };
  display(
    "h3",
    w.species[a.species].name +
      " #" +
      a.id +
      " · Gen " +
      a.generation +
      (a.energy <= 0 ? " · deceased" : ""),
  );
  display(
    "p",
    a.age + " days · " + Math.ceil(Math.max(a.energy, 0)) + " energy",
  );
  display("p", summary(a));
  display("h3", "Behaviour weights");
  display(
    "p",
    a.brain
      .map(
        (v, i) => ["Food", "Fear", "Inertia", "Cover"][i] + " " + v.toFixed(2),
      )
      .join(" · "),
  );
  display("h3", "Parent");
  const parent = all.find((b) => b.id === a.parent);
  if (parent) relative(parent);
  else display("p", a.parent ? "Outside archive" : "Founder");
  const children = all.filter((b) => b.parent === focus);
  display("h3", "Offspring in archive · " + children.length);
  children.forEach(relative);
}
function summary(a) {
  return ["speed", "sight", "fur", "fertility"]
    .map((k) => k + " " + a[k].toFixed(2))
    .join(" · ");
}
function refresh() {
  const { temp, season, rain } = climate(w);
  $("date").textContent = names[season] + " · Day " + w.day;
  $("weather").textContent =
    Math.round(temp) +
    "°C · " +
    (w.drought
      ? "Drought " + w.drought
      : rain > 0.3 && temp < 0
        ? "Snow"
        : rain > 1.2
          ? "Rain"
          : rain < 0.35
            ? "Dry"
            : "Fair");
  $("vitals").textContent =
    w.births + " births · " + w.deaths + " deaths · " + w.kills + " hunts";
  const counts = w.history.at(-1).counts;
  if ($("species").children.length !== w.species.length) {
    $("species").replaceChildren();
    w.species.forEach((s, i) => {
      const b = document.createElement("button");
      b.className = "species";
      b.append(
        dot(colors[i]),
        document.createElement("span"),
        document.createElement("strong"),
      );
      b.onclick = () => {
        active = i;
        switchTab("traits");
        controls();
        refresh();
      };
      $("species").append(b);
    });
  }
  $("key").replaceChildren();
  const key = (name, color) => {
    const span = document.createElement("span");
    span.append(dot(color), name);
    $("key").append(span);
  };
  key("Plants " + w.history.at(-1).grass + "%", "#488344");
  w.species.forEach((s, i) => {
    const b = $("species").children[i];
    b.classList.toggle("chosen", i === active);
    const sub = document.createElement("small");
    sub.textContent = s.hunter
      ? "Predator · eats grazers"
      : "Grazer · eats plants";
    b.children[1].replaceChildren(s.name, sub);
    b.children[2].textContent = counts[i] || 0;
    key(s.name, i === 0 ? "#ad782e" : colors[i]);
  });
  const animals = w.animals.filter((a) => a.species === active);
  $("diet").disabled = animals.length > 0;
  const mean = {};
  for (const k of ["speed", "sight", "fur", "fertility"])
    mean[k] = animals.reduce((v, a) => v + a[k], 0) / animals.length;
  $("mean").textContent = animals.length
    ? summary(mean)
    : "Extinct. Reintroduce this species with Release.";
  $("add").disabled = w.species.length === colors.length;
  const end = latest || w;
  $("rewind").min = past[0].day;
  $("rewind").max = end.day;
  $("rewind").value = w.day;
  $("rewind").disabled = end.day === past[0].day;
  $("resume").disabled = !latest;
  $("dates").textContent = "Day " + w.history[0].day + " – " + w.day;
  chart($("chart"), w);
  if (tab === "inspect" && !playing) {
    list();
    detail();
  } else if (tab === "inspect" && w.day % 3 === 0) detail();
}
function slider(parent, key, label, min, max, inc) {
  const el = document.createElement("label");
  el.className = "slider";
  const out = document.createElement("output"),
    input = document.createElement("input");
  Object.assign(input, { id: key, type: "range", min, max, step: inc });
  input.oninput = () => {
    const target = parent === "sliders" ? w.species[active] : w;
    target[key === "speedGene" ? "speed" : key] = Number(input.value);
    out.textContent = input.value;
    edit();
  };
  el.append(label, out, input);
  $(parent).append(el);
}
for (const args of [
  ["speedGene", "Speed", 0.5, 2.5, 0.05],
  ["sight", "Sensing radius", 1, 9, 0.1],
  ["fur", "Insulation", 0, 1, 0.05],
  ["fertility", "Fertility", 0.1, 1, 0.05],
])
  slider("sliders", ...args);
for (const args of [
  ["rain", "Rainfall multiplier", 0, 2, 0.1],
  ["warming", "Temperature offset (°C)", -15, 15, 1],
  ["mutation", "Mutation strength (%)", 0, 30, 1],
])
  slider("climateSliders", ...args);
function controls() {
  const s = w.species[active];
  $("name").value = s.name;
  $("diet").value = Number(s.hunter);
  $("diet").disabled = w.animals.some((a) => a.species === active);
  for (const el of document.querySelectorAll(".slider input")) {
    el.value = el.id === "speedGene" ? s.speed : (s[el.id] ?? w[el.id]);
    el.previousElementSibling.textContent = el.value;
  }
}
function spawn(point) {
  const n = release(
    w,
    active,
    clamp(Math.floor(Number($("count").value)), 1, 60),
    point,
  );
  notify(
    n
      ? "Released " + n + " · " + w.species[active].name
      : "Release on land. Limit 400 animals.",
  );
  controls();
  edit();
}
function choose(k) {
  brush = Number(k);
  document
    .querySelectorAll("[data-brush]")
    .forEach((b) =>
      b.classList.toggle("dark", Number(b.dataset.brush) === brush),
    );
  $("hint").textContent =
    brush === -1
      ? "Pick an animal to see its traits"
      : brush === 4
        ? "Click land to release the selected species"
        : "Drag to reshape the habitat";
}
const map = $("map");
function position(e) {
  const rect = map.getBoundingClientRect();
  return [
    ((e.clientX - rect.left) * cols) / rect.width,
    ((e.clientY - rect.top) * rows) / rect.height,
  ];
}
map.onpointerdown = (e) => {
  if (painting) return;
  const [x, y] = position(e);
  if (brush === 4) return spawn([x, y]);
  if (brush === -1) {
    const dist = (a) => Math.hypot(a.x - x, a.y - y);
    const a = w.animals.slice().sort((a, b) => dist(a) - dist(b))[0];
    if (a && dist(a) < 1.8) {
      focus = a.id;
      running(false);
      switchTab("inspect");
    } else notify("Click closer to an animal.");
    return;
  }
  running(false);
  painting = true;
  map.setPointerCapture(e.pointerId);
  paint(w, x, y, brush);
  invalidate();
};
map.onpointermove = (e) => {
  hover = position(e);
  if (painting) {
    paint(w, ...hover, brush);
    invalidate();
  }
};
map.onpointerleave = () => {
  hover = null;
};
map.onpointerup = map.onpointercancel = () => {
  if (painting) edit();
  painting = false;
};
buttons("brush", choose);
buttons("tab", switchTab);
buttons("event", (type) => {
  disaster(w, type);
  controls();
  edit();
  notify("Event · " + type);
});
click("add", () => {
  if (w.species.length >= colors.length) return;
  const s = { ...w.species[active], name: "Species " + (w.species.length + 1) };
  active = w.species.push(s) - 1;
  switchTab("traits");
  controls();
  edit();
  $("name").select();
  notify("Choose a diet and traits, then release your group.");
});
$("name").onchange = () => {
  const s = w.species[active];
  s.name = $("name").value.trim() || s.name;
  controls();
  edit();
};
$("diet").onchange = () => {
  w.species[active].hunter = $("diet").value === "1";
  edit();
};
$("animals").onfocus = list;
$("animals").onchange = () => {
  focus = Number($("animals").value);
  running(false);
  detail();
};
click("spawn", () => spawn());
click("step", () => {
  running(false);
  advance();
});
click("play", () => {
  if (!playing) branch();
  running(!playing);
});
scenarios.forEach((s, i) => $("scenario").add(new Option(s, i)));
click("reset", () => {
  reset(create(Number($("scenario").value)));
  notify("Scenario reset. Press Play to start.");
});
$("scenario").onchange = () => $("reset").click();
$("rewind").oninput = () => {
  running(false);
  if (!latest) latest = w;
  const day = Number($("rewind").value);
  w = structuredClone(past.findLast((s) => s.day <= day));
  while (w.day < day) step(w);
  active = 0;
  focus = 0;
  previous.clear();
  invalidate();
  controls();
  refresh();
};
click("resume", () => {
  if (!latest) return;
  w = latest;
  latest = null;
  active = 0;
  focus = 0;
  invalidate();
  controls();
  refresh();
});
click("save", () =>
  download(
    new Blob([JSON.stringify(w)], { type: "application/json" }),
    "ecosystem-day-" + w.day + ".json",
  ),
);
click("open", () => $("file").click());
$("file").onchange = async () => {
  const file = $("file").files[0];
  if (!file) return;
  try {
    if (file.size > 4000000) throw Error();
    const data = JSON.parse(await file.text());
    if (!valid(data)) throw Error();
    reset(data);
    notify("World restored. Press Play to continue.");
  } catch {
    notify("Choose a valid ecosystem JSON file.");
  }
  $("file").value = "";
};
click("csv", () => {
  const csv = [
    [
      "Day",
      "Plant cover (%)",
      ...w.species.map(
        (s, i) => '"' + (i + 1) + " " + s.name.replaceAll('"', '""') + '"',
      ),
    ],
    ...w.history.map((h) => [
      h.day,
      h.grass,
      ...w.species.map((s, i) => h.counts[i] || 0),
    ]),
  ];
  download(
    new Blob([csv.map((r) => r.join(",")).join("\r\n")], { type: "text/csv" }),
    "populations.csv",
  );
});
window.onkeydown = (e) => {
  if (["INPUT", "BUTTON", "SELECT"].includes(e.target.tagName)) return;
  if (e.key === " ") {
    e.preventDefault();
    $("play").click();
  }
  if (e.key === "ArrowRight") $("step").click();
  if (e.key === "Escape") choose(-1);
};
function animate(t) {
  const ms = 1000 / Number($("speed").value);
  if (playing && !painting && t - last >= ms) {
    last = t;
    advance();
  }
  draw(
    map,
    w,
    playing ? t : pausedAt,
    tab === "inspect" ? focus : 0,
    hover,
    brush,
    previous,
    playing ? clamp((t - last) / ms, 0, 1) : 1,
  );
  requestAnimationFrame(animate);
}
snapshot();
controls();
refresh();
new ResizeObserver(() => chart($("chart"), w)).observe($("chart"));
requestAnimationFrame(animate);
