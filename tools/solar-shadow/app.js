import { aerial, usCoverage, savedSite, readLayers } from "./layers.js";
import { buildings, demo, json, make, shape } from "./site.js";
import { roofPoint } from "./sun.js";
import { terrain } from "./terrain.js";
import { render, timeline, paintMap } from "./render.js";
import { photo, download } from "/tools/workbench.js";

const $ = (id) => document.getElementById(id);
const on = (id, fn) => ($(id).onclick = fn);
const say = (msg) => ($("status").textContent = msg);
const defaults = () => ({ x: 0, y: 0, zoom: 1, pitch: 49, yaw: 18 });
const canvas = $("view");
let site = demo(),
  camera = defaults(),
  mode = "sun",
  selected = -1,
  frame,
  maps = {},
  worker,
  drag,
  timer;
let history = [],
  future = [],
  request = 0;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const selectedItem = () => site.items[selected];
const fmt = (n) => Number(n.toFixed(1)).toLocaleString("en-GB");
const timeLabel = () => new Date(site.time * 60000).toISOString().slice(11, 16);
const validDate = (value) =>
  /^\d{4}-\d\d-\d\d$/.test(value) &&
  value >= "1900-01-01" &&
  value <= "2100-12-31" &&
  new Date(value).toISOString().slice(0, 10) === value;
function redraw() {
  frame = render(site, camera, selected, maps[mode]?.canvas);
  if (!frame) return;
  $("clock").textContent = timeLabel();
  $("time").value = site.time;
  const { alt, az, lit } = frame.sun;
  $("angles").textContent =
    (lit ? "" : "No direct sun · ") +
    "Altitude " +
    fmt(alt) +
    "° · Azimuth " +
    fmt(az) +
    "°";
  $("yaw").value = camera.yaw;
  $("pitch").value = camera.pitch;
  timeline(site, maps.day?.samples);
  $("legend").hidden = mode === "sun";
  $("hours").textContent = maps[mode]
    ? "0 – " + fmt(maps[mode].possible) + " h / " + mode
    : "Calculating…";
}
function updateYield() {
  const area = Number($("area").value);
  if ($("area").checkValidity() && area > 0) site.area = area;
  $("yield").textContent =
    maps.year && area && $("area").checkValidity()
      ? "≈ " + fmt(maps.year.energy * site.area * 0.2) + " kWh / year"
      : "—";
}
function calculate() {
  worker?.terminate();
  maps = {};
  $("daily").textContent = $("annual").textContent = "…";
  const roof = site.items[site.roof];
  if (roof) site.probe = roofPoint(roof);
  $("surface").textContent = roof ? "Roof #" + (site.roof + 1) : "Ground";
  $("csv").disabled = true;
  $("probe").textContent =
    fmt(site.probe[0]) + " m east · " + fmt(site.probe[1]) + " m north";
  updateYield();
  redraw();
  const fail = () => {
    $("daily").textContent = $("annual").textContent = "—";
    say("Heatmaps require a browser with OffscreenCanvas and worker support.");
    changeMode("sun");
  };
  if (!window.OffscreenCanvas || !window.Worker) return fail();
  worker = new Worker("/tools/solar-shadow/exposure.js", { type: "module" });
  worker.onerror = fail;
  worker.onmessage = ({ data }) => {
    maps[data.period] = { ...data, canvas: paintMap(data) };
    $(data.period === "day" ? "daily" : "annual").textContent =
      fmt(data.hours) + " h";
    updateYield();
    if (mode === data.period || data.period === "day") redraw();
    if (data.period === "year") {
      worker.terminate();
      $("csv").disabled = false;
    }
  };
  const { roads, overlay, ...simulation } = site;
  worker.postMessage(simulation);
}
function changeMode(key) {
  mode = key;
  if (mode !== "sun") {
    moving = false;
    pause();
    camera.pitch = 90;
  }
  syncLayers();
  document
    .querySelectorAll("[data-mode]")
    .forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  redraw();
}
function inspect() {
  $("object").value = selected;
  const item = selectedItem();
  $("editor").hidden = !item;
  if (!item) return;
  $("roof").hidden = !(item.type === "block" || item.type === "building");
  $("widthLabel").hidden = item.type === "building";
  $("depthLabel").hidden = item.type === "building" || item.type === "tree";
  $("width").value = item.w || 1;
  $("depth").value = item.d || 1;
  $("height").value = item.h;
  $("turn").value = item.turn;
}
let moving = false,
  imageRequest = 0;
