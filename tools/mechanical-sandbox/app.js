import {
  obstacle,
  railPart,
  trackPath,
  nearest,
  bendHandle,
} from "./tracks.js";
import { bounds } from "./workshops.js";
import { library, showExample, choices } from "./library.js";
import {
  assembly,
  duplicate,
  without,
  limits,
  validate,
  shareHash,
  fromHash,
} from "./project.js";
import { layer, geared, spacing, sameShaft } from "./transmission.js";
import { planetary, guided, sizeStage } from "./machines.js";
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
  marble: "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M6 11a6 6 0 0 1 5-5",
  track: "M2 4q10 24 20 0M2 10q10 24 20 0",
  flipper: "M7 21a5 5 0 1 1-3-9L18 4q5-1 3 4ZM7 16h.2",
  bumper:
    "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M12 6l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z",
  ring: "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M5 9h3V6h8v3h3v6h-3v3H8v-3H5Z",
  shaft:
    "M3 6a9 4 0 1 0 18 0a9 4 0 1 0-18 0M3 12a9 4 0 0 0 18 0M3 18a9 4 0 0 0 18 0M12 6v13",
  rack: "M2 19h20M2 16v-3h4v3h4v-3h4v3h4v-3h4v3M17 7a5 5 0 1 1-10 0a5 5 0 1 1 10 0",
  cam: "M7 12Q12 -6 18 11A7 7 0 1 1 7 12M14 16a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
  planetary:
    "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M12 5v7l6 4M12 12l-6 4M12 6h.1M6 16h.1M18 16h.1",
  multi: "M3 3h12v12H3z M18 9h3v12H9v-3 M6 9l2 2 4-5",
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
  bar: "Beam",
  spring: "Spring",
  ruler: "Ruler",
  ring: "Ring",
  shaft: "Shaft",
  rack: "Rack",
  cam: "Cam",
  planetary: "Planet",
  multi: "Select+",
  marble: "Ball",
  track: "Track",
  bumper: "Bumper",
  flipper: "Flipper",
};
const hints = {
  marble: "Place a marble. Adjust its size and launch speed in Edit.",
  track: "Drag or tap two points to draw a track.",
  bumper: "Place a bumper. Adjust the kick in Edit.",
  flipper: "Draw from pivot to tip. Point right for a left flipper.",
  ring: "Place an internal gear. Snap a smaller gear inside its rim.",
  shaft: "Tap a wheel to stack a second gear on its shaft.",
  rack: "Tap a gear to attach a rack, or an empty spot for a powered pair.",
  cam: "Place an eccentric cam with a guided follower.",
  planetary:
    "Place a planetary set. Select the carrier to change the held member.",
  multi: "Tap parts to select a group. Drag a selected body to move it.",
  select: "Drag parts or grid • Pinch or scroll to zoom",
  gear: "Click near a gear to mesh it. Pitch circles snap into place.",
  motor:
    "Click to place a powered gear. Enable Motor on any wheel to drive it.",
  pulley: "Place a pulley, then connect it to another wheel with a belt.",
  pin: "Place a fixed pivot for a rod or spring.",
  mass: "Place a free joint, then connect a rod or spring.",
  slider: "Place a carriage. Change its direction in the inspector.",
  belt: "Select two wheels to link their hubs.",
  bar: "Connect a joint or slider to a part, crank pin or point along a beam.",
  spring: "Select two parts to connect them with a spring.",
  ruler: "Drag between two points to measure their distance.",
};
const shortcut = "vgmpbajsltkiqdcnuohye";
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
  if (
    compact.matches &&
    !e.target.closest("aside, #inspect, #board, .zoom, .transport, #layers")
  )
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
const selection = new Set();
let pinned = null,
  activeLayer = 0;
const partName = (p) =>
  p.label ||
  (p.marble ? "Ball " + p.id : "") ||
  (p.kind === "carrier"
    ? "Carrier"
    : p.driver
      ? p.vertical
        ? "Follower"
        : "Rack"
      : names[p.kind]) +
    " " +
    p.id;
