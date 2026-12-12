import { traffic } from "./profile.js";
import { Scene, layout, defaults, clamp } from "./render.js";
import {
  analyzable,
  folder,
  fileName,
  bytes,
  slug,
  safePath,
  commits,
  snapshot,
  source,
  analyze,
  calculate,
  demo,
  validate,
} from "./data.js";

const $ = (id) => document.getElementById(id);
const canvas = $("city"),
  scene = new Scene(canvas);
let project,
  index,
  snap,
  active,
  loadedText = new Map(),
  player,
  before,
  hoverKey = "";
const undo = [],
  redo = [];
const status = (message, error = false) => {
  $("status").textContent = message;
  $("status").classList.toggle("error", error);
};
const hint = () =>
  status(
    "Drag to orbit · Shift-drag to pan · Scroll to zoom · Pick a tower to inspect",
  );
function el(tag, text, cls) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(text, handler, cls) {
  const node = el("button", text, cls);
  node.onclick = handler;
  return node;
}
function dot(color) {
  const i = el("i", "");
  i.style.background = color;
  return i;
}
function modal(title, content) {
  $("title").textContent = title;
  $("content").replaceChildren(content);
  $("modal").showModal();
}
$("help").onclick = () =>
  modal("Explore Repository City", $("guide").content.cloneNode(true));

