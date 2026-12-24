import { bounds } from "./workshops.js";
import { gallery } from "./gallery.js";
import {
  assemble,
  example,
  dt,
  tau,
  body,
  connect,
  radial,
  mobile,
  radius,
  bearing,
  distance,
  wheel,
  resizeWheel,
} from "./mechanics.js";
import { render } from "./draw.js";
const $ = (id) => document.getElementById(id);
const board = $("board"),
  ctx = board.getContext("2d");
const view = { x: 0, y: 0, z: 1, w: 0, h: 0, dpr: 1 };
const paths = {
  pause: "M8 5v14M16 5v14",
  run: "M6 4l13 8-13 8Z",
  undo: "M9 5L3 11l6 6 M3 11h11a6 6 0 0 1 6 6v2",
  redo: "M15 5l6 6-6 6 M21 11H10a6 6 0 0 0-6 6v2",
  inspect: "M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z",
  expand: "M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5",
  shrink: "M4 9h5V4 M20 9h-5V4 M9 20v-5H4 M15 20v-5h5",
  select: "M5 3L21 13L13 14L8 21Z",
  gear: "M9 2h6l1 4 4-1 2 5-3 2 3 3-3 5-4-2-1 4H9l-1-4-4 1-2-5 3-2-3-3 3-5 4 2Z M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12",
  motor: "M10 5h4v4h-4z M2 9h18v10H2z M20 14h3 M6 12v4 M9 12v4 M12 12v4",
  pulley:
    "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M18 12A6 6 0 1 1 6 12A6 6 0 1 1 18 12 M12 12h.1",
  belt: "M13 3a7 7 0 0 1 8 10L10 21a5 5 0 0 1-7-7Z M16 10h.1 M7 17h.1",
  pin: "M12 4L3 20h18Z M2 21h20 M12 13h.1",
  mass: "M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12 M14 12A2 2 0 1 1 10 12A2 2 0 1 1 14 12",
  slider: "M2 4h20M2 20h20M6 8h12v8H6z M12 12h.1",
  bar: "M3 15L15 3a4 4 0 0 1 6 6L9 21a4 4 0 0 1-6-6Z M6 18h.1 M18 6h.1",
  spring: "M1 12h3l2-8 3 16 3-16 3 16 3-16 2 8h3",
  ruler: "M2 8h20v9H2Z M6 8v4 M10 8v2 M14 8v4 M18 8v2",
};
const names = {
  select: "Move",
  gear: "Gear",
  motor: "Motor",
  pulley: "Pulley",
  belt: "Belt",
  pin: "Pin",
  mass: "Joint",
  slider: "Slider",
  bar: "Rod",
  spring: "Spring",
  ruler: "Ruler",
};
const hints = {
  select: "Drag parts or grid • Pinch or scroll to zoom",
  gear: "Click near a gear to mesh it. Pitch circles snap into place.",
  motor:
    "Click to place a powered gear. Enable Motor on any wheel to drive it.",
  pulley: "Place a pulley, then connect it to another wheel with a belt.",
  pin: "Place a fixed pivot for a rod or spring.",
  mass: "Place a free joint, then connect a rod or spring.",
  slider: "Place a carriage. Change its direction in the inspector.",
  belt: "Select two wheels to link their hubs.",
  bar: "Select two parts. Click off-centre on a wheel to add a crank.",
  spring: "Select two parts to connect them with a spring.",
  ruler: "Drag between two points to measure their distance.",
};
const shortcut = "vgmpbajsltk";
function icon(key) {
  return (
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    paths[key] +
    '"/></svg>'
  );
}
$("mark").innerHTML = icon("gear");
function iconButton(id, key, label) {
  const button = $(id);
  button.innerHTML = icon(key);
  button.title = label;
  button.setAttribute("aria-label", label);
}
iconButton("undo", "undo", $("undo").title);
iconButton("redo", "redo", $("redo").title);
$("inspect").insertAdjacentHTML("afterbegin", icon("inspect"));
$("inspect").setAttribute("aria-label", "Inspector");