function syncLayers() {
  const o = site.overlay;
  $("roads").setAttribute("aria-pressed", site.streets !== false);
  $("usgs").hidden = !usCoverage(site);
  $("adjust").hidden = !o;
  $("chooseImage").textContent = o ? "Replace image" : "Add image";
  $("align").textContent = moving ? "Lock image" : "Move image";
  $("align").setAttribute("aria-pressed", moving);
  $("mapNote").textContent = o
    ? (o.usgs ? "USDA, USGS The National Map · " : "Local image · ") +
      (mode !== "sun"
        ? "Image hidden in heatmaps. Select Shadows to see it."
        : moving
          ? "Drag the image on the map. Adjust width and rotation, then lock."
          : "Image locked to ground. Included in saved projects.")
    : "Align a satellite image or site plan from your device. US aerial imagery is available for sites in the contiguous US.";
  if (o) {
    $("span").value = o.width;
    $("opacity").value = o.opacity;
    $("rotation").value = o.angle;
    $("degrees").textContent = fmt(o.angle) + "°";
    $("offset").textContent =
      "Centre: " + fmt(o.x) + " m east · " + fmt(o.y) + " m north";
  }
}
function northUp() {
  pause();
  camera = { ...defaults(), pitch: 90, yaw: 0 };
  changeMode("sun");
}
on("north", northUp);
on("roads", () => {
  checkpoint();
  site.streets = site.streets === false;
  syncLayers();
  redraw();
});
on("align", () => {
  moving = !moving;
  if (moving) northUp();
  syncLayers();
});
on("discard", () => {
  imageRequest++;
  checkpoint();
  delete site.overlay;
  moving = false;
  syncLayers();
  redraw();
});
async function addPicture(file) {
  const ticket = ++imageRequest;
  const target = site;
  say(file ? "Reading image…" : "Loading USGS aerial imagery…");
  try {
    const image = file ? await photo(file, 2048) : await aerial(site);
    if (ticket !== imageRequest || site !== target) return;
    checkpoint();
    site.overlay = {
      canvas: image,
      x: 0,
      y: 0,
      angle: 0,
      width: site.radius * 2,
      opacity: file ? 70 : 100,
      usgs: !file,
    };
    moving = !!file;
    syncLayers();
    northUp();
    say("");
  } catch {
    if (ticket === imageRequest && site === target)
      say(
        file
          ? "Could not read that image. Try PNG or JPEG."
          : "USGS imagery unavailable here. Try uploading an image.",
      );
  }
}
on("usgs", () => addPicture(null));
on("chooseImage", () => $("picture").click());
$("picture").onchange = () => {
  const file = $("picture").files[0];
  $("picture").value = "";
  if (file) addPicture(file);
};
for (const [id, key] of [
  ["span", "width"],
  ["rotation", "angle"],
  ["opacity", "opacity"],
]) {
  const input = $(id);
  let previous;
  input.oninput = () => {
    if (!site.overlay || !input.value || !input.checkValidity()) return;
    if (!previous || previous.o !== site.overlay)
      previous = { o: site.overlay, value: site.overlay[key] };
    site.overlay[key] = input.valueAsNumber;
    $("degrees").textContent = fmt(site.overlay.angle) + "°";
    redraw();
  };
  input.onchange = () => {
    if (previous && previous.o === site.overlay) {
      const current = site.overlay[key];
      site.overlay[key] = previous.value;
      checkpoint();
      site.overlay[key] = current;
    }
    previous = null;
    syncLayers();
  };
}
// Keep immutable map geometry and image pixels shared between undo steps.
function snapshot() {
  const { overlay, roads, ...rest } = site;
  return {
    ...structuredClone(rest),
    roads,
    overlay: overlay && { ...overlay },
  };
}

