import {
  distance,
  bounds,
  inside,
  surface,
  segment,
  trace,
  rectify,
} from "./geometry.js";
import { drawing, outline } from "./export.js";
const $ = (id) => document.getElementById(id);
const view = $("view"),
  ctx = view.getContext("2d");
const fmt = (v) => Number(v.toFixed(2)).toString();
let state,
  selected = -1,
  tool = "edit",
  draft = [],
  drag,
  cursor,
  viewW,
  viewH,
  zoom = 1,
  left = 0,
  topY = 0,
  fitScale = 1;
const history = [],
  future = [];
const names = {
  circle: "Circle",
  measure: "Distance",
  polygon: "Polygon",
  outline: "Contour",
};
const help = {
  edit: "Drag a shape or its handles. Double-click an edge to add a point. Scroll to zoom.",
  pan: "Drag to pan. Use the wheel or + and − to zoom.",
  measure:
    "Pick two endpoints. Drag either handle in Edit to refine the measurement.",
  circle:
    "Pick the centre, then a point on the edge. Nested circles make holes.",
  polygon: "Pick corners. Click the first point or press Enter to close.",
  scale:
    "Pick two points a known distance apart. Enter their distance in mm and apply.",
  warp: "Mark a known rectangle clockwise from top left. Apply to flatten the photo and clear vectors.",
};
const hint = (msg) => ($("hint").textContent = msg);
const unit = () => (state.mm ? "mm" : "px");
const dim = (n) => fmt(n * (state.mm || 1));
const px = (p) => ({ x: left + p.x * zoom, y: topY + p.y * zoom });
const insideImage = (p) =>
  p.x >= 0 && p.x <= state.image.width && p.y >= 0 && p.y <= state.image.height;