const compact = matchMedia("(max-width: 740px), (max-height: 480px)");
function panel(id, open) {
  const button = $(id);
  $(button.getAttribute("aria-controls")).hidden = !open;
  button.setAttribute("aria-expanded", open);
}
function closeMenus() {
  panel("files", false);
  panel("build", false);
}
for (const id of ["files", "build", "inspect"]) {
  $(id).onclick = () => {
    const open = $(id).getAttribute("aria-expanded") !== "true";
    closeMenus();
    if (compact.matches && id !== "inspect") panel("inspect", false);
    panel(id, open);
    if (open && id === "build")
      $("tools").querySelector('[aria-pressed="true"]').focus();
    if (open && id === "inspect") $("close").focus();
  };
}
$("close").onclick = () => {
  panel("inspect", false);
  $("inspect").focus();
};
$("actions").addEventListener("click", () => panel("files", false));
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#tools, #build, #files, #actions")) closeMenus();
  if (compact.matches && !e.target.closest("aside, #inspect"))
    panel("inspect", false);
});
panel("inspect", matchMedia("(min-width: 1100px)").matches && !compact.matches);
compact.addEventListener("change", () => panel("inspect", false));

const root = document.documentElement;
let restoreInspector = false;
function fullscreenUI(active) {
  if (active && !root.classList.contains("focus-mode")) {
    restoreInspector = !$("inspector").hidden;
    panel("inspect", false);
  } else if (!active && root.classList.contains("focus-mode")) {
    panel("inspect", restoreInspector && !compact.matches);
  }
  root.classList.toggle("focus-mode", active);
  iconButton(
    "fullscreen",
    active ? "shrink" : "expand",
    active ? "Exit fullscreen" : "Enter fullscreen",
  );
}
fullscreenUI(false);
document.addEventListener("fullscreenchange", () =>
  fullscreenUI(!!document.fullscreenElement),
);
$("fullscreen").onclick = async () => {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (root.classList.contains("focus-mode")) return fullscreenUI(false);
  if (document.fullscreenEnabled) {
    try {
      await root.requestFullscreen();
      return;
    } catch {
      // Embedded browsers may deny fullscreen even when the API exists.
    }
  }
  fullscreenUI(true);
};

const toolKeys = Object.keys(names);
toolKeys.forEach((k, i) => {
  const button = document.createElement("button");
  button.innerHTML = icon(k) + names[k];
  button.title = names[k] + " (" + shortcut[i].toUpperCase() + ")";
  button.onclick = () => {
    setTool(k);
    board.focus({ preventScroll: true });
  };
  button.dataset.key = k;
  $("tools").append(button);
});

const clone = structuredClone;
let model,
  sim,
  selected,
  design,
  time = 0,
  running = false,
  drag = null,
  hover = null,
  pending = null,
  measurement = null;
let tool = "select";
let traceRows = [],
  rails = new Map(),
  frame = 0,
  lastTime = 0,
  accumulator = 0;
let notice = "",
  noticeUntil = 0;