function sync() {
  syncLayers();
  $("location").textContent = site.name;
  $("metadata").textContent = [
    site.lat.toFixed(5) + ", " + site.lon.toFixed(5),
    site.demo
      ? "Example buildings"
      : site.items.length + " objects · approximate heights",
    site.horizon ? Math.round(site.elevation) + " m elevation" : "Flat ground",
  ].join(" · ");
  $("date").value = site.date;
  $("area").value = site.area;
  $("object").replaceChildren(
    new Option("Select an object", -1),
    ...site.items.map(
      (o, i) => new Option(i + 1 + " · " + o.type + " · " + fmt(o.h) + " m", i),
    ),
  );
  inspect();
  calculate();
}
function checkpoint() {
  history.push(snapshot());
  if (history.length > 25) history.shift();
  future = [];
  $("undo").disabled = false;
  $("redo").disabled = true;
}
function restore(stack, other) {
  if (!stack.length) return;
  pause();
  request++;
  other.push(snapshot());
  site = stack.pop();
  moving = false;
  drag = null;
  selected = -1;
  $("undo").disabled = !history.length;
  $("redo").disabled = !future.length;
  camera = defaults();
  say("");
  sync();
}
function replace(next) {
  pause();
  request++;
  checkpoint();
  site = next;
  moving = false;
  drag = null;
  selected = -1;
  camera = defaults();
  $("matches").replaceChildren();
  sync();
}
on("undo", () => restore(history, future));
on("redo", () => restore(future, history));
on("demo", () => {
  replace(demo());
  say("");
});
on("fit", () => {
  camera = defaults();
  redraw();
});
function zoom(factor) {
  camera.zoom = clamp(camera.zoom * factor, 0.4, 10);
  redraw();
}
on("plus", () => zoom(1.25));
on("minus", () => zoom(0.8));
for (let key of ["pitch", "yaw"]) {
  $(key).oninput = () => {
    camera[key] = Number($(key).value);
    redraw();
  };
}
document
  .querySelectorAll("[data-mode]")
  .forEach((btn) => (btn.onclick = () => changeMode(btn.dataset.mode)));