function snapshot() {
  return { ...state, objects: structuredClone(state.objects) };
}
function remember(before = snapshot()) {
  history.push(before);
  if (history.length > 50) history.shift();
  // Retain at most four old photo buffers as well as vector history.
  if (new Set(history.map((h) => h.image)).size > 4) {
    const old = history[0].image;
    while (history[0]?.image === old) history.shift();
  }
  future.length = 0;
}
function restore(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  const last = from.pop(),
    reset = state.image !== last.image;
  state = last;
  selected = -1;
  if (reset) fit();
  mode("edit");
}
function mode(name) {
  tool = name;
  draft = [];
  drag = null;
  document
    .querySelectorAll("[data-tool]")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.tool === name));
  const calibration = ["scale", "warp"].includes(tool);
  $("calibrate").hidden = !calibration;
  $("scaleLabel").textContent = tool === "warp" ? "Width" : "Distance";
  $("height").hidden = tool !== "warp";
  $("apply").textContent =
    tool === "warp" ? "Flatten & reset drawing" : "Apply scale";
  $("apply").disabled = true;
  view.style.cursor =
    tool === "pan" ? "grab" : tool === "edit" ? "default" : "crosshair";
  hint(help[tool]);
  refresh();
}
function refresh() {
  $("undo").disabled = !history.length;
  $("redo").disabled = !future.length;
  $("ratio").textContent = state.mm ? fmt(1 / state.mm) + " px/mm" : "Unscaled";
  $("units").textContent = unit();
  $("label").textContent =
    state.name + " · " + state.image.width + " × " + state.image.height;
  $("level").value = $("threshold").value;
  $("objects").replaceChildren();
  state.objects.forEach((o, i) => {
    const button = document.createElement("button");
    button.textContent = names[o.kind] + " " + (i + 1);
    button.setAttribute("aria-pressed", i === selected);
    const details = document.createElement("small");
    const b = bounds(outline(o));
    details.textContent =
      o.kind === "measure"
        ? dim(distance(...o.p))
        : o.kind === "circle"
          ? "Ø " + dim(b.w)
          : dim(b.w) + " × " + dim(b.h);
    button.append(details);
    button.onclick = () => {
      selected = i;
      mode("edit");
    };
    $("objects").append(button);
  });
  const obj = state.objects[selected];
  $("inspector").hidden = !obj;
  if (obj) {
    const b = bounds(outline(obj));
    const single = ["measure", "circle"].includes(obj.kind);
    $("round").hidden = single;
    $("axis1").textContent =
      ({ measure: "Length", circle: "Diameter" }[obj.kind] || "Width") +
      " (" +
      unit() +
      ")";
    $("axis2").hidden = $("y").hidden = single;
    $("x").value = obj.kind === "measure" ? dim(distance(...obj.p)) : dim(b.w);
    $("y").value = dim(b.h);
  }
  render();
}
function fit() {
  const { width, height } = state.image;
  fitScale = zoom = Math.min((viewW - 68) / width, (viewH - 90) / height);
  left = (viewW - width * zoom) / 2;
  topY = (viewH - height * zoom) / 2;
  render();
}
function magnify(by, x = viewW / 2, y = viewH / 2) {
  const next = Math.min(fitScale * 32, Math.max(fitScale * 0.15, zoom * by));
  left = x - ((x - left) * next) / zoom;
  topY = y - ((y - topY) * next) / zoom;
  zoom = next;
  render();
}
function path(points, close = false) {
  ctx.beginPath();
  for (const p of points) {
    const v = px(p);
    ctx.lineTo(v.x, v.y);
  }
  if (close) ctx.closePath();
  ctx.stroke();
}
function dot(p, r = 4, color = "#00ece2") {
  const { x, y } = px(p);
  ctx.fillStyle = "#0a2638";
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
function tag(p, msg, color = "#b8ffff") {
  ctx.font = "600 12px ui-monospace,monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const { x, y } = px(p),
    w = ctx.measureText(msg).width + 16;
  ctx.fillStyle = "#0e2237";
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 11, w, 22, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(msg, x, y);
}
function dimension(a, b, color = "#ffc168") {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  path([a, b]);
  dot(a, 3, color);
  dot(b, 3, color);
  tag(
    { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    dim(distance(a, b)) + " " + unit(),
    color,
  );
}
function render() {
  if (!state || !viewW) return;
  ctx.fillStyle = "#0b1525";
  ctx.fillRect(0, 0, viewW, viewH);
  const step = 25;
  ctx.fillStyle = "#25354c";
  for (let y = topY % step; y < viewH; y += step)
    for (let x = left % step; x < viewW; x += step)
      ctx.fillRect(x, y, 1.5, 1.5);
  ctx.globalAlpha = $("opacity").value / 100;
  ctx.drawImage(
    state.image,
    left,
    topY,
    state.image.width * zoom,
    state.image.height * zoom,
  );
  ctx.globalAlpha = 1;
  const all = [];
  state.objects.forEach((o, i) => {
    if (o.kind === "measure") return;
    const pts = outline(o);
    for (const pt of pts) all.push(pt);
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#00263caa";
    path(pts, true);
    ctx.strokeStyle = i === selected ? "#fcd34d" : "#39fff1";
    ctx.lineWidth = 2;
    path(pts, true);
  });
  if (all.length && $("dimensions").checked) {
    const b = bounds(all),
      offset = 21 / zoom;
    const x = b.x - offset,
      y = b.y - offset;
    dimension({ x: b.x, y }, { x: b.x + b.w, y }, "#54fff2");
    ctx.save();
    const middle = px({ x, y: b.y + b.h / 2 });
    ctx.translate(middle.x, middle.y);
    ctx.rotate(-Math.PI / 2);
    ctx.translate(-middle.x, -middle.y);
    const cy = b.y + b.h / 2;
    dimension({ x: x - b.h / 2, y: cy }, { x: x + b.h / 2, y: cy }, "#54fff2");
    ctx.restore();
  }
  state.objects
    .filter((o) => o.kind === "measure")
    .forEach((o) => dimension(...o.p));
  const selectedObject = state.objects[selected];
  if (tool === "edit" && selectedObject) {
    for (const p of selectedObject.p) dot(p, 4, "#fcd34d");
  }
  if (draft.length) {
    ctx.strokeStyle = "#fb923c";
    ctx.lineWidth = 2;
    const moving = cursor && draft.length < targetCount();
    const pts = moving ? [...draft, cursor] : draft;
    if (tool === "circle" && pts.length === 2)
      path(outline({ kind: "circle", p: pts }), true);
    else if (pts.length === 2 && ["measure", "scale"].includes(tool))
      dimension(...pts);
    else path(pts, pts.length > 2);
    draft.forEach((p) => dot(p, 5, "#fb923c"));
  }
  $("fit").textContent = Math.round((zoom / fitScale) * 100) + "%";
}
function locate(event) {
  const rect = view.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left - left) / zoom,
    y: (event.clientY - rect.top - topY) / zoom,
  };
}
function hit(point, tolerance) {
  const candidates = state.objects.map((o, i) => i).reverse();
  if (selected >= 0) candidates.unshift(selected);
  for (const i of candidates) {
    const obj = state.objects[i];
    let d = tolerance,
      handle;
    obj.p.forEach((p, j) => {
      const dr = distance(point, p);
      if (dr < d) {
        d = dr;
        handle = j;
      }
    });
    if (handle !== undefined) return { i, handle };
  }
  for (const i of candidates) {
    const obj = state.objects[i],
      pts = outline(obj);
    for (let j = 0; j < pts.length; j++) {
      if (segment(point, pts[j], pts[(j + 1) % pts.length]) < tolerance)
        return { i, edge: j };
    }
  }
  for (const i of candidates) {
    if (inside(point, outline(state.objects[i]))) return { i };
  }
  return null;
}
function targetCount() {
  return tool === "polygon" ? Infinity : tool === "warp" ? 4 : 2;
}
function finish() {
  if (tool === "scale" || tool === "warp") {
    $("apply").disabled = false;
    hint("Check the reference size, then apply. Escape cancels.");
    return;
  }
  if (draft.length < Math.min(3, targetCount())) return;
  if (state.objects.length >= 200) {
    hint("Drawing limit reached. Delete a shape first.");
    return;
  }
  remember();
  selected = state.objects.push({ kind: tool, p: draft }) - 1;
  mode("edit");
}
view.addEventListener("contextmenu", (e) => e.preventDefault());
view.onpointerdown = (e) => {
  if (drag) return;
  const p = locate(e);
  view.setPointerCapture(e.pointerId);
  const base = {
    id: e.pointerId,
    start: p,
    clientX: e.clientX,
    clientY: e.clientY,
    left,
    topY,
  };
  if (tool === "pan" || e.button !== 0 || e.shiftKey) {
    drag = { ...base, pan: true };
    return;
  }
  if (tool === "edit") {
    const found = hit(p, (e.pointerType === "touch" ? 13 : 8) / zoom);
    selected = found?.i ?? -1;
    if (!found) drag = { ...base, pan: true };
    else {
      const obj = state.objects[selected];
      if (e.altKey && found.handle !== undefined && obj.p.length > 3) {
        remember();
        obj.p.splice(found.handle, 1);
      } else drag = { ...base, ...found, before: snapshot() };
    }
    refresh();
    return;
  }
  if (!insideImage(p)) {
    hint("Pick a point on the photo.");
    return;
  }
  if (
    tool === "polygon" &&
    draft.length >= 3 &&
    distance(draft[0], p) * zoom < 12
  ) {
    finish();
    return;
  }
  if (draft.length >= targetCount()) {
    draft = [];
    $("apply").disabled = true;
  }
  if (draft.length && distance(draft.at(-1), p) < 0.5) return;
  draft.push(p);
  if (draft.length === targetCount()) finish();
  else if (tool === "warp")
    hint(
      "Next corner: " +
        ["", "top right", "bottom right", "bottom left"][draft.length] +
        ".",
    );
  render();
};
view.onpointermove = (e) => {
  cursor = locate(e);
  $("position").textContent =
    dim(cursor.x) + " , " + dim(cursor.y) + " " + unit();
  if (drag && drag.id === e.pointerId) {
    if (drag.pan) {
      left = drag.left + e.clientX - drag.clientX;
      topY = drag.topY + e.clientY - drag.clientY;
    } else {
      const old = drag.before.objects[drag.i];
      const dx = cursor.x - drag.start.x,
        dy = cursor.y - drag.start.y;
      drag.changed = true;
      const pts = old.p.map((pt, j) => {
        if (
          drag.handle !== undefined &&
          j !== drag.handle &&
          !(old.kind === "circle" && drag.handle === 0)
        )
          return pt;
        return { x: pt.x + dx, y: pt.y + dy };
      });
      if (old.p.length !== 2 || distance(...pts) > 0.1)
        state.objects[drag.i].p = pts;
    }
  }
  render();
};
view.onpointerup = view.onpointercancel = (e) => {
  if (drag?.id !== e.pointerId) return;
  if (drag.changed) remember(drag.before);
  drag = null;
  refresh();
};
view.ondblclick = (e) => {
  if (tool !== "edit") return;
  const p = locate(e),
    found = hit(p, 8 / zoom);
  if (found?.edge === undefined) return;
  const o = state.objects[found.i];
  if (o.p.length < 3) return;
  remember();
  o.p.splice(found.edge + 1, 0, p);
  refresh();
};
view.onwheel = (e) => {
  e.preventDefault();
  magnify(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.offsetX, e.offsetY);
};
$("fit").onclick = fit;
$("in").onclick = () => magnify(1.25);
$("out").onclick = () => magnify(0.8);
$("undo").onclick = () => restore(history, future);
$("redo").onclick = () => restore(future, history);
$("remove").onclick = () => {
  if (selected < 0) return;
  remember();
  state.objects.splice(selected, 1);
  selected = -1;
  refresh();
};
$("resize").onclick = () => {
  const obj = state.objects[selected];
  const w = $("x").valueAsNumber / (state.mm || 1),
    h = $("y").valueAsNumber / (state.mm || 1);
  if (!(w > 0 && w < 100000 && (obj.p.length === 2 || (h > 0 && h < 100000)))) {
    hint("Enter positive dimensions within range.");
    return;
  }
  const b = bounds(obj.p);
  if (obj.p.length > 2 && !(b.w && b.h)) {
    hint("This contour has zero width or height.");
    return;
  }
  remember();
  if (obj.p.length === 2) {
    const [a, b] = obj.p;
    const ratio = w / distance(a, b) / (obj.kind === "circle" ? 2 : 1);
    obj.p[1] = { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio };
  } else {
    obj.p = obj.p.map((p) => ({
      x: b.x + ((p.x - b.x) * w) / b.w,
      y: b.y + ((p.y - b.y) * h) / b.h,
    }));
  }
  refresh();
};
$("round").onclick = () => {
  const obj = state.objects[selected];
  if (!obj || obj.p.length < 3) return;
  const { x, y, w, h } = bounds(obj.p);
  const center = { x: x + w / 2, y: y + h / 2 };
  const radius = (w + h) / 4;
  if (!radius) return;
  remember();
  state.objects[selected] = {
    kind: "circle",
    p: [center, { x: center.x + radius, y: center.y }],
    fitted: obj.kind === "outline",
  };
  refresh();
  hint(
    "Fitted the mean of the width and height. Set the exact diameter below.",
  );
};
$("apply").onclick = () => {
  const w = $("known").valueAsNumber,
    h = $("knownH").valueAsNumber;
  if (!(w > 0 && w < 1e6 && (tool === "scale" || (h > 0 && h < 1e6)))) {
    hint("Enter a positive reference size.");
    return;
  }
  try {
    if (tool === "warp") {
      const result = rectify(state.image, draft, w, h);
      remember();
      state = { ...result, objects: [], name: state.name };
      selected = -1;
      fit();
    } else {
      remember();
      state.mm = w / distance(...draft);
    }
    mode("edit");
    hint("Scale set. Trace the part or measure between two points.");
  } catch (err) {
    hint(err.message);
  }
};
$("trace").onclick = () => {
  try {
    const rings = trace(
      state.image,
      +$("threshold").value,
      $("invert").checked,
      +$("detail").value,
    );
    if (!rings.length) throw Error("No contours found. Try another threshold.");
    remember();
    const other = state.objects.filter(
      (o) => o.kind !== "outline" && !o.fitted,
    );
    state.objects = [...rings.map((p) => ({ kind: "outline", p })), ...other];
    selected = 0;
    mode("edit");
    hint(
      "Traced " +
        rings.length +
        " contours. Drag vertices to refine. Undo to recover previous contours.",
    );
  } catch (err) {
    hint(err.message);
  }
};
$("threshold").oninput = () => ($("level").value = $("threshold").value);
$("opacity").oninput = $("dimensions").onchange = render;
document
  .querySelectorAll("[data-tool]")
  .forEach((b) => (b.onclick = () => mode(b.dataset.tool)));