const undo = [],
  redo = [];
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const zoom = (z) => clamp(z, 0.01, 6);
const fixed = (n, digits = 2) => Number(n.toFixed(digits)).toString();
const sel = () => sim.byId.get(selected);
function notify(message) {
  notice = message;
  noticeUntil = performance.now() + 3300;
}
function setTool(k) {
  tool = k;
  panel("build", false);
  const label = k === "select" ? "Tools" : names[k];
  $("build").innerHTML = icon(k) + "<span>" + label + "</span>";
  $("build").title = "Build tools · " + names[k];
  $("build").setAttribute("aria-label", $("build").title);
  pending = hover = measurement = null;
  $("hint").textContent = hints[k];
  board.style.cursor = k === "select" ? "grab" : "crosshair";
  for (const el of $("tools").children)
    el.setAttribute("aria-pressed", el.dataset.key === k);
  if (k !== "select") play(false);
}
function play(value) {
  if (value && tool !== "select") setTool("select");
  running = value;
  accumulator = 0;
  lastTime = performance.now();
  $("run").innerHTML = value ? icon("pause") + "Pause" : icon("run") + "Run";
}
let autoFit = true;
function resize() {
  const rect = board.getBoundingClientRect();
  view.w = rect.width;
  view.h = rect.height;
  view.dpr = Math.min(devicePixelRatio || 1, 2);
  board.width = Math.round(view.w * view.dpr);
  board.height = Math.round(view.h * view.dpr);
  if (autoFit) fit();
}
// Include the sweep of long arms and the sag of the loaded span.
const motionBounds = {
  ...bounds,
  pendulum: [-270, -155, 270, 180],
  triple: [-410, -175, 410, 410],
  circus: [-320, -320, 320, 320],
  coupled: [-200, -20, 540, 320],
  choir: [-125, -20, 955, 450],
  bridge: [0, 0, 1000, 665],
  butterfly: [0, 0, 0, 325],
  knot: [0, 0, 0, 340],
  beat: [0, 0, 0, 340],
  trammel: [-260, -260, 260, 260],
};
function fit() {
  autoFit = true;
  const bodies = model.parts.filter((p) => !p.a);
  if (!bodies.length) {
    view.x = view.y = 0;
    view.z = 1;
    return;
  }
  let [left, top, right, bottom] = motionBounds[currentExample] || [
    Infinity,
    Infinity,
    -Infinity,
    -Infinity,
  ];
  for (const p of bodies) {
    const r = wheel(p) ? radius(p) + 16 : 26;
    const w = p.kind === "slider" && !p.vertical ? 155 : r;
    const h = p.kind === "slider" && p.vertical ? 155 : r;
    left = Math.min(left, p.x - w);
    right = Math.max(right, p.x + w);
    top = Math.min(top, p.y - h);
    bottom = Math.max(bottom, p.y + h);
  }
  view.x = (left + right) / 2;
  view.y = (top + bottom) / 2;
  view.z = zoom(
    Math.min(
      2.4,
      (view.w - 28) / (right - left),
      (view.h - 112) / (bottom - top),
    ),
  );
}
function snapshot() {
  return { model: clone(design), selected, example: currentExample };
}
function remember() {
  undo.push(snapshot());
  if (undo.length > 60) undo.shift();
  redo.length = 0;
}
function historyStep(from, to) {
  if (!from.length || drag) return;
  to.push(snapshot());
  const state = from.pop();
  load(state);
}
function rebuild() {
  sim = assemble(model);
  time = frame = 0;
  traceRows = [];
  rails = new Map(
    model.parts.filter((p) => p.kind === "slider").map((p) => [p.id, { ...p }]),
  );
  updateEditor();
  sample();
}
function commit() {
  for (const p of model.parts)
    if (mobile(p)) {
      p.vx = p.vy = 0;
      delete p.px;
      delete p.py;
    }
  rebuild();
  design = clone(model);
}
let currentExample = "";
const choices = Object.values(gallery).flat();
for (const [label, rows] of Object.entries(gallery)) {
  const group = document.createElement("optgroup");
  group.label = label;
  for (const [id, title] of rows) group.append(new Option(title, id));
  $("example").append(group);
}
$("example").append(new Option("Blank workbench", "empty"));
const custom = new Option("Saved project", "");
custom.hidden = true;
$("example").append(custom);
function load(state) {
  currentExample = state.example || "";
  $("example").value = currentExample;
  const index = choices.findIndex(([key]) => key === currentExample);
  $("story").hidden = index < 0;
  if (index >= 0) {
    const [, title, tip] = choices[index];
    $("position").textContent =
      title + " · " + (index + 1) + " / " + choices.length;
    $("tip").textContent = tip;
  }
  play(false);
  setTool("select");
  model = state.model;
  selected = state.selected;
  drag = null;
  noticeUntil = 0;
  commit();
  fit();
}
function reset() {
  play(false);
  setTool("select");
  model = clone(design);
  rebuild();
}
function choose(id) {
  if (id === selected) return;
  selected = id;
  traceRows = [];
  sample();
  updateEditor();
}
function remove() {
  if (!sel()) return;
  remember();
  play(false);
  model.parts = model.parts.filter(
    (p) => p.id !== selected && p.a?.id !== selected && p.b?.id !== selected,
  );
  selected = null;
  setTool("select");
  commit();
}
const limits = {
  teeth: [8, 100, 1],
  rpm: [-150, 150, 1],
  torque: [0, 500, 0.1],
  mass: [0.1, 100, 0.1],
  length: [1, 10000, 1],
  stiffness: [1, 1500, 1],
  gravity: [-30, 30, 0.1],
  drag: [0, 10, 0.1],
  x: [-50000, 50000, 1],
  y: [-50000, 50000, 1],
};
function change(target, key, value) {
  if (limits[key]) {
    const [min, max] = limits[key];
    value = Number.isFinite(value) ? clamp(value, min, max) : target[key];
    if (key === "teeth") value = Math.round(value);
  }
  if (target[key] !== value) {
    remember();
    if (key === "teeth") resizeWheel(model.parts, target, value);
    else target[key] = value;
    commit();
  } else updateEditor();
}
function updateEditor() {
  $("undo").disabled = !undo.length;
  $("redo").disabled = !redo.length;
  $("gravity").value = model.gravity;
  $("drag").value = model.drag;
  const p = sel();
  $("remove").disabled = !p;
  const panel = $("editor");
  panel.replaceChildren();
  $("title").textContent = p ? names[p.kind] + " " + p.id : "Selection";
  function info(text) {
    const note = document.createElement("p");
    note.textContent = text;
    panel.append(note);
  }
  function fields(rows) {
    const div = document.createElement("div");
    div.className = "fields";
    for (const [key, text] of rows) {
      const label = document.createElement("label");
      label.textContent = text;
      const el = document.createElement("input");
      el.type = "number";
      el.id = "edit-" + key;
      el.value = fixed(p[key]);
      const [min, max, step] = limits[key];
      Object.assign(el, { min, max, step });
      el.onchange = () => change(p, key, el.valueAsNumber);
      label.append(el);
      div.append(label);
    }
    panel.append(div);
  }
  function toggle(key, text) {
    const label = document.createElement("label");
    label.className = "toggle";
    const el = document.createElement("input");
    el.type = "checkbox";
    el.checked = p[key];
    el.id = "edit-" + key;
    el.onchange = () => change(p, key, el.checked);
    label.append(el, text);
    panel.append(label);
  }
  if (!p) {
    info(
      "Choose a part to tune it. Add a motor, place a gear next to it, then press Run.",
    );
    return;
  }
  if (wheel(p)) {
    fields([
      ["teeth", p.kind === "gear" ? "Teeth" : "Pitch units"],
      ["angle", "Angle (rad)"],
    ]);
    toggle("motor", "Motor drive");
    if (p.motor)
      fields([
        ["rpm", "Speed (rpm)"],
        ["torque", "Torque (N·m)"],
      ]);
    const d = sim.drives.get(p);
    if (d.powered && !p.motor) {
      const button = document.createElement("button");
      button.textContent = "Edit motor " + d.root.id + " →";
      button.style.marginTop = "12px";
      button.onclick = () => choose(d.root.id);
      panel.append(button);
    } else
      info(
        p.motor
          ? "Use negative rpm to reverse."
          : "Unpowered wheel. Mesh gears or connect a belt to a motor.",
      );
  } else if (p.a) {
    info(
      "Connects " +
        names[sim.byId.get(p.a.id).kind] +
        " " +
        p.a.id +
        " to " +
        names[sim.byId.get(p.b.id).kind] +
        " " +
        p.b.id +
        ".",
    );
    if (p.kind === "spring")
      fields([
        ["length", "Rest (mm)"],
        ["stiffness", "Rate (N/m)"],
      ]);
    if (p.kind === "bar") fields([["length", "Length (mm)"]]);
    if (p.kind === "belt") info("Open belt • Equal rim speeds");
  } else {
    if (mobile(p)) fields([["mass", "Mass (kg)"]]);
    if (p.kind === "slider") toggle("vertical", "Vertical guide");
    if (p.kind === "pin")
      fields([
        ["x", "X (mm)"],
        ["y", "Y (mm)"],
      ]);
  }
}
limits.angle = [-tau, tau, 0.05];
function probe(p) {
  if (wheel(p)) return radial(p, p.angle, radius(p) - 10);
  if (p.a) return sim.anchor(p.b);
  return p;
}
function sample() {
  const p = sel();
  if (!p) return;
  const q = probe(p);
  let value = 0;
  if (p.a) value = distance(sim.anchor(p.a), q);
  else if (wheel(p)) value = sim.drives.get(p).rpm;
  else if (mobile(p)) value = Math.hypot(p.vx, p.vy);
  else value = p.y;
  traceRows.push([time, q.x, q.y, value]);
  if (traceRows.length > 1800) traceRows.shift();
}
function metrics() {
  const p = sel();
  $("csv").disabled = !p;
  let rows = [],
    metric = "";
  if (p) {
    if (wheel(p)) {
      const d = sim.drives.get(p);
      rows = [
        ["Pitch diameter", 2 * radius(p) + " mm"],
        ["Speed", fixed(d.rpm) + " rpm"],
        [
          "Direction",
          d.rpm === 0 ? "Stopped" : d.rpm > 0 ? "Clockwise" : "Anticlockwise",
        ],
        ["Input / output", fixed(1 / Math.abs(d.ratio), 3) + " : 1"],
        ["Ideal torque", fixed(d.torque) + " N·m"],
      ];
      metric = "Speed (rpm)";
    } else if (p.a) {
      const a = sim.anchor(p.a),
        b = sim.anchor(p.b),
        len = distance(a, b);
      rows = [
        ["Span", fixed(len) + " mm"],
        ["Angle", fixed((bearing(a, b) * 360) / tau, 1) + "°"],
      ];
      if (p.kind === "spring")
        rows.push([
          "Tension",
          fixed(((len - p.length) * p.stiffness) / 1000) + " N",
        ]);
      if (p.kind === "bar")
        rows.push(["Length error", fixed(len - p.length) + " mm"]);
      metric = "Span (mm)";
    } else {
      rows = [
        ["X", fixed(p.x) + " mm"],
        ["Y", fixed(p.y) + " mm"],
      ];
      if (mobile(p))
        rows.push(["Speed", fixed(Math.hypot(p.vx, p.vy), 1) + " mm/s"]);
      metric = mobile(p) ? "Speed (mm/s)" : "Y (mm)";
    }
  }
  $("metric").textContent = metric;
  $("readout").replaceChildren(
    ...rows.flatMap(([k, v]) => {
      const dt = document.createElement("dt"),
        dd = document.createElement("dd");
      dt.textContent = k;
      dd.textContent = v;
      return [dt, dd];
    }),
  );
  const plot = $("plot").getContext("2d");
  plot.clearRect(0, 0, 520, 128);
  const data = traceRows.slice(-150);
  if (!data.length) return;
  const values = data.map((row) => row[3]);
  const min = Math.min(0, ...values),
    max = Math.max(0, ...values);
  const y = (value) =>
    max === min ? 64 : 112 - (96 * (value - min)) / (max - min);
  plot.lineWidth = 2;
  plot.strokeStyle = "#c4d5ef";
  plot.beginPath();
  plot.moveTo(0, y(0));
  plot.lineTo(520, y(0));
  plot.stroke();
  plot.lineWidth = 4;
  plot.strokeStyle = "#2062d8";
  plot.beginPath();
  data.forEach(([t, x, yPos, v]) => plot.lineTo(520 - (time - t) * 104, y(v)));
  plot.stroke();
}