function pause() {
  clearInterval(timer);
  timer = null;
  $("play").textContent = "▶";
}
on("play", () => {
  if (timer) return pause();
  changeMode("sun");
  $("play").textContent = "Ⅱ";
  timer = setInterval(() => {
    site.time = (site.time + 5) % 1440;
    redraw();
  }, 100);
});
$("date").onchange = () => {
  if (!validDate($("date").value)) return ($("date").value = site.date);
  checkpoint();
  site.date = $("date").value;
  calculate();
};
$("time").oninput = () => {
  pause();
  site.time = Number($("time").value);
  changeMode("sun");
};
$("area").oninput = updateYield;
$("object").onchange = () => {
  selected = Number($("object").value);
  if (selectedItem()) {
    camera.x = selectedItem().x;
    camera.y = selectedItem().y;
  }
  inspect();
  redraw();
};
const inBounds = (n) => clamp(n, -site.radius, site.radius);
document.querySelectorAll("[data-add]").forEach(
  (btn) =>
    (btn.onclick = () => {
      if (site.items.length >= 250)
        return say("Delete an object first. Maximum 250.");
      checkpoint();
      const type = btn.dataset.add;
      const size = { block: [6, 8, 6], fence: [1.8, 8, 0.3], tree: [5, 4, 4] }[
        type
      ];
      selected =
        site.items.push(
          make(type, inBounds(camera.x), inBounds(camera.y), ...size),
        ) - 1;
      say("Added at view centre. Drag to position.");
      sync();
    }),
);
on("roof", () => {
  if (!selectedItem()) return;
  checkpoint();
  site.roof = selected;
  calculate();
});
on("remove", () => {
  if (!selectedItem()) return;
  checkpoint();
  if (site.roof === selected) delete site.roof;
  else if (site.roof > selected) site.roof--;
  site.items.splice(selected, 1);
  selected = -1;
  sync();
});
for (const [id, key] of Object.entries({
  height: "h",
  width: "w",
  depth: "d",
  turn: "turn",
})) {
  const input = $(id);
  input.onchange = () => {
    const o = selectedItem();
    if (!o || !input.value || !input.checkValidity()) return inspect();
    checkpoint();
    o[key] = Number(input.value);
    if (o.type !== "building") o.points = shape(o.type, o.w, o.d);
    sync();
  };
}
const mouse = (e) => {
  const box = canvas.getBoundingClientRect();
  return [e.clientX - box.left, e.clientY - box.top];
};
canvas.onpointerdown = (e) => {
  if (drag) return;
  const [x, y] = mouse(e);
  const hit = moving ? -2 : e.shiftKey ? -1 : frame.hit(x, y);
  selected = hit === -2 ? -1 : hit;
  const anchor = moving ? site.overlay : selectedItem() || camera;
  drag = {
    x,
    y,
    hit,
    start: frame.unproject(x, y),
    unproject: frame.unproject,
    anchor,
    u: anchor.x,
    v: anchor.y,
    id: e.pointerId,
  };
  canvas.setPointerCapture(e.pointerId);
  inspect();
  redraw();
};
canvas.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  const [x, y] = mouse(e);
  if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 4) return;
  if (!drag.moved && drag.hit !== -1) checkpoint();
  drag.moved = true;
  const [a, b] = drag.unproject(x, y);
  if (drag.hit === -2) {
    drag.anchor.x = drag.u + a - drag.start[0];
    drag.anchor.y = drag.v + b - drag.start[1];
    syncLayers();
    redraw();
    return;
  }
  const sign = drag.hit < 0 ? -1 : 1;
  drag.anchor.x = inBounds(drag.u + sign * (a - drag.start[0]));
  drag.anchor.y = inBounds(drag.v + sign * (b - drag.start[1]));
  redraw();
};
canvas.onpointerup = canvas.onpointercancel = (e) => {
  if (drag?.id !== e.pointerId) return;
  if (!drag.moved && drag.hit === -1 && e.type === "pointerup") {
    checkpoint();
    delete site.roof;
    site.probe = drag.start.map(inBounds);
    calculate();
  }
  if (drag.moved && drag.hit >= 0) calculate();
  drag = null;
};
async function locate(name, lat, lon) {
  const ticket = ++request;
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 84 ||
    Math.abs(lon) > 180
  )
    return say("Enter latitude within ±84 and longitude within ±180.");
  $("matches").replaceChildren();
  say("Loading buildings and terrain…");
  const [geometry, land] = await Promise.allSettled([
    buildings(lat, lon),
    terrain(lat, lon),
  ]);
  if (ticket !== request) return;
  replace({
    name,
    lat,
    lon,
    items: geometry.value?.items || [],
    roads: geometry.value?.roads || [],
    radius: 90,
    probe: [0, 0],
    area: site.area,
    date: site.date,
    time: site.time,
    dx: 0,
    dy: 0,
    ...land.value,
  });
  say(
    [
      geometry.status === "rejected"
        ? "Map data unavailable. Add blocks manually."
        : site.items.length
          ? "Based on mapped footprints. Check heights before use."
          : "No buildings mapped nearby.",
      land.status === "rejected"
        ? "Elevation unavailable. Using flat ground."
        : "",
    ].join(" "),
  );
}
$("search").onsubmit = async (e) => {
  e.preventDefault();
  const q = $("address").value.trim();
  if (!q) return;
  const coord = q.split(",").map((v) => v.trim());
  if (coord.length === 2 && coord.every((v) => v && Number.isFinite(Number(v))))
    return locate(q, ...coord.map(Number));
  const ticket = ++request;
  $("matches").replaceChildren();
  say("Searching…");
  try {
    const { features } = await json(
      "https://photon.komoot.io/api/?q=" + encodeURIComponent(q) + "&limit=4",
    );
    if (ticket !== request) return;
    say(
      features.length
        ? "Choose a match."
        : "No matches. Try latitude, longitude.",
    );
    for (const { properties: p, geometry: g } of features) {
      const button = document.createElement("button");
      const name =
        [
          ...new Set(
            [
              p.name,
              [p.housenumber, p.street].filter(Boolean).join(" "),
              p.city,
              p.country,
            ].filter(Boolean),
          ),
        ].join(", ") || q;
      button.textContent = name;
      button.onclick = () => locate(name, g.coordinates[1], g.coordinates[0]);
      $("matches").append(button);
    }
  } catch {
    if (ticket === request)
      say("Search unavailable. Enter latitude, longitude instead.");
  }
};
on("save", () =>
  download(
    new Blob(
      [JSON.stringify({ version: 1, site: savedSite(site), camera, mode })],
      {
        type: "application/json",
      },
    ),
    "solar-study.json",
  ),
);
on("open", () => $("file").click());
const bounded = (v, max = 1e4) => Number.isFinite(v) && Math.abs(v) <= max;
const point = (p) =>
  Array.isArray(p) && p.length === 2 && p.every((v) => bounded(v));