const visible = (p) => !activeLayer || layer(p) === activeLayer;
const storageKey = "mechanics.autosave.v2";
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
  releasePaddles();
  $("finishTrack").hidden = k !== "track";
  tool = k;
  fieldControls();
  $("multi").checked = k === "multi";
  if (k !== "multi") selection.clear();
  selectionUI();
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
  cradle: [-245, -30, 485, 350],
  rackDrive: [-400, -90, 400, 160],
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
    if (railPart(p)) {
      for (const pt of trackPath(p)) {
        left = Math.min(left, pt.x - p.size - 12);
        right = Math.max(right, pt.x + p.size + 12);
        top = Math.min(top, pt.y - p.size - 12);
        bottom = Math.max(bottom, pt.y + p.size + 12);
      }
      continue;
    }
    if (p.arm) {
      const parent = sim.byId.get(p.arm);
      const reach = p.reach + Math.max(p.hand || 0, radius(p)) + 20;
      left = Math.min(left, parent.x - reach);
      right = Math.max(right, parent.x + reach);
      top = Math.min(top, parent.y - reach);
      bottom = Math.max(bottom, parent.y + reach);
      continue;
    }
    const r = wheel(p)
      ? Math.max(p.hand || 0, radius(p) + (p.lift || 0)) + 20
      : (p.size || 13) + 13;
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
  autosave();
}
function rebuild() {
  sim = assemble(model);
  releasePaddles();
  fieldControls();
  time = frame = 0;
  traceRows = [];
  rails = new Map(
    model.parts.filter((p) => p.kind === "slider").map((p) => [p.id, { ...p }]),
  );
  updateEditor();
  sample();
}
function commit(save = true) {
  pending = hover = null;
  // Keep a live pinball launch lane in place while editing other parts.
  const field = sim?.field;
  if (
    field?.ball &&
    !field.ready &&
    model.parts.includes(field.ball) &&
    !picked().has(field.ball.id)
  )
    Object.assign(field.ball, field.spawn);
  for (const p of model.parts)
    if (mobile(p)) {
      p.vx = p.vy = 0;
      delete p.px;
      delete p.py;
    }
  rebuild();
  design = clone(model);
  if (save) autosave();
}
function autosave() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(design));
    $("restore").disabled = false;
  } catch {
    notify("Autosave unavailable. Use File → Save.");
  }
}
let currentExample = "";
function load(state) {
  currentExample = state.example || "";
  showExample(currentExample);
  inspectorPage("editPage");
  activeLayer = 0;
  pinned = null;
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
  commit(false);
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
function inspectorPage(id) {
  for (const button of $("pages").children) {
    const target = button.getAttribute("aria-controls");
    $(target).hidden = target !== id;
    button.setAttribute("aria-pressed", target === id);
  }
  $("inspector").scrollTop = 0;
}
for (const button of $("pages").children)
  button.onclick = () => inspectorPage(button.getAttribute("aria-controls"));
function selectionUI() {
  $("selection").hidden = tool !== "multi";
  $("count").textContent = selection.size + " picked";
  $("copyParts").disabled = $("deleteParts").disabled = !selection.size;
}
function picked() {
  return selection.size ? selection : new Set(selected ? [selected] : []);
}
function remove() {
  const ids = picked();
  if (!ids.size) return;
  const parts = without(model.parts, ids);
  if (model.parts.some((p) => p.locked && !parts.includes(p)))
    return notify("Unlock before deleting.");
  remember();
  play(false);
  model.parts = parts;
  selected = null;
  setTool("select");
  commit();
}
function copySelection() {
  const group = assembly(model.parts, picked());
  const bodies = group.filter((p) => !p.a);
  if (!bodies.length) return notify("Select bodies to duplicate.");
  const width =
    Math.max(...bodies.map((p) => p.x + (wheel(p) ? radius(p) : 35))) -
    Math.min(...bodies.map((p) => p.x - (wheel(p) ? radius(p) : 35)));
  const copies = duplicate(model.parts, picked(), width + 60, 0);
  if (!copies.length)
    return notify("Include the connected parts and their drivers.");
  if (!room(copies.length)) return;
  remember();
  play(false);
  model.parts.push(...copies);
  selected = copies.find((p) => !p.a).id;
  selection.clear();
  for (const p of copies) selection.add(p.id);
  setTool("multi");
  commit();
  fit();
}
$("copyParts").onclick = copySelection;
$("deleteParts").onclick = remove;
$("done").onclick = () => setTool("select");
$("multi").onchange = () => setTool($("multi").checked ? "multi" : "select");
$("parts").onchange = () => {
  const id = Number($("parts").value);
  if (!id) return;
  activeLayer = 0;
  choose(id);
  updateEditor();
};
$("layers").onchange = () => {
  activeLayer = Number($("layers").value);
  setTool("select");
};
function refreshControls(p) {
  if (!sim.byId.has(pinned)) pinned = null;
  $("csv").disabled = $("compare").disabled = !p;
  $("unpin").hidden = !pinned;
  $("reference").textContent = pinned
    ? "Orange · " + partName(sim.byId.get(pinned))
    : "";
  $("physics").checked = !!model.physics;
  $("physical").hidden = !model.physics;
  $("collisions").checked = !!model.collisions;
  $("restitution").value = model.restitution ?? 0.8;
  const levels = [...new Set(model.parts.map(layer))].sort((a, b) => a - b);
  if (!levels.includes(activeLayer)) activeLayer = 0;
  $("layers").replaceChildren(
    new Option("All layers", "0"),
    ...levels.map((n) => new Option("Layer " + n, n)),
  );
  $("layers").value = String(activeLayer);
  $("layers").hidden = !levels.some((n) => n > 1);
  $("parts").replaceChildren(
    new Option("Choose a part…", ""),
    ...model.parts.map(
      (q) =>
        new Option(
          "L" +
            layer(q) +
            " · " +
            partName(q) +
            (q.shaft ? " · Shaft " + q.shaft : ""),
          q.id,
        ),
    ),
  );
  $("parts").value = p?.id ?? "";
  selectionUI();
}
for (const key of ["physics", "collisions", "restitution"])
  $(key).onchange = () =>
    change(
      model,
      key,
      key === "restitution" ? $(key).valueAsNumber : $(key).checked,
    );
function room(n) {
  if (model.parts.length + n <= 200) return true;
  notify("Project limit reached (200 parts).");
  return false;
}
function create(kind, x, y, teeth, rpm) {
  const p = body(kind, nextId(), x, y);
  if (teeth) p.teeth = teeth;
  if (rpm) Object.assign(p, { motor: true, rpm });
  p.layer = activeLayer || 1;
  model.parts.push(p);
  return p;
}
function finishBuild(p) {
  selected = p.id;
  activeLayer = 0;
  setTool("select");
  inspectorPage("editPage");
  commit();
}
function stack(p, kind = "gear", independent = false) {
  if (!room(1)) return;
  const used = new Set(
    model.parts.filter((q) => wheel(q) && distance(p, q) < 0.01).map(layer),
  );
  let level = 1;
  while (used.has(level)) level++;
  if (level > 12) return notify("All 12 layers are occupied here.");
  remember();
  play(false);
  const q = create(kind, p.x, p.y);
  if (kind === "gear")
    q.teeth = Math.max(8, Math.min(24, Math.floor(p.teeth / 2)));
  q.layer = level;
  if (!independent) {
    if (!p.shaft) p.shaft = nextShaft();
    q.shaft = p.shaft;
  }
  if (p.arm) Object.assign(q, { arm: p.arm, phase: p.phase, reach: p.reach });
  finishBuild(q);
  panel("inspect", true);
}
function nextShaft() {
  return Math.max(0, ...model.parts.map((p) => p.shaft || 0)) + 1;
}
function translate(part, dx, dy) {
  const group = assembly(
    model.parts,
    selection.has(part.id) ? selection : new Set([part.id]),
  );
  if (group.some((p) => p.locked)) return;
  for (const p of group)
    if (!p.a) {
      p.x += dx;
      p.y += dy;
      if (p.kind === "slider") rails.set(p.id, { ...p });
    }
}
function adjustBeams() {
  const moved = new Set(assembly(model.parts, picked()).map((p) => p.id));
  for (const l of model.parts)
    if (l.kind === "bar" && (moved.has(l.a.id) || moved.has(l.b.id)))
      l.length = clamp(distance(sim.anchor(l.a), sim.anchor(l.b)), 1, 10000);
}
function change(target, key, value) {
  if (limits[key]) {
    const [min, max] = limits[key];
    value = Number.isFinite(value) ? clamp(value, min, max) : target[key];
    if (["teeth", "layer"].includes(key)) value = Math.round(value);
  }
  if (target.locked && key !== "locked") {
    notify("Unlock to edit this part.");
    updateEditor();
    return;
  }
  if (target[key] !== value) {
    remember();
    if (["x", "y"].includes(key)) {
      translate(
        target,
        key === "x" ? value - target.x : 0,
        key === "y" ? value - target.y : 0,
      );
      adjustBeams();
    } else if (key === "layer") {
      for (const p of model.parts)
        if (
          p === target ||
          (target.stage && p.stage === target.stage) ||
          p.driver === target.id
        )
          p.layer = value;
      if (activeLayer) activeLayer = value;
    } else if (key === "teeth") resizeWheel(model.parts, target, value);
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
  $("title").textContent = p ? partName(p) : "Selection";
  refreshControls(p);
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
      el.value = fixed(p[key] ?? (key === "layer" ? 1 : 0), 4);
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
  const row = () => {
    const el = document.createElement("div");
    el.className = "row";
    panel.append(el);
    return el;
  };
  const button = (parent, text, fn) => {
    const btn = document.createElement("button");
    btn.textContent = text;
    btn.onclick = fn;
    parent.append(btn);
  };
  const actions = row();
  if (!p.a) button(actions, "Duplicate", copySelection);
  button(actions, p.locked ? "Unlock" : "Lock", () =>
    change(p, "locked", !p.locked),
  );
  if (p.locked) {
    info("Unlock to edit or move this part.");
    return;
  }
  if (!p.driver) fields([["layer", "Depth layer"]]);
  if (!p.a) {
    const tags = row();
    const label = document.createElement("input");
    Object.assign(label, {
      type: "text",
      value: p.label || "",
      placeholder: "Part name",
      maxLength: 36,
    });
    label.setAttribute("aria-label", "Part name");
    label.onchange = () => change(p, "label", label.value.trim());
    tags.append(label);
    if (wheel(p) || p.kind === "mass" || obstacle(p)) {
      const color = document.createElement("input");
      Object.assign(color, { type: "color", value: p.color || "#439ee7" });
      color.setAttribute("aria-label", "Part colour");
      color.onchange = () => change(p, "color", color.value);
      tags.append(color);
    }
  }
  if (wheel(p)) {
    const shaft = row();
    button(shaft, "+ Gear", () => stack(p));
    button(shaft, "+ Pulley", () => stack(p, "pulley"));
    button(shaft, "+ Cam", () => stack(p, "cam"));
    if (!p.arm)
      button(row(), "+ Independent axis", () => stack(p, "gear", true));
    info(
      "Stack on " +
        (p.shaft ? "shaft " + p.shaft : "this shaft") +
        " or add an independent axis.",
    );
    if (p.shaft) {
      const siblings = model.parts.filter((q) => q !== p && sameShaft(p, q));
      const related = row();
      for (const q of siblings)
        button(related, "L" + layer(q) + " · " + partName(q), () =>
          choose(q.id),
        );
      button(related, "Detach", () => change(p, "shaft", null));
    }
    const coaxial = model.parts.filter(
      (q) =>
        wheel(q) &&
        q !== p &&
        !sameShaft(p, q) &&
        distance(p, q) < 0.01 &&
        p.arm === q.arm,
    );
    if (coaxial.length) {
      const options = document.createElement("select");
      options.append(
        new Option("Couple to another shaft…", ""),
        ...coaxial.map(
          (q) => new Option(partName(q) + " · L" + layer(q), q.id),
        ),
      );
      options.setAttribute("aria-label", "Couple shaft");
      options.onchange = () => {
        const q = sim.byId.get(+options.value);
        if (!q) return;
        remember();
        const shaft = q.shaft || nextShaft();
        for (const other of model.parts.filter((other) => sameShaft(p, other)))
          other.shaft = shaft;
        q.shaft = shaft;
        commit();
      };
      panel.append(options);
    }
    if (
      !p.stage &&
      !p.shaft &&
      !model.parts.some((q) => q.arm === p.id || q.driver === p.id)
    ) {
      const mount = document.createElement("select");
      mount.setAttribute("aria-label", "Shaft mount");
      mount.append(new Option("Fixed centre", ""));
      for (const q of model.parts)
        if (
          wheel(q) &&
          q !== p &&
          !q.arm &&
          distance(q, p) >= 1 &&
          distance(q, p) <= 10000
        )
          mount.append(new Option("Orbit " + partName(q), q.id));
      mount.value = p.arm || "";
      mount.onchange = () => {
        const parent = sim.byId.get(+mount.value);
        remember();
        if (parent)
          Object.assign(p, {
            arm: parent.id,
            reach: distance(p, parent),
            phase: bearing(parent, p) - parent.angle,
          });
        else {
          delete p.arm;
          delete p.phase;
          delete p.reach;
        }
        commit();
        fit();
      };
      if (mount.options.length > 1 || p.arm) panel.append(mount);
    }
    if (p.stage) {
      const carrier = sim.byId.get(p.stage);
      const held = document.createElement("select");
      held.setAttribute("aria-label", "Held member");
      for (const k of ["ring", "sun", "carrier"])
        held.append(new Option("Hold " + k, k));
      held.value = carrier.hold;
      held.onchange = () => {
        const sun = sim.byId.get(carrier.sun),
          ring = sim.byId.get(carrier.annulus);
        const source = [sun, ring, carrier].find((q) => q.motor);
        remember();
        carrier.hold = held.value;
        if (source === { sun, ring, carrier }[held.value]) {
          source.motor = false;
          Object.assign(held.value === "sun" ? ring : sun, {
            motor: true,
            rpm: source.rpm,
            torque: source.torque,
          });
        }
        commit();
      };
      panel.append(held);
      const planets = model.parts.filter(
        (q) => q.arm === carrier.id && q.planet,
      );
      if (planets.length) {
        const sizes = document.createElement("div");
        sizes.className = "fields";
        const inputs = [
          ["Sun teeth", sim.byId.get(carrier.sun)],
          ["Planet teeth", planets[0]],
        ].map(([name, q]) => {
          const label = document.createElement("label");
          const input = document.createElement("input");
          Object.assign(input, {
            type: "number",
            min: 8,
            max: 184,
            value: q.teeth,
          });
          label.append(name, input);
          sizes.append(label);
          return input;
        });
        panel.append(sizes);
        button(row(), "Resize planetary set", () => {
          const next = clone(model);
          const error = sizeStage(
            next.parts,
            next.parts.find((q) => q.id === carrier.id),
            ...inputs.map((el) => el.valueAsNumber),
          );
          if (error) return notify(error);
          remember();
          model = next;
          commit();
          fit();
        });
      }

      info(
        "Planetary set · " +
          (p.kind === "carrier" ? "Carrier" : p.teeth + " teeth") +
          " · Delete removes the set.",
      );
    } else {
      fields([
        ["teeth", geared(p) ? "Teeth" : "Pitch units"],
        ["angle", "Angle (rad)"],
      ]);
      if (p.kind === "cam") fields([["lift", "Eccentricity (mm)"]]);
      if (
        ["gear", "cam"].includes(p.kind) &&
        !p.arm &&
        !model.parts.some((q) => q.driver === p.id)
      )
        button(row(), p.kind === "cam" ? "+ Follower" : "+ Rack", () => {
          if (room(1)) {
            remember();
            finishBuild(guided(create, p));
          }
        });
    }
    fields([["hand", "Hand (mm)"]]);
    if (!p.planet) toggle("motor", "Motor drive");
    if (p.motor)
      fields([
        ["rpm", "Speed (rpm)"],
        ["torque", "Torque (N·m)"],
      ]);
    if (model.physics)
      fields([
        ["inertia", "Inertia (kg·m²)"],
        ["load", "Load (N·m)"],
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
          : p.stage
            ? "Held member or unpowered stage."
            : model.physics
              ? "Free shaft. A spring or load can affect its speed."
              : "Unpowered wheel. Mesh gears or connect a belt to a motor.",
      );
  } else if (p.a) {
    info(
      "Connects " +
        (names[sim.byId.get(p.a.id).kind] || "Carrier") +
        " " +
        p.a.id +
        " to " +
        (names[sim.byId.get(p.b.id).kind] || "Carrier") +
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
    for (const endpoint of [p.a, p.b])
      if (sim.byId.get(endpoint.id).kind === "bar") {
        const label = document.createElement("label");
        label.className = "toggle";
        const input = document.createElement("input");
        Object.assign(input, {
          type: "number",
          min: 0,
          max: 100,
          step: 0.5,
          value: fixed(endpoint.fraction * 100),
        });
        input.onchange = () => {
          if (!Number.isFinite(input.valueAsNumber)) return;
          remember();
          endpoint.fraction = clamp(input.valueAsNumber / 100, 0, 1);
          if (p.kind === "bar")
            p.length = clamp(
              distance(sim.anchor(p.a), sim.anchor(p.b)),
              1,
              10000,
            );
          commit();
        };
        label.append("Beam " + endpoint.id + " (%)", input);
        panel.append(label);
      }
    if (p.kind === "belt") info("Open belt • Equal rim speeds");
  } else {
    if (obstacle(p)) {
      fields([
        ["size", railPart(p) ? "Half width (mm)" : "Radius (mm)"],
        ["bounce", "Bounce"],
      ]);
      if (railPart(p))
        fields([
          ["dx", "Span X (mm)"],
          ["dy", "Span Y (mm)"],
        ]);
      if (p.kind === "track") {
        fields([["bend", "Bend (mm)"]]);
        info(
          "Drag the gold handle to bend the track or an end to change its slope.",
        );
      }
      if (p.kind === "bumper") fields([["kick", "Kick (mm/s)"]]);
      if (p.kind === "flipper")
        info(
          "The first point is the pivot. A right-pointing paddle uses the left control.",
        );
    }
    if (p.marble) {
      fields([["launch", "Launch (mm/s)"]]);
      info(
        "Zero drops immediately. A positive speed enables Launch on the first launching ball.",
      );
    }
    if (mobile(p))
      fields([
        ["mass", "Mass (kg)"],
        ...(p.kind === "mass" ? [["size", "Radius (mm)"]] : []),
      ]);
    if (p.kind === "slider" && !p.driver) toggle("vertical", "Vertical guide");
    if (p.driver) info("Driven by " + partName(sim.byId.get(p.driver)));
  }
  if (!p.a && !p.driver && !p.arm && !p.locked)
    fields([
      ["x", "X (mm)"],
      ["y", "Y (mm)"],
    ]);
}
function probe(p) {
  if (wheel(p))
    return p.hand
      ? radial(p, p.angle - Math.PI / 2, p.hand)
      : radial(p, p.angle, radius(p) - 10);
  if (p.a) return sim.anchor(p.b);
  return p;
}
function reading(p) {
  const q = probe(p);
  if (p.a) return [q.x, q.y, distance(sim.anchor(p.a), q), "Span (mm)"];
  if (wheel(p)) return [q.x, q.y, sim.drives.get(p).rpm, "Speed (rpm)"];
  if (mobile(p)) return [q.x, q.y, Math.hypot(p.vx, p.vy), "Speed (mm/s)"];
  return [q.x, q.y, p.y, "Y (mm)"];
}
function sample() {
  const p = sel(),
    ref = sim.byId.get(pinned);
  if (!p) return;
  const row = [time, ...reading(p).slice(0, 3)];
  if (ref) row.push(...reading(ref).slice(0, 3));
  traceRows.push(row);
  if (traceRows.length > 1800) traceRows.shift();
}
function pin(id) {
  pinned = id;
  traceRows = [];
  sample();
  refreshControls(sel());
}
$("compare").onclick = () => pin(selected);
$("unpin").onclick = () => pin(null);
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
        ["Speed", Number(d.rpm.toPrecision(5)) + " rpm"],
        [
          "Direction",
          d.rpm === 0 ? "Stopped" : d.rpm > 0 ? "Clockwise" : "Anticlockwise",
        ],
        ["Input / output", fixed(1 / Math.abs(d.ratio), 3) + " : 1"],
        ["Ideal torque", fixed(d.torque) + " N·m"],
        ...(model.physics
          ? [
              ["Drive torque", fixed(d.applied || 0, 3) + " N·m"],
              [
                "Kinetic energy",
                fixed(0.5 * p.inertia * ((d.rpm * tau) / 60) ** 2, 4) + " J",
              ],
            ]
          : []),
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
  const ref = sim.byId.get(pinned);
  const sameUnits = ref && p && reading(ref)[3] === metric;
  if (ref && p) {
    const r = reading(ref);
    rows.push(["Pinned · " + r[3], fixed(r[2], 4)]);
    if (wheel(p) && wheel(ref)) {
      const a = sim.drives.get(ref),
        b = sim.drives.get(p);
      if (a.root === b.root)
        rows.push([
          "Pinned / selected",
          Number((a.ratio / b.ratio).toPrecision(5)) + " : 1",
        ]);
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
  const values = data.flatMap((row) =>
    sameUnits ? [row[3], row[6]] : [row[3]],
  );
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
  if (sameUnits) {
    plot.strokeStyle = "#d6740c";
    plot.beginPath();
    for (const row of data) plot.lineTo(520 - (time - row[0]) * 104, y(row[6]));
    plot.stroke();
  }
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
  const ordered = model.parts
    .filter(visible)
    .sort((a, b) => layer(a) - layer(b))
    .reverse();
  for (const level of new Set(ordered.map(layer))) {
    const reversed = ordered.filter((p) => layer(p) === level);
    if (!bodiesOnly) {
      const ball = reversed.find(
        (p) => p.kind === "mass" && distance(q, p) < Math.max(p.size, range),
      );
      if (ball) return ball;
      const guide = reversed.find(
        (p) =>
          obstacle(p) &&
          nearest(sim.field.byId.get(p.id).points, q).d <= p.size + range * 0.7,
      );
      if (guide) return guide;
    }
    for (const p of reversed) {
      if (
        p.driver &&
        !p.vertical &&
        Math.abs(q.x - p.x) <= 60 * Math.PI &&
        Math.abs(q.y - p.y + 10) < 24
      )
        return p;
    }
    for (const p of reversed)
      if (
        !p.a &&
        !wheel(p) &&
        !obstacle(p) &&
        distance(q, p) < Math.max(range, p.kind === "slider" ? 36 : p.size || 0)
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
    const hit = reversed.find((p) => {
      if (!wheel(p)) return false;
      if (p.kind === "ring")
        return Math.abs(distance(p, q) - radius(p) - 6) < Math.max(16, range);
      if (p.kind === "carrier")
        return (
          distance(p, q) < range ||
          model.parts.some(
            (planet) =>
              planet.arm === p.id &&
              segmentDistance(q, p, planet) < range &&
              distance(q, planet) > radius(planet),
          )
        );
      if (p.kind === "cam")
        return distance(q, radial(p, p.angle, p.lift)) <= radius(p);
      return distance(p, q) <= radius(p) + 5;
    });
    if (hit) return hit;
  }
}
function pickAnchor(q) {
  if (tool === "bar" || tool === "spring") {
    for (const beam of model.parts.filter(
      (p) => p.kind === "bar" && visible(p),
    )) {
      if (sim.byId.get(beam.a.id).a || sim.byId.get(beam.b.id).a) continue;
      const a = sim.anchor(beam.a),
        b = sim.anchor(beam.b);
      if (segmentDistance(q, a, b) > Math.max(13, 9 / view.z)) continue;
      const f =
        ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) /
        Math.max(1, distance(a, b) ** 2);
      if (f > 0.06 && f < 0.94) return { id: beam.id, fraction: f, angle: 0 };
    }
  }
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
  if ($("snapGrid").checked) {
    q.x = Math.round(q.x / 25) * 25;
    q.y = Math.round(q.y / 25) * 25;
  }
  Object.assign(p, { x: q.x, y: q.y });
  if (!geared(p) || selection.size > 1 || p.stage) return;
  let best = clamp(24 / view.z, 12, 44),
    candidate;
  for (const other of model.parts) {
    if (
      other.id === p.id ||
      !geared(other) ||
      other.arm ||
      sameShaft(other, p) ||
      layer(other) !== layer(p)
    )
      continue;
    if (
      (other.kind === "ring" && other.teeth <= p.teeth) ||
      (p.kind === "ring" && p.teeth <= other.teeth)
    )
      continue;
    const desired = spacing(other, p);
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
  if (p.marble) {
    if (model.parts.every(obstacle)) {
      if (!model.gravity) model.gravity = 2;
      model.physics = true;
      model.collisions = true;
    } else if (!model.gravity)
      notify("Set gravity in Physics to drop the ball.");
  }
  p.layer = activeLayer || p.layer || 1;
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
    endDrag(true);
  }
});
function fieldControls() {
  const f = sim?.field;
  const enabled = tool === "select" && !!(f?.flippers || f?.ball);
  $("paddles").hidden = !enabled;
  $("left").hidden = $("right").hidden = !f?.flippers;
  $("launch").hidden = !f?.ball;
  $("points").hidden = !enabled;
  if (!enabled) return;
  const count = f.shots + Number(f.ready);
  const label = f.finished
    ? "Final"
    : f.round
      ? "Ball " + count + "/3"
      : f.ball
        ? "Ball " + count
        : "";
  $("points").textContent = (label ? label + " · " : "") + f.score + " pts";
  $("launch").disabled = !f.ready;
  $("launch").textContent = f.finished
    ? "Play again"
    : f.ready
      ? "Launch"
      : "In play";
}
function fire() {
  if (!sim.field?.ready || tool !== "select") return;
  play(true);
  sim.field.launch();
  traceRows = [];
  fieldControls();
}
$("launch").onclick = fire;
function paddle(side, pressed) {
  if (!sim?.field?.flippers || tool !== "select") return;
  if (pressed && !running) play(true);
  sim.field.controls[side] = pressed;
  $(side).classList.toggle("pressed", pressed);
}
for (const side of ["left", "right"]) {
  const btn = $(side);
  btn.onpointerdown = (e) => {
    btn.setPointerCapture(e.pointerId);
    paddle(side, true);
  };
  btn.onlostpointercapture =
    btn.onpointercancel =
    btn.onpointerup =
      () => paddle(side, false);
  btn.onkeydown = (e) => {
    if (e.key === " ") {
      e.preventDefault();
      paddle(side, true);
    }
  };
  btn.onkeyup = (e) => {
    if (e.key === " ") paddle(side, false);
  };
}
const arrows = { ArrowLeft: "left", ArrowRight: "right" };
document.addEventListener("keyup", (e) => {
  if (Object.hasOwn(arrows, e.key)) paddle(arrows[e.key], false);
});
function releasePaddles() {
  for (const side of ["left", "right"]) {
    if (sim?.field) sim.field.controls[side] = false;
    $(side).classList.remove("pressed");
  }
}
window.addEventListener("blur", releasePaddles);
$("finishTrack").onclick = () => setTool("select");

function gridPoint(q, exclude) {
  let target,
    best = 12 / view.z;
  for (const p of model.parts) {
    if (
      p === exclude ||
      !railPart(p) ||
      layer(p) !== (exclude?.layer || activeLayer || 1)
    )
      continue;
    for (const point of [p, { x: p.x + p.dx, y: p.y + p.dy }]) {
      const gap = distance(point, q);
      if (gap < best) {
        best = gap;
        target = { x: point.x, y: point.y };
      }
    }
  }
  if (target) return target;
  if (!$("snapGrid").checked) return q;
  return { x: Math.round(q.x / 25) * 25, y: Math.round(q.y / 25) * 25 };
}
function finishRail({ start, end }) {
  if (!end || distance(start, end) < 8) {
    pending = start;
    $("hint").textContent = "Choose the other end";
    return;
  }
  if (!room(1)) return;
  const p = body(tool, nextId(), start.x, start.y);
  p.dx = end.x - start.x;
  p.dy = end.y - start.y;
  if (Math.max(Math.abs(p.dx), Math.abs(p.dy)) > 10000)
    return notify("Choose a shorter track.");
  add(p);
  if (p.kind === "track" && room(1)) {
    setTool("track");
    pending = end;
    $("hint").textContent = "Tap to extend";
  }
}

function beginDrag(event) {
  const q = pointer(event);
  if (railPart({ kind: tool })) {
    const point = gridPoint(q);
    drag = {
      kind: "newRail",
      start: pending || point,
      end: pending ? point : null,
    };
    pending = drag.start;
    hover = point;
    return;
  }
  if (tool === "ruler") {
    measurement = [q, q];
    drag = { kind: "ruler" };
    return;
  }
  if (tool === "select" || tool === "multi") {
    const current = sel();
    if (
      tool === "select" &&
      current?.kind === "track" &&
      visible(current) &&
      !current.locked &&
      distance(q, bendHandle(current)) < 12 / view.z
    ) {
      drag = { kind: "bend", part: current, start: q };
      return;
    }
    const part = hitPart(q);
    if (event.shiftKey && tool === "select") {
      setTool("multi");
      if (selected) selection.add(selected);
    }
    const deselect = tool === "multi" && part && selection.has(part.id);
    if (part) {
      if (tool === "multi") selection.add(part.id);
      choose(part.id);
      selectionUI();
    }
    if (part?.a || part?.driver || part?.locked || part?.arm) {
      if (deselect) {
        selection.delete(part.id);
        selectionUI();
      }
      return;
    }
    if (part && railPart(part) && tool === "select") {
      const end = trackPath(part).at(-1);
      const reach = Math.max(12 / view.z, part.size);
      if (distance(q, end) < reach || distance(q, part) < reach) {
        drag = {
          kind: "resizeRail",
          part,
          start: q,
          atEnd: distance(q, end) < distance(q, part),
          end,
        };
        return;
      }
    }
    drag = part
      ? {
          kind: "part",
          deselect,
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
  if ($("snapGrid").checked && ["planetary", "cam"].includes(tool)) {
    q.x = Math.round(q.x / 25) * 25;
    q.y = Math.round(q.y / 25) * 25;
  }
  if (tool === "shaft") {
    const p = hitPart(q, true);
    if (!p || !wheel(p) || p.locked)
      return notify("Choose an unlocked wheel to stack.");
    return stack(p);
  }
  if (["rack", "cam", "planetary"].includes(tool)) {
    const existing = tool === "rack" && hitPart(q, true);
    if (
      existing &&
      (existing.kind !== "gear" ||
        existing.arm ||
        model.parts.some((p) => p.driver === existing.id))
    )
      return notify("Choose a fixed-axis gear without a rack.");
    if (!room(tool === "planetary" ? 6 : existing ? 1 : 2)) return;
    remember();
    if (tool === "planetary")
      return finishBuild(planetary(create, q.x, q.y, activeLayer || 1));
    const driver =
      existing ||
      create(
        tool === "cam" ? "cam" : "gear",
        q.x,
        q.y,
        tool === "cam" ? 32 : 24,
        tool === "cam" ? 30 : 4,
      );
    guided(create, driver);
    return finishBuild(driver);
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
    if (
      tool !== "belt" &&
      ![a, b].some((x) => {
        const p = sim.byId.get(x.id);
        return (
          (mobile(p) && !p.driver) ||
          p.kind === "bar" ||
          (tool === "spring" && (p.driver || (wheel(p) && x.fraction > 0)))
        );
      })
    ) {
      notify("Choose a moving attachment, such as a joint or slider.");
      return;
    }
    add(connect(tool, nextId(), a, b));
    return;
  }
  const p = body(
    tool === "motor" ? "gear" : tool === "marble" ? "mass" : tool,
    nextId(),
    q.x,
    q.y,
  );
  if (tool === "marble")
    Object.assign(p, { marble: true, size: 18, launch: 0, color: "#65dcff" });
  if (tool === "motor") p.motor = true;
  p.layer = activeLayer || 1;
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
      if (
        Math.hypot(
          event.clientX - touchStart.clientX,
          event.clientY - touchStart.clientY,
        ) < 6
      )
        return;
      if (!["select", "ruler", "multi", "track", "flipper"].includes(tool))
        return;
      beginDrag(touchStart);
      touchStart = null;
    }
    if (!drag) return;
  }
  const q = pointer(event);
  if (!drag) {
    hover = railPart({ kind: tool })
      ? gridPoint(q)
      : { ...q, anchor: pickAnchor(q) };
    return;
  }
  if (drag.kind === "newRail") {
    drag.end = hover = gridPoint(q);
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
    if (drag.kind === "bend") {
      const offset =
        ((q.y - part.y) * part.dx - (q.x - part.x) * part.dy) /
        (Math.hypot(part.dx, part.dy) || 1);
      part.bend =
        Math.abs(offset) < 4 / view.z ? 0 : clamp(offset, -2500, 2500);
      return;
    }
    if (drag.kind === "resizeRail") {
      const pt = gridPoint(q, part);
      const end = drag.atEnd ? pt : drag.end;
      const start = drag.atEnd ? part : pt;
      if (
        distance(start, end) >= 8 &&
        Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y)) <= 10000
      )
        Object.assign(part, {
          x: start.x,
          y: start.y,
          dx: end.x - start.x,
          dy: end.y - start.y,
        });
      return;
    }
    const dest = { x: q.x + drag.dx, y: q.y + drag.dy };
    const ghost = { ...part };
    drag.snap = snap(ghost, dest);
    translate(part, ghost.x - part.x, ghost.y - part.y);
  }
});
function endDrag(cancel = false) {
  if (!drag) return;
  if (drag.kind === "newRail") {
    const rail = drag;
    drag = null;
    if (!cancel) finishRail(rail);
    else pending = hover = null;
    return;
  }
  if (drag.deselect && !drag.moved) {
    selection.delete(drag.part.id);
    selectionUI();
  }
  if (drag.moved) {
    adjustBeams();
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
  endDrag(event.type !== "pointerup");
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
  const inFlight = sim.field?.ball && !sim.field.ready;
  if (!sim.step()) {
    reset();
    notify("Part out of range. Add a support or shorten the travel.");
    return false;
  }
  if (inFlight && sim.field.ready) traceRows = [];
  frame++;
  time = frame * dt;
  if (frame % 8 === 0) sample();
  return true;
}
function draw() {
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
    activeLayer,
    selection,
    time,
    flow: $("flow").checked,
    vectors: $("vectors").checked,
    compare: !!pinned,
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
    fieldControls();
    $("time").textContent = time.toFixed(2) + " s";
    const scale =
      [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(
        (n) => n * view.z >= 48,
      ) || 5000;
    $("scale").style.width = scale * view.z + "px";
    $("scale").textContent = scale + " mm";
    let warning = [...sim.warnings].join(" ");
    if (!warning && model.parts.some((p) => p.atEnd))
      warning = "Rack at end of travel · reverse the motor.";
    if (!warning && [...sim.drives.values()].some((d) => d.stalled))
      warning = "Stalled · reduce the load or increase motor torque.";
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
    if (!$("inspector").hidden && !$("measurePage").hidden) metrics();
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
$("blank").onclick = () => chooseExample("empty");
try {
  $("restore").disabled = !localStorage.getItem(storageKey);
} catch {
  $("restore").disabled = true;
}
$("restore").onclick = () => {
  try {
    const data = validate(JSON.parse(localStorage.getItem(storageKey)));
    remember();
    load({ model: data, selected: data.parts[0]?.id });
    notify("Autosave restored.");
  } catch {
    notify("No usable autosave found.");
  }
};
$("share").onclick = async () => {
  try {
    const hash = await shareHash(design);
    $("url").value = location.href.split("#")[0] + hash;
    $("copyLink").textContent = "Copy link";
    $("sharing").showModal();
    $("url").select();
  } catch {
    notify("Cannot create a link here. Use File → Save.");
  }
};
$("copyLink").onclick = async () => {
  $("url").select();
  try {
    await navigator.clipboard.writeText($("url").value);
    $("copyLink").textContent = "Copied";
  } catch {
    $("copyLink").textContent = "Select and copy";
  }
};
$("closeLink").onclick = () => $("sharing").close();
$("csv").onclick = () => {
  const rows = traceRows.map((row) => row.map((x) => x.toFixed(5)).join(","));
  const ref = sim.byId.get(pinned);
  rows.unshift(
    "time_s,x_mm,y_mm," +
      reading(sel())[3] +
      (ref ? ",pinned_x_mm,pinned_y_mm,pinned_" + reading(ref)[3] : ""),
  );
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
for (const [id, factor] of [
  ["minus", 1 / 1.3],
  ["plus", 1.3],
]) {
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
library(chooseExample);
$("next").onclick = () => {
  const index = choices.findIndex(([key]) => key === currentExample);
  chooseExample(choices[(index + 1) % choices.length][0]);
};
document.addEventListener("keydown", (e) => {
  if (
    e.target.closest("dialog") ||
    e.target.matches("input,select,textarea") ||
    drag ||
    e.altKey
  )
    return;
  if (
    tool === "select" &&
    sim.field?.flippers &&
    Object.hasOwn(arrows, e.key)
  ) {
    e.preventDefault();
    paddle(arrows[e.key], true);
    return;
  }
  if (tool === "select" && sim.field?.ready && e.key === "Enter" && !e.repeat) {
    e.preventDefault();
    fire();
    return;
  }
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (key === "d") copySelection();
    else if (key === "z") $(e.shiftKey ? "redo" : "undo").click();
    else if (key === "y") $("redo").click();
    else if (key === "s") $("save").click();
    else return;
  } else if (key === " " && !e.target.matches("button")) $("run").click();
  else if (key === "escape") {
    if (!$("tools").hidden || !$("actions").hidden) closeMenus();
    else if (compact.matches && !$("inspector").hidden) panel("inspect", false);
    else if (
      root.classList.contains("focus-mode") &&
      !document.fullscreenElement
    )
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
let initial = example("press");
if (location.hash.startsWith("#machine=")) {
  try {
    const data = await fromHash(location.hash);
    initial = { model: data, selected: data.parts[0]?.id };
  } catch {
    initial.invalid = true;
  }
}
load(initial);
if (initial.invalid) notify("Cannot open this shared design.");

resize();
new ResizeObserver(resize).observe(board);
play(!matchMedia("(prefers-reduced-motion: reduce)").matches);
requestAnimationFrame(loop);