function pointer(event) {
  const box = board.getBoundingClientRect();
  return {
    x: view.x + (event.clientX - box.left - view.w / 2) / view.z,
    y: view.y + (event.clientY - box.top - view.h / 2) / view.z,
  };
}
function segmentDistance(q, a, b) {
  const d = Math.max(0.001, distance(a, b));
  const t = clamp(
    ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / (d * d),
    0,
    1,
  );
  return distance(q, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
}
function hitPart(q, bodiesOnly = false) {
  const range = Math.max(14, 10 / view.z);
  const reversed = [...model.parts].reverse();
  for (const p of reversed)
    if (
      !p.a &&
      !wheel(p) &&
      distance(q, p) < (p.kind === "slider" ? Math.max(36, range) : range)
    )
      return p;
  if (!bodiesOnly)
    for (const p of reversed)
      if (p.a) {
        const a = sim.anchor(p.a),
          b = sim.anchor(p.b);
        if (p.kind === "belt") {
          const first = sim.byId.get(p.a.id),
            last = sim.byId.get(p.b.id);
          const direction = bearing(a, b);
          const spread = Math.acos(
            clamp(
              (radius(first) - radius(last)) / (distance(a, b) || 1),
              -1,
              1,
            ),
          );
          for (const t of [direction + spread, direction - spread]) {
            if (
              segmentDistance(
                q,
                radial(a, t, radius(first)),
                radial(b, t, radius(last)),
              ) < range
            )
              return p;
          }
        } else if (segmentDistance(q, a, b) < range) return p;
      }
  return reversed.find((p) => wheel(p) && distance(p, q) <= radius(p) + 5);
}
function pickAnchor(q) {
  const p = hitPart(q, true);
  if (!p || (tool === "belt" && !wheel(p))) return;
  let fraction = 0,
    angle = 0;
  if (
    wheel(p) &&
    tool !== "belt" &&
    distance(p, q) > Math.min(11, radius(p) * 0.25)
  ) {
    fraction = clamp(distance(p, q) / radius(p), 0, 0.9);
    angle = bearing(p, q) - p.angle;
  }
  return { id: p.id, fraction, angle };
}
function snap(p, q) {
  Object.assign(p, { x: q.x, y: q.y });
  if (p.kind !== "gear") return;
  let best = clamp(24 / view.z, 12, 44),
    candidate;
  for (const other of model.parts) {
    if (other === p || other.kind !== "gear") continue;
    const desired = radius(other) + radius(p);
    const gap = Math.abs(distance(q, other) - desired);
    if (gap < best) {
      best = gap;
      candidate = radial(other, bearing(other, q), desired);
    }
  }
  if (candidate) {
    Object.assign(p, candidate);
    return true;
  }
  return false;
}
function add(p) {
  remember();
  model.parts.push(p);
  selected = p.id;
  commit();
  setTool("select");
}
function nextId() {
  return 1 + Math.max(0, ...model.parts.map((p) => p.id));
}
// Wait for a tap or a deliberate drag before editing. A second finger
// takes over the gesture until all fingers have lifted.
const touches = new Map();
let touchStart = null;
function pinchGeometry() {
  const [a, b] = touches.values();
  return {
    clientX: (a.clientX + b.clientX) / 2,
    clientY: (a.clientY + b.clientY) / 2,
    span: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
  };
}
function zoomAt(from, to, factor) {
  const before = pointer(from);
  view.z = zoom(view.z * factor);
  const after = pointer(to);
  view.x += before.x - after.x;
  view.y += before.y - after.y;
  autoFit = false;
}
board.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  board.focus({ preventScroll: true });
  board.setPointerCapture(event.pointerId);
  if (event.pointerType !== "touch") {
    if (!drag && !touches.size) beginDrag(event);
    return;
  }
  touches.set(event.pointerId, event);
  if (touches.size === 1) touchStart = event;
  else {
    touchStart = hover = null;
    endDrag();
  }
});
function beginDrag(event) {
  const q = pointer(event);
  if (tool === "ruler") {
    measurement = [q, q];
    drag = { kind: "ruler" };
    return;
  }
  if (tool === "select") {
    const part = hitPart(q);
    if (part) choose(part.id);
    if (part?.a) return;
    drag = part
      ? {
          kind: "part",
          part,
          dx: part.x - q.x,
          dy: part.y - q.y,
          start: q,
          moved: false,
        }
      : { kind: "pan", start: q };
    return;
  }
  if (model.parts.length >= 200) {
    notify("Project limit reached (200 parts).");
    return;
  }
  if (["bar", "spring", "belt"].includes(tool)) {
    const anchor = pickAnchor(q);
    if (!anchor) {
      notify(hints[tool]);
      return;
    }
    if (!pending) {
      pending = anchor;
      $("hint").textContent = "Choose the second attachment • Esc to cancel";
      return;
    }
    if (anchor.id === pending.id) {
      notify("Choose a different part.");
      return;
    }
    const a = { ...sim.anchor(pending), ...pending },
      b = { ...sim.anchor(anchor), ...anchor };
    if (distance(a, b) < 1) {
      notify("Move the attachments apart.");
      return;
    }
    if (tool !== "belt" && ![a, b].some((x) => mobile(sim.byId.get(x.id)))) {
      notify("Attach a rod or spring to at least one free joint or slider.");
      return;
    }
    add(connect(tool, nextId(), a, b));
    return;
  }
  const p = body(tool === "motor" ? "gear" : tool, nextId(), q.x, q.y);
  if (tool === "motor") p.motor = true;
  snap(p, q);
  add(p);
}
board.addEventListener("pointermove", (event) => {
  if (touches.size) {
    if (!touches.has(event.pointerId)) return;
    if (touches.size >= 2) {
      const before = pinchGeometry();
      touches.set(event.pointerId, event);
      const after = pinchGeometry();
      zoomAt(before, after, after.span / before.span);
      return;
    }
    touches.set(event.pointerId, event);
    if (touchStart) {
      if (Math.hypot(event.clientX - touchStart.clientX,
        event.clientY - touchStart.clientY) < 6) return;
      if (tool !== "select" && tool !== "ruler") return;
      beginDrag(touchStart);
      touchStart = null;
    }
    if (!drag) return;
  }
  const q = pointer(event);
  if (!drag) {
    hover = { ...q, anchor: pickAnchor(q) };
    return;
  }
  if (drag.kind === "pan") {
    autoFit = false;
    view.x += drag.start.x - q.x;
    view.y += drag.start.y - q.y;
  } else if (drag.kind === "ruler") measurement[1] = q;
  else {
    if (!drag.moved && distance(q, drag.start) * view.z < 3) return;
    if (!drag.moved) {
      remember();
      play(false);
      drag.moved = true;
    }
    const part = drag.part;
    const dest = { x: q.x + drag.dx, y: q.y + drag.dy };
    drag.snap = snap(part, dest);
    if (part.kind === "slider") rails.set(part.id, { ...part });
  }
});
function endDrag() {
  if (!drag) return;
  if (drag.moved) {
    // Moving a joint in design mode redefines the lengths of its attached rods.
    for (const l of model.parts) {
      if (
        l.kind === "bar" &&
        (l.a.id === drag.part.id || l.b.id === drag.part.id)
      ) {
        l.length = clamp(distance(sim.anchor(l.a), sim.anchor(l.b)), 1, 10000);
      }
    }
    commit();
  }
  drag = null;
}
function finishPointer(event) {
  if (event.pointerType === "touch") {
    if (!touches.delete(event.pointerId)) return;
    if (touchStart && event.type === "pointerup") beginDrag(event);
    touchStart = null;
  }
  endDrag();
}
for (const type of ["lostpointercapture", "pointerup", "pointercancel"])
  board.addEventListener(type, finishPointer);