function view() {
  return { camera: { ...scene.camera }, selected: scene.selected, index };
}
function saveView(state = view()) {
  undo.push(state);
  if (undo.length > 80) undo.shift();
  redo.length = 0;
  historyState();
}
function historyState() {
  $("back").disabled = !undo.length;
  $("forward").disabled = !redo.length;
}
function restore(state) {
  scene.camera = { ...state.camera };
  scene.selected = state.selected;
  show(state.index);
  historyState();
}
function step(from, to) {
  if (!from.length) return;
  pause();
  to.push(view());
  restore(from.pop());
}
$("back").onclick = () => step(undo, redo);
$("forward").onclick = () => step(redo, undo);
function choose(path, focus = false) {
  saveView();
  scene.selected = path;
  if (focus && scene.files.has(path)) {
    scene.camera.zoom = Math.max(2.5, scene.camera.zoom);
    scene.centre(scene.files.get(path));
  }
  scene.draw();
  inspect();
  list();
}
function paint() {
  const { blocks, values } = layout(
    scene.files,
    $("height").value,
    $("color").value,
  );
  scene.blocks = blocks;
  scene.labels = $("labels").checked;
  scene.showLinks = $("links").checked;
  scene.filter = $("search").value.trim().toLowerCase();
  scene.draw();
  const legend = $("legend");
  legend.replaceChildren();
  if ($("color").value === "folder" && values.size > 9)
    legend.append("Colour by folder · " + values.size + " districts");
  else {
    for (const [key, color] of [...values].slice(0, 9)) {
      const item = el("span", key.length > 14 ? "…" + key.slice(-13) : key);
      item.prepend(dot(color));
      legend.append(item);
    }
    if (values.size > 9) legend.append("+" + (values.size - 9) + " more");
  }
  list();
}
let profileSnapshot;
function resetProfile() {
  profileSnapshot = null;
  scene.calls = [];
  $("traffic").textContent = ".cpuprofile";
  $("unload").hidden = true;
}
$("profile").onclick = () => {
  pause();
  $("trace").click();
};
$("trace").onchange = async () => {
  const file = $("trace").files[0];
  $("trace").value = "";
  if (!file) return;
  const target = snap;
  try {
    if (file.size > 32000000) throw Error("Choose a CPU profile under 32 MB.");
    const data = JSON.parse(await file.text());
    if (target !== snap) return;
    scene.calls = traffic(data, new Set(scene.files.keys()));
    profileSnapshot = snap;
    $("unload").hidden = false;
    $("traffic").textContent =
      scene.calls.length +
      (scene.calls.length === 1 ? " call path" : " call paths");
    $("links").checked = false;
    paint();
    choose(scene.calls[0].from);
    status(
      "Pink arcs show sampled calls. Switching commits clears the profile.",
    );
  } catch (error) {
    status(
      error instanceof SyntaxError
        ? "Invalid CPU profile JSON."
        : error.message,
      true,
    );
  }
};
$("unload").onclick = () => {
  resetProfile();
  paint();
  inspect();
  hint();
};
function refresh() {
  if (profileSnapshot && profileSnapshot !== snap) resetProfile();
  scene.files = calculate(project.snapshots, index);
  if (!scene.files.has(scene.selected)) scene.selected = null;
  const scanned = snap.files.filter((f) => f.imports).length;
  const cycles = [...scene.files.values()].filter((f) => f.cycle).length;
  $("stats").textContent =
    (snap.truncated ? "First " : "") +
    snap.files.length +
    " files · " +
    scanned +
    " scanned · " +
    cycles +
    " in cycles";
  $("scan").disabled =
    !!active ||
    !project.repo ||
    !snap.files.some((f) => !f.imports && analyzable(f));
  $("history").disabled =
    !!active || !project.older || project.snapshots.length >= 100;
  $("play").disabled = !!active || project.snapshots.length < 2;
  $("time").disabled = !!active || project.snapshots.length < 2;
  paint();
  inspect();
}
function show(i) {
  index = clamp(i, 0, project.snapshots.length - 1);
  snap = project.snapshots[index];
  $("time").max = project.snapshots.length - 1;
  $("time").value = index;
  $("commit").textContent =
    index +
    1 +
    " / " +
    project.snapshots.length +
    " · " +
    snap.date.slice(0, 10) +
    " · " +
    (snap.sha ? snap.sha.slice(0, 7) + " · " : "") +
    snap.message;
  $("commit").title = $("commit").textContent;
  refresh();
}
function install(data, settings) {
  pause();
  undo.length = redo.length = 0;
  historyState();
  project = data;
  loadedText.clear();
  $("project").textContent = project.repo || "aurora/studio";
  $("tag").textContent = project.repo ? "Public" : "Simulated";
  $("repo").value = project.repo || "";
  $("search").value = "";
  scene.hover = null;
  scene.camera = defaults();
  scene.selected = project.repo ? null : "app/workspace.js";
  if (settings) {
    const { camera, selected, height, color, sort, links, labels } = settings;
    if (
      camera &&
      Object.keys(defaults()).every((k) => Number.isFinite(camera[k]))
    ) {
      scene.camera = {
        angle: camera.angle,
        pitch: clamp(camera.pitch, 0.19, 1.48),
        zoom: clamp(camera.zoom, 0.35, 14),
        x: clamp(camera.x, -15, 15),
        y: clamp(camera.y, -15, 15),
      };
    }
    scene.selected = typeof selected === "string" ? selected : null;
    for (const [id, v] of Object.entries({ height, color, sort }))
      if ([...$(id).options].some((o) => o.value === v)) $(id).value = v;
    $("links").checked = !!links;
    $("labels").checked = !!labels;
  }
  show(
    Number.isInteger(settings?.index)
      ? settings.index
      : project.snapshots.length - 1,
  );
  hint();
}
function list() {
  const container = $("list");
  container.replaceChildren();
  const sort = $("sort").value;
  const files = [...scene.files.values()].filter(
    (f) => !scene.filter || f.path.toLowerCase().includes(scene.filter),
  );
  files.sort(
    (a, b) =>
      (sort === "path" ? 0 : b[sort] - a[sort]) || a.path.localeCompare(b.path),
  );
  if (!files.length) container.textContent = "No files match.";
  for (const f of files) {
    const row = button(
      "",
      () => choose(f.path, true),
      scene.selected === f.path ? "selected" : "",
    );
    row.title = f.path;
    row.setAttribute("aria-label", f.path);
    const metric =
      sort === "cycle"
        ? f.cycle
          ? "Cycle"
          : ""
        : sort === "edits"
          ? f.edits + " Δ"
          : sort === "degree"
            ? f.imports
              ? f.degree + " imports"
              : "—"
            : bytes(f.size);
    row.append(dot(f.color), el("span", f.path), el("small", metric));
    container.append(row);
  }
}
function inspect() {
  const details = $("details");
  details.replaceChildren();
  const f = scene.files.get(scene.selected);
  if (!f) {
    details.append(
      el("h2", "Explore the skyline"),
      el(
        "p",
        "Pick a tower or file for source, imports and edits. Height scales with the square root of the selected measure.",
      ),
    );
    if (!project.repo)
      details.append(el("p", "This example uses simulated files and commits."));
    else if (!index)
      details.append(el("p", "Load history to compare older snapshots."));
    return;
  }
  const name = el("h2", fileName(f.path));
  name.prepend(dot(f.color));
  details.append(el("small", folder(f.path)), name);
  const metrics = el("div", "", "summary");
  for (const [label, value] of [
    ["File size", bytes(f.size)],
    ["Changes", f.edits],
    ["Branches", f.branches ?? "—"],
  ]) {
    const item = el("div", label, "metric");
    item.prepend(el("b", value));
    metrics.append(item);
  }
  details.append(metrics);
  const actions = el("div", "", "row");
  actions.append(
    button("Source", () => openFile(f), "primary"),
    button("Focus", () => choose(f.path, true)),
    button("Deselect", () => choose(null)),
  );
  if (project.repo) {
    const a = el("a", "GitHub ↗");
    a.href =
      "https://github.com/" +
      project.repo +
      "/blob/" +
      snap.sha +
      "/" +
      safePath(f.path);
    a.target = "_blank";
    a.rel = "noopener";
    actions.append(a);
  }
  details.append(actions);
  if (scene.calls?.length) {
    const calls = scene.calls.filter(
      (edge) => edge.from === f.path || edge.to === f.path,
    );
    if (calls.length) details.append(el("h3", "CPU profile · stack samples"));
    for (const { from, to, samples } of calls.slice(0, 8)) {
      const out = from === f.path,
        path = out ? to : from;
      details.append(
        button(
          samples + " " + (out ? "→ " : "← ") + path,
          () => choose(path, true),
          "related",
        ),
      );
    }
  }
  if (f.cycle) details.append(el("h3", "↻ Part of an import cycle"));
  if (!f.imports)
    details.append(
      el(
        "p",
        analyzable(f)
          ? "Open Source or scan imports to analyse."
          : "Import analysis unavailable for this file.",
      ),
    );
  function related(title, paths) {
    if (!paths.length) return;
    details.append(el("h3", title + " · " + paths.length));
    paths
      .slice(0, 6)
      .forEach((p) =>
        details.append(button(p, () => choose(p, true), "related")),
      );
  }
  related("Imports", f.imports || []);
  related("Imported by", f.incoming);
  if (f.imports && !f.imports.length && !f.incoming.length)
    details.append(el("p", "No known local references."));
  if (f.changed.length) {
    const together = [];
    for (const next of scene.files.values()) {
      if (next === f) continue;
      const n = f.changed.filter((i) => next.changed.includes(i)).length;
      if (n > 1) together.push([next.path, n]);
    }
    related(
      "Changed together at least twice",
      together.sort((a, b) => b[1] - a[1]).map((t) => t[0]),
    );
  }
  details.scrollTop = 0;
}