window.addEventListener("keydown", (e) => {
  if (
    $("modal").open ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
  )
    return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (k === "z") {
      e.preventDefault();
      $(e.shiftKey ? "redo" : "undo").click();
    }
    if (k === "s") {
      e.preventDefault();
      $("save").click();
    }
    return;
  }
  const action = {
    e: "edit",
    m: "measure",
    s: "scale",
    c: "circle",
    p: "polygon",
    h: "pan",
  };
  if (action[k]) mode(action[k]);
  if (k === "escape") {
    selected = -1;
    mode("edit");
  }
  if (k === "enter" && tool === "polygon" && draft.length >= 3) {
    e.preventDefault();
    finish();
  }
  if (k === "delete" || k === "backspace") {
    e.preventDefault();
    $("remove").click();
  }
  if (k === "f") fit();
  if (k === "+" || k === "=") magnify(1.25);
  if (k === "-") magnify(0.8);
});
function download(data, ext, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = state.name.replace(/\.[^.]*$/, "") + "." + ext;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
$("export").onclick = () => {
  if (!state.mm) {
    mode("scale");
    hint(
      "Set a scale before exporting. Click two points a known distance apart.",
    );
    return;
  }
  const shapes = state.objects.filter((o) => o.kind !== "measure");
  if (!shapes.length) {
    hint("Trace or draw a closed outline before exporting.");
    return;
  }
  const b = bounds(shapes.flatMap(outline));
  $("summary").textContent =
    dim(b.w) +
    " × " +
    dim(b.h) +
    " mm · " +
    shapes.length +
    " profiles. Nested outlines become cutouts. Check dimensions before fabrication.";
  $("modal").showModal();
  preview();
};
document.querySelectorAll("[data-format]").forEach(
  (btn) =>
    (btn.onclick = () => {
      const ext = btn.dataset.format,
        t = $("thickness").valueAsNumber;
      if (ext === "scad" && !(t > 0 && t < 100000)) {
        $("summary").textContent = "Enter a valid extrusion thickness.";
        return;
      }
      try {
        download(
          drawing(state.objects, state.mm, ext, t, $("annotate").checked),
          ext,
          ext === "svg" ? "image/svg+xml" : "text/plain",
        );
        $("modal").close();
      } catch (e) {
        $("summary").textContent = e.message;
      }
    }),
);
$("save").onclick = () =>
  download(
    JSON.stringify({ ...state, version: 1, image: state.image.toDataURL() }),
    "json",
    "application/json",
  );
function setDocument(doc) {
  if (state) remember();
  state = doc;
  selected = -1;
  $("opacity").value = 85;
  $("invert").checked = false;
  $("threshold").value = 145;
  fit();
  mode("edit");
}
async function load(file) {
  if (!file) return;
  try {
    let image,
      objects = [],
      mm = null,
      name = file.name;
    if (/\.json$/i.test(name)) {
      const project = JSON.parse(await file.text());
      if (
        project.version !== 1 ||
        !/^data:image\/png;base64,/.test(project.image) ||
        typeof project.name !== "string" ||
        !(
          project.mm === null ||
          (Number.isFinite(project.mm) && project.mm > 0)
        ) ||
        !Array.isArray(project.objects) ||
        project.objects.length > 300
      )
        throw Error();
      objects = project.objects;
      if (
        !objects.every(
          (o) =>
            Object.hasOwn(names, o.kind) &&
            Array.isArray(o.p) &&
            (["circle", "measure"].includes(o.kind)
              ? o.p.length === 2 && distance(...o.p) > 0
              : o.p.length >= 3) &&
            o.p.length < 10000 &&
            o.p.every(
              (p) =>
                Number.isFinite(p.x) &&
                Number.isFinite(p.y) &&
                Math.abs(p.x) < 1e8 &&
                Math.abs(p.y) < 1e8,
            ),
        )
      )
        throw Error();
      name = project.name;
      mm = project.mm;
      image = await createImageBitmap(
        await (await fetch(project.image)).blob(),
      );
    } else image = await createImageBitmap(file);
    const ratio = Math.min(1, 2000 / Math.max(image.width, image.height));
    const raster = surface(
      Math.max(1, Math.round(image.width * ratio)),
      Math.max(1, Math.round(image.height * ratio)),
    );
    const c = raster.getContext("2d");
    c.fillStyle = "white";
    c.fillRect(0, 0, raster.width, raster.height);
    c.drawImage(image, 0, 0, raster.width, raster.height);
    image.close();
    setDocument({ image: raster, objects, mm, name });
    if (!mm) mode("scale");
  } catch {
    hint(
      "Unable to open this file. Choose a supported image or saved project JSON.",
    );
  }
}
$("load").onclick = () => $("open").click();
$("open").onchange = (e) => {
  load(e.target.files[0]);
  e.target.value = "";
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  load(e.dataTransfer.files[0]);
};
document.onpaste = (e) => {
  if (e.clipboardData.files.length) load(e.clipboardData.files[0]);
};
function demo() {
  // A 120 by 70 mm mounting plate at 8 pixels per millimetre.
  const image = surface(1280, 840),
    c = image.getContext("2d");
  const gradient = (x, y, x2, y2, colors) => {
    const g = c.createLinearGradient(x, y, x2, y2);
    colors.forEach((color, i) =>
      g.addColorStop(i / (colors.length - 1), color),
    );
    return g;
  };
  c.fillStyle = gradient(0, 0, 1280, 840, ["#eef0eb", "#c3cfd1"]);
  c.fillRect(0, 0, 1280, 840);
  c.strokeStyle = "#60708323";
  c.lineWidth = 1;
  for (let i = 0; i < 1280; i += 40) {
    c.beginPath();
    c.moveTo(i, 0);
    c.lineTo(i, 840);
    c.moveTo(0, i);
    c.lineTo(1280, i);
    c.stroke();
  }
  c.save();
  c.translate(160, 140);
  const plate = new Path2D(
    "M80 0H214 Q250 0 266 35 L290 84 Q300 108 332 108 H628 Q660 108 670 84 L694 35 Q710 0 746 0 H880 A80 80 0 0 1 960 80 V480 A80 80 0 0 1 880 560 H746 Q710 560 694 525 L670 476 Q660 452 628 452 H332 Q300 452 290 476 L266 525 Q250 560 214 560 H80 A80 80 0 0 1 0 480 V80 A80 80 0 0 1 80 0Z",
  );
  const holes = [
    [100, 100],
    [100, 460],
    [860, 100],
    [860, 460],
  ];
  for (const [x, y] of holes) {
    plate.moveTo(x + 40, y);
    plate.arc(x, y, 40, 0, Math.PI * 2);
  }
  plate.roundRect(280, 224, 400, 112, 56);
  c.shadowColor = "#13294733";
  c.shadowBlur = 20;
  c.shadowOffsetY = 12;
  c.fillStyle = gradient(120, 0, 540, 680, [
    "#376685",
    "#15486a",
    "#326382",
    "#123960",
  ]);
  c.fill(plate, "evenodd");
  c.shadowColor = "transparent";
  c.clip(plate, "evenodd");
  c.lineWidth = 10;
  c.strokeStyle = "#0d2942";
  c.stroke(plate);
  c.lineWidth = 5;
  c.strokeStyle = "#548ca0";
  c.translate(0, 5);
  c.stroke(plate);
  c.translate(0, -5);
  for (const [x, y] of holes) {
    c.beginPath();
    c.arc(x, y, 51, 0, 2 * Math.PI);
    c.lineWidth = 17;
    c.strokeStyle = gradient(x, y - 50, x, y + 50, ["#0d2e4e", "#407299"]);
    c.stroke();
  }
  c.restore();
  let seed = 87233;
  const data = c.getImageData(0, 0, image.width, image.height);
  for (let i = 0; i < data.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const noise = (seed / 2147483647 - 0.5) * 12;
    for (let j = 0; j < 3; j++) data.data[i + j] += noise;
  }
  c.putImageData(data, 0, 0);
  const rings = trace(image, 145, false, 2);
  setDocument({
    name: "Mounting plate · example",
    image,
    objects: rings.map((p) => ({ kind: "outline", p })),
    mm: 0.125,
  });
  hint(
    "Example · 120 × 70 mm plate. Pick a contour to edit, measure between points or open a photo.",
  );
}
$("demo").onclick = demo;
// Draw evenly spaced sections of the extruded silhouette from back to front.
// An even-odd fill leaves nested cutouts open through all sections.
function preview() {
  const canvas = $("model"),
    pen = canvas.getContext("2d");
  const angle = ($("turn").value * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const rings = state.objects
    .filter((obj) => obj.kind !== "measure")
    .map((o) =>
      outline(o).map(({ x, y }) => ({
        x: x * c - y * s,
        y: (x * s + y * c) * 0.65,
      })),
    );
  const box = bounds(rings.flat());
  const depth =
    (Math.max(0, +$("thickness").value) * Math.sqrt(1 - 0.65 * 0.65)) /
    state.mm;
  const scale = Math.min(540 / (box.w || 1), 250 / (box.h + depth || 1));
  const dy = depth * scale;
  const shape = new Path2D();
  for (const ring of rings) {
    for (const p of ring)
      shape.lineTo(
        (p.x - box.x - box.w / 2) * scale,
        (p.y - box.y - box.h / 2) * scale,
      );
    shape.closePath();
  }
  pen.fillStyle = "#0b1525";
  pen.fillRect(0, 0, 640, 320);
  pen.save();
  pen.translate(320, 160 + dy / 2);
  pen.fillStyle = "#246b9c";
  for (let layer = 0; layer < dy; layer++) {
    pen.fill(shape, "evenodd");
    pen.translate(0, -1);
  }
  const face = pen.createLinearGradient(-220, -110, 240, 110);
  face.addColorStop(0, "#9de9f9");
  face.addColorStop(1, "#3dadde");
  pen.fillStyle = face;
  pen.fill(shape, "evenodd");
  pen.strokeStyle = "#c0efff";
  pen.lineWidth = 1.5;
  pen.stroke(shape);
  pen.restore();
}
$("turn").oninput = $("thickness").oninput = preview;
function layout() {
  const width = view.clientWidth,
    height = view.clientHeight,
    dpr = Math.min(2, window.devicePixelRatio || 1);
  if (width === viewW && height === viewH) return;
  viewW = width;
  viewH = height;
  view.width = width * dpr;
  view.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (state) fit();
}
layout();
new ResizeObserver(layout).observe(view);
demo();