board.addEventListener("pointerleave", () => {
  hover = null;
});
board.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    zoomAt(event, event, Math.exp(-event.deltaY * 0.0015));
  },
  { passive: false },
);

function advance() {
  if (!sim.step()) {
    reset();
    notify("Part out of range. Add a support or shorten the travel.");
    return false;
  }
  frame++;
  time = frame * dt;
  if (frame % 8 === 0) sample();
  return true;
}
function draw() {
  const w = view.w;
  render(ctx, {
    view,
    model,
    sim,
    selected: sel(),
    trace: $("trace").checked,
    labels: $("labels").checked,
    history: traceRows,
    hover,
    pending,
    tool,
    measurement,
    drag,
    rails,
  });
}
let lastReadout = 0;
function loop(now) {
  if (running) {
    accumulator +=
      Math.max(0, Math.min((now - lastTime) / 1000, 0.08)) *
      Number($("speed").value);
    while (accumulator >= dt) {
      if (!advance()) break;
      accumulator -= dt;
    }
  }
  lastTime = now;
  draw();
  if (now - lastReadout > 80) {
    lastReadout = now;
    $("time").textContent = time.toFixed(2) + " s";
    const scale =
      [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(
        (n) => n * view.z >= 48,
      ) || 5000;
    $("scale").style.width = scale * view.z + "px";
    $("scale").textContent = scale + " mm";
    let warning = [...sim.warnings].join(" ");
    if (
      sim.rods.some(
        ({ link }) =>
          Math.abs(
            distance(sim.anchor(link.a), sim.anchor(link.b)) - link.length,
          ) > 1,
      )
    ) {
      warning = "Rod length mismatch. Check joint positions and constraints.";
    }
    $("alert").textContent = now < noticeUntil ? notice : warning;
    if (!$("inspector").hidden) metrics();
  }
  requestAnimationFrame(loop);
}
function download(blob, file) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function validate({ parts, gravity, drag }) {
  const check = (value) => {
    if (!value) throw Error("Invalid project");
  };
  const valid = (key, value) =>
    Number.isFinite(value) &&
    value >= limits[key][0] &&
    value <= limits[key][1];
  check(
    Array.isArray(parts) &&
      parts.length <= 200 &&
      valid("gravity", gravity) &&
      valid("drag", drag),
  );
  const ids = new Set();
  const result = [];
  for (const p of parts) {
    const { kind, id } = p;
    check(Number.isInteger(id) && id > 0 && id < 1e9 && !ids.has(id));
    ids.add(id);
    if (!["gear", "pulley", "pin", "mass", "slider"].includes(kind)) continue;
    check(valid("x", p.x) && valid("y", p.y));
    const copy = body(kind, id, p.x, p.y);
    if (wheel(copy)) {
      check(
        valid("teeth", p.teeth) &&
          Number.isInteger(p.teeth) &&
          valid("rpm", p.rpm) &&
          valid("torque", p.torque) &&
          Number.isFinite(p.angle),
      );
      Object.assign(copy, {
        teeth: p.teeth,
        rpm: p.rpm,
        torque: p.torque,
        angle: p.angle % tau,
        motor: !!p.motor,
      });
    }
    if (mobile(copy)) {
      check(valid("mass", p.mass));
      copy.mass = p.mass;
      copy.vertical = !!p.vertical;
    }
    result.push(copy);
  }
  for (const p of parts) {
    if (result.some((el) => el.id === p.id)) continue;
    check(["bar", "spring", "belt"].includes(p.kind));
    const ends = [p.a, p.b].map((a) => {
      const base = result.find((x) => x.id === a.id);
      check(
        base &&
          !base.a &&
          Number.isFinite(a.angle) &&
          Number.isFinite(a.fraction) &&
          a.fraction >= 0 &&
          a.fraction <= 1,
      );
      if (p.kind === "belt") check(wheel(base) && a.fraction === 0);
      return { id: base.id, angle: a.angle, fraction: a.fraction };
    });
    check(
      ends[0].id !== ends[1].id &&
        valid("length", p.length) &&
        valid("stiffness", p.stiffness),
    );
    result.push({
      id: p.id,
      kind: p.kind,
      a: ends[0],
      b: ends[1],
      length: p.length,
      stiffness: p.stiffness,
    });
  }
  return { parts: result, drag, gravity };
}
$("csv").onclick = () => {
  const rows = traceRows.map((row) => row.map((x) => x.toFixed(5)).join(","));
  rows.unshift("time_s,x_mm,y_mm," + $("metric").textContent);
  download(
    new Blob([rows.join("\n")], { type: "text/csv" }),
    "part-" + selected + ".csv",
  );
};
$("png").onclick = () => {
  draw();
  board.toBlob((blob) => {
    if (blob) download(blob, "mechanism.png");
  });
};
$("save").onclick = () => {
  download(
    new Blob([JSON.stringify(design, null, 2)], { type: "application/json" }),
    "mechanism.json",
  );
};
$("open").onclick = () => $("input").click();
$("input").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    if (file.size > 1e6) throw Error("Project too large");
    const data = validate(JSON.parse(await file.text()));
    remember();
    load({ model: data, selected: data.parts[0]?.id });
    notify("Project loaded.");
  } catch {
    notify("Choose a valid Mechanical Sandbox JSON file.");
  }
};
$("undo").onclick = () => historyStep(undo, redo);
$("redo").onclick = () => historyStep(redo, undo);
$("remove").onclick = remove;
$("run").onclick = () => play(!running);
$("step").onclick = () => {
  play(false);
  for (let i = 0; i < 8; i++) if (!advance()) break;
};
$("reset").onclick = reset;
$("fit").onclick = fit;
for (const [id, factor] of [["minus", 1 / 1.3], ["plus", 1.3]]) {
  $(id).onclick = () => {
    autoFit = false;
    view.z = zoom(view.z * factor);
  };
}
for (const k of ["gravity", "drag"])
  $(k).onchange = () => change(model, k, $(k).valueAsNumber);