function pause() {
  clearInterval(player);
  player = null;
  $("play").textContent = "▶ Play";
}
$("play").onclick = () => {
  if (player) {
    pause();
    return;
  }
  saveView();
  if (index === project.snapshots.length - 1) show(0);
  $("play").textContent = "Ⅱ Pause";
  player = setInterval(() => {
    show(index + 1);
    if (index === project.snapshots.length - 1) pause();
  }, 1250);
};
$("time").oninput = () => {
  pause();
  saveView();
  show(Number($("time").value));
};
$("search").oninput = () => {
  scene.filter = $("search").value.trim().toLowerCase();
  scene.draw();
  list();
};
$("sort").onchange = list;
for (const id of ["height", "color", "labels", "links"])
  $(id).onchange = () => {
    paint();
    if ($("height").value === "edits" || $("color").value === "edits")
      status(
        "Changes count additions and edits within loaded history up to this commit.",
      );
    else if (
      ["degree", "branch"].includes($("height").value) ||
      $("color").value === "cycle"
    )
      status(
        "Import and branch metrics cover scanned files only. Unscanned towers have minimum height.",
      );
    else hint();
  };

function busy(on) {
  for (const id of ["demo", "load", "history", "scan", "time", "play", "save"])
    $(id).disabled = on;
  $("open").querySelector("button").disabled = on;
  $("cancel").hidden = !on;
}
async function run(fn) {
  if (active) return;
  pause();
  active = new AbortController();
  busy(true);
  try {
    await fn(active.signal);
  } catch (error) {
    status(
      error.name === "AbortError"
        ? "Stopped."
        : error.message || "Could not load data.",
      true,
    );
  } finally {
    active = null;
    busy(false);
    refresh();
  }
}
$("cancel").onclick = () => active?.abort();
$("demo").onclick = () => install(demo());
$("open").onsubmit = (e) => {
  e.preventDefault();
  run(async (signal) => {
    const repo = slug($("repo").value);
    status("Getting the latest public commit…");
    const { refs, older } = await commits(repo, null, 1, signal);
    const current = await snapshot(repo, refs[0], signal);
    install({ repo, snapshots: [current], older });
    status(
      (current.truncated
        ? "Large repository. Showing up to 1,500 files. "
        : "") +
        "Load history to compare commits. Scan imports to map connections.",
    );
  });
};
$("history").onclick = () =>
  run(async (signal) => {
    const room = 100 - project.snapshots.length;
    status("Checking earlier commits…");
    const { refs, older } = await commits(
      project.repo,
      project.older,
      Math.min(11, room),
      signal,
    );
    const batch = [];
    for (const ref of refs) {
      status(
        "Getting snapshot " + (batch.length + 1) + " of " + refs.length + "…",
      );
      batch.push(await snapshot(project.repo, ref, signal));
    }
    project.snapshots.unshift(...batch.reverse());
    project.older = older;
    undo.length = redo.length = 0;
    historyState();
    $("color").value = "edits";
    show(index + batch.length);
    status(
      "Loaded " +
        batch.length +
        " earlier commits. Use Play or drag the timeline.",
    );
  });