function valid(s, c) {
  return (
    typeof s.name === "string" &&
    validDate(s.date) &&
    bounded(s.lat, 84) &&
    bounded(s.lon, 180) &&
    bounded(s.dx, 10) &&
    bounded(s.dy, 10) &&
    bounded(s.time, 1439) &&
    s.time >= 0 &&
    s.area > 0 &&
    bounded(s.area) &&
    [40, 90].includes(s.radius) &&
    point(s.probe) &&
    (!s.horizon ||
      (Array.isArray(s.horizon) &&
        s.horizon.length === 360 &&
        s.horizon.every((v) => bounded(v, 90)) &&
        bounded(s.elevation))) &&
    Array.isArray(s.items) &&
    s.items.length <= 250 &&
    (s.roof === undefined || (Number.isInteger(s.roof) && !!s.items[s.roof])) &&
    s.items.every(
      (o) =>
        ["building", "tree", "block", "fence"].includes(o.type) &&
        bounded(o.x) &&
        bounded(o.y) &&
        bounded(o.h, 900) &&
        o.h > 0 &&
        bounded(o.turn, 180) &&
        (o.type === "building" || (bounded(o.w, 100) && bounded(o.d, 100))) &&
        Array.isArray(o.points) &&
        o.points.length >= 3 &&
        o.points.length <= 2000 &&
        o.points.every(point),
    ) &&
    bounded(c.x) &&
    bounded(c.y) &&
    bounded(c.yaw, 180) &&
    bounded(c.pitch, 90) &&
    c.pitch >= 18 &&
    bounded(c.zoom, 10) &&
    c.zoom >= 0.4
  );
}
$("file").onchange = async () => {
  const file = $("file").files[0];
  if (!file) return;
  try {
    if (file.size > 16000000) throw Error();
    const data = JSON.parse(await file.text());
    if (
      data.version !== 1 ||
      !valid(data.site, data.camera) ||
      !["sun", "day", "year"].includes(data.mode)
    )
      throw Error();
    await readLayers(data.site);
    replace(data.site);
    changeMode(data.mode);
    camera = data.camera;
    redraw();
    say("Study loaded.");
  } catch {
    say("Choose a valid Solar Shadow project file.");
  }
  $("file").value = "";
};
on("csv", () => {
  if (!maps.day) return;
  const rows = [
    "Date,UTC midpoint,Direct sun at probe,Probe elevation above ground (m)",
  ];
  for (let m = 7.5; m < 1440; m += 15) {
    const t = new Date(m * 60000).toISOString().slice(11, 19);
    rows.push(
      [
        site.date,
        t,
        maps.day.samples.includes(m) ? 1 : 0,
        site.items[site.roof]?.h || 0,
      ].join(","),
    );
  }
  download(
    new Blob([rows.join("\r\n")], { type: "text/csv" }),
    "sunlight-" + site.date + ".csv",
  );
});
on("png", () => {
  if (mode !== "sun" && !maps[mode])
    return say("Wait for the heatmap to finish.");
  const image = document.createElement("canvas");
  image.width = Math.max(820, canvas.width);
  image.height = (image.width * canvas.height) / canvas.width + 120;
  const ctx = image.getContext("2d");
  ctx.drawImage(canvas, 0, 0, image.width, image.height - 120);
  ctx.fillStyle = "#153d47";
  ctx.fillRect(0, image.height - 120, image.width, 120);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 22px system-ui";
  ctx.fillText(site.name, 22, image.height - 86, image.width - 40);
  ctx.font = "17px system-ui";
  const study =
    mode === "sun"
      ? site.date + " · " + timeLabel() + " UTC"
      : mode === "day"
        ? site.date
        : site.date.slice(0, 4);
  ctx.fillText(
    study +
      " · " +
      (maps[mode]
        ? "Direct sun, blue to orange: 0 – " + fmt(maps[mode].possible) + " h"
        : "Shadow study") +
      " · Approximate",
    22,
    image.height - 53,
    image.width - 40,
  );
  ctx.font = "14px system-ui";
  ctx.fillText(
    (site.overlay?.usgs ? "USDA, USGS The National Map · " : "") +
      "OpenFreeMap · OpenMapTiles · © OpenStreetMap contributors · Elevation © Mapzen via AWS Open Data",
    22,
    image.height - 20,
    image.width - 40,
  );
  image.toBlob((blob) => download(blob, "solar-study.png"));
});
window.addEventListener("keydown", (e) => {
  if (/INPUT|SELECT/.test(e.target.tagName)) return;
  if (e.target.tagName === "BUTTON" && e.key === " ") return;
  if (e.key === " ") {
    e.preventDefault();
    $("play").click();
  }
  if (e.key === "Delete") $("remove").click();
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    pause();
    site.time = (site.time + 1440 + (e.key === "ArrowRight" ? 15 : -15)) % 1440;
    changeMode("sun");
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    $(e.shiftKey ? "redo" : "undo").click();
  }
});
$("undo").disabled = $("redo").disabled = true;
new ResizeObserver(redraw).observe(canvas);
sync();