function chooseExample(name) {
  remember();
  load(example(name));
  play(name !== "empty");
}
$("example").onchange = (e) => chooseExample(e.target.value);
$("next").onclick = () => {
  const index = choices.findIndex(([key]) => key === currentExample);
  chooseExample(choices[(index + 1) % choices.length][0]);
};
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input,select,textarea") || drag || e.altKey) return;
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (key === "z") $(e.shiftKey ? "redo" : "undo").click();
    else if (key === "y") $("redo").click();
    else if (key === "s") $("save").click();
    else return;
  } else if (key === " " && !e.target.matches("button")) $("run").click();
  else if (key === "escape") {
    if (!$("tools").hidden || !$("actions").hidden) closeMenus();
    else if (compact.matches && !$("inspector").hidden) panel("inspect", false);
    else if (root.classList.contains("focus-mode") && !document.fullscreenElement)
      fullscreenUI(false);
    else setTool("select");
  } else if (key === "delete" || key === "backspace") remove();
  else if (key === ".") $("step").click();
  else if (key === "r") reset();
  else if (key === "f") fit();
  else if (shortcut.includes(key)) setTool(toolKeys[shortcut.indexOf(key)]);
  else return;
  e.preventDefault();
});
load(example("press"));
resize();
new ResizeObserver(resize).observe(board);
play(!matchMedia("(prefers-reduced-motion: reduce)").matches);
requestAnimationFrame(loop);