async function read(f, signal) {
  const key = snap.sha + ":" + f.path;
  if (!loadedText.has(key)) {
    const text = await source(project.repo, snap, f, signal);
    if (loadedText.size >= 32)
      loadedText.delete(loadedText.keys().next().value);
    loadedText.set(key, text);
  }
  return loadedText.get(key);
}
function openFile(f) {
  run(async (signal) => {
    status("Opening source…");
    const text = await read(f, signal);
    if (analyzable(f))
      Object.assign(
        snap.files.find((o) => o.path === f.path),
        analyze(text, f, scene.files),
      );
    modal(f.path, el("pre", text));
    hint();
  });
}
$("scan").onclick = () =>
  run(async (signal) => {
    const queue = snap.files
      .filter((f) => !f.imports && analyzable(f))
      .slice(0, 100);
    let done = 0,
      failed = 0;
    async function next() {
      while (queue.length) {
        signal.throwIfAborted();
        const f = queue.shift();
        try {
          Object.assign(f, analyze(await read(f, signal), f, scene.files));
          done++;
        } catch (error) {
          signal.throwIfAborted();
          failed++;
        }
        status(
          "Scanned " +
            done +
            " files · " +
            queue.length +
            " queued · " +
            failed +
            " unavailable",
        );
      }
    }
    await Promise.all([next(), next(), next(), next()]);
    $("height").value = "degree";
    if (!scene.selected)
      scene.selected = snap.files
        .filter((f) => f.imports?.length)
        .sort((a, b) => b.imports.length - a.imports.length)[0]?.path;
    status(
      "Scanned " +
        done +
        " files · " +
        failed +
        " unavailable. Pick a tower to trace imports.",
    );
  });
function download(blob, ext) {
  if (!blob) return status("Export unavailable.", true);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = (project.repo || "demo").replace("/", "-") + "-city." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
$("save").onclick = () => {
  const settings = {
    ...view(),
    height: $("height").value,
    color: $("color").value,
    sort: $("sort").value,
    links: $("links").checked,
    labels: $("labels").checked,
  };
  download(
    new Blob(
      [
        JSON.stringify({
          format: 1,
          settings,
          project: project.repo ? project : { repo: null },
        }),
      ],
      { type: "application/json" },
    ),
    "json",
  );
};
$("load").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (file.size > 80000000) throw Error();
    const data = JSON.parse(await file.text());
    if (data.format !== 1) throw Error();
    if (!active) install(validate(data.project), data.settings);
  } catch {
    status("Open a valid Repository City JSON file under 80 MB.", true);
  }
};
$("png").onclick = () => canvas.toBlob((blob) => download(blob, "png"));

const pointers = new Map();
let moved = false;
function relative(e) {
  const rect = canvas.getBoundingClientRect();
  return [e.clientX - rect.left, e.clientY - rect.top];
}
function hide() {
  scene.hover = null;
  $("tip").hidden = true;
}
function pan(dx, dy) {
  const c = scene.camera;
  c.x += dx / scene.width;
  c.y += dy / scene.height;
}
function orbit(dx, dy) {
  const c = scene.camera;
  c.angle += dx * 0.008;
  c.pitch = clamp(c.pitch + dy * 0.006, 0.19, 1.48);
}
function zoom(factor, x = scene.width / 2, y = scene.height / 2) {
  const c = scene.camera,
    old = c.zoom;
  c.zoom = clamp(c.zoom * factor, 0.35, 14);
  const p = c.zoom / old;
  pan((x - scene.cx) * (1 - p), (y - scene.cy) * (1 - p));
  scene.draw();
}
function action(fn) {
  saveView();
  hide();
  fn();
  scene.draw();
}
canvas.onpointerdown = (e) => {
  if (!pointers.size) {
    before = view();
    moved = false;
  }
  pointers.set(e.pointerId, relative(e));
  canvas.setPointerCapture(e.pointerId);
  hide();
  canvas.focus({ preventScroll: true });
};
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointermove = (e) => {
  const [x, y] = relative(e),
    prev = pointers.get(e.pointerId);
  if (!prev) {
    const f = scene.hit(x, y);
    if (f?.path !== scene.hover) {
      scene.hover = f?.path;
      scene.paint();
    }
    const tip = $("tip");
    tip.hidden = !f;
    if (f) {
      tip.textContent = f.path + " · " + bytes(f.size);
      tip.style.left =
        clamp(x + 12, 5, scene.width - tip.offsetWidth - 5) + "px";
      tip.style.top =
        clamp(y + 12, 5, scene.height - tip.offsetHeight - 5) + "px";
    }
    return;
  }
  const [a, b] = prev,
    dx = x - a,
    dy = y - b;
  if (!moved && Math.hypot(dx, dy) < 3) return;
  moved = true;
  if (pointers.size > 1) {
    const [tx, ty] = [...pointers].find(([id]) => id !== e.pointerId)[1];
    pan(dx / 2, dy / 2);
    zoom(
      Math.hypot(x - tx, y - ty) / Math.max(1, Math.hypot(a - tx, b - ty)),
      (x + tx) / 2,
      (y + ty) / 2,
    );
  } else if (e.shiftKey || e.buttons & 6) pan(dx, dy);
  else orbit(dx, dy);
  pointers.set(e.pointerId, [x, y]);
  scene.draw();
};
function end(e) {
  if (!pointers.delete(e.pointerId) || pointers.size) return;
  if (moved) saveView(before);
  else if (e.type === "pointerup")
    choose(scene.hit(...relative(e))?.path || null);
}
canvas.onpointercancel = canvas.onpointerup = end;
canvas.onpointerleave = () => {
  hide();
  scene.paint();
};
canvas.ondblclick = (e) => {
  const f = scene.hit(...relative(e));
  if (f) choose(f.path, true);
};
let wheelAt = 0;
canvas.onwheel = (e) => {
  e.preventDefault();
  if (!wheelAt || performance.now() - wheelAt > 300) saveView();
  wheelAt = performance.now();
  hide();
  zoom(Math.exp(-e.deltaY * 0.0015), ...relative(e));
};
$("reset").onclick = () => action(() => (scene.camera = defaults()));
$("zin").onclick = () => action(() => zoom(1.25));
$("zout").onclick = () => action(() => zoom(0.8));
canvas.onkeydown = (e) => {
  const keys = {
    ArrowLeft: () => orbit(-10, 0),
    ArrowRight: () => orbit(10, 0),
    ArrowDown: () => orbit(0, 10),
    ArrowUp: () => orbit(0, -10),
    r: () => (scene.camera = defaults()),
    "+": () => zoom(1.2),
    "-": () => zoom(1 / 1.2),
  };
  if (Object.hasOwn(keys, e.key)) {
    e.preventDefault();
    action(keys[e.key]);
  }
};
document.onkeydown = (e) => {
  if (e.target.matches("input,select,textarea") || $("modal").open) return;
  if (e.key === "/") {
    e.preventDefault();
    $("search").focus();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    $(e.shiftKey ? "forward" : "back").click();
  }
};

install(demo());
