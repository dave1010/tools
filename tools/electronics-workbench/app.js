import {
  component,
  gate,
  generator,
  specs,
  simulate,
  terminals,
  validate,
} from "./circuit.mjs";
import { examples, example } from "./examples.mjs";

const $ = (id) => document.getElementById(id);
const svg = $("scene"),
  plot = $("plot"),
  ctx = plot.getContext("2d");
const short = {
  resistor: "R",
  capacitor: "C",
  inductor: "L",
  diode: "D",
  ground: "G",
  dc: "V",
  sine: "V",
  pulse: "V",
  switch: "S",
  and: "U",
  or: "U",
  not: "U",
  xor: "U",
};
const label = (p) => short[p.type] + p.id;
const fmt = (value, d = 3) => Number(value.toFixed(d));
const voltage = (x) => fmt(x) + " V";
let project = example("low"),
  mode = "wire",
  pending = null,
  part = project.parts[2],
  wire = -1,
  drag = null,
  result;
let cx = 0,
  cy = 0,
  z = 1;
const undo = [],
  redo = [];
function history() {
  undo.push(structuredClone(project));
  if (undo.length > 60) undo.shift();
  redo.length = 0;
}
function restore(from, to) {
  if (!from.length) return;
  to.push(project);
  project = from.pop();
  clearSelection();
  refresh();
}
function hint(msg) {
  $("hint").textContent = msg;
}
function tool(k) {
  mode = k;
  pending = null;
  for (const b of $("palette").children)
    b.setAttribute("aria-pressed", b.dataset.tool === k);
  for (const b of $("modes").children)
    b.setAttribute("aria-pressed", b.dataset.mode === k);
  $("cancel").hidden = k === "wire";
  hint(
    k === "wire"
      ? "Click two terminals to wire them. Drag parts to move or drag the grid to pan."
      : k === "a" || k === "b"
        ? "Pick a terminal for channel " + k.toUpperCase() + "."
        : "Click the grid to place a component.",
  );
}
function clearSelection() {
  part = null;
  wire = -1;
  tool("wire");
}
for (const [k, [name]] of Object.entries(specs)) {
  const b = document.createElement("button");
  b.textContent = "+ " + name;
  b.dataset.tool = k;
  b.onclick = () => tool(k);
  $("palette").append(b);
}
for (const b of $("modes").children) b.onclick = () => tool(b.dataset.mode);
$("cancel").onclick = () => tool("wire");

function viewport() {
  const w = svg.clientWidth / z,
    h = svg.clientHeight / z;
  svg.setAttribute("viewBox", [cx - w / 2, cy - h / 2, w, h].join(" "));
}
function fit() {
  if (!project.parts.length) {
    cx = 300;
    cy = 200;
    z = Math.min(1.5, svg.clientWidth / 600);
  } else {
    const xs = project.parts.map((p) => p.x),
      ys = project.parts.map((p) => p.y);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    cx = (minX + maxX) / 2;
    cy = (minY + maxY) / 2;
    z = Math.min(
      2,
      svg.clientWidth / (maxX - minX + 240),
      svg.clientHeight / (maxY - minY + 205),
    );
  }
  viewport();
}
const zchange = (f) => {
  z = Math.max(0.04, Math.min(4, z * f));
  viewport();
};
$("fit").onclick = fit;
$("smaller").onclick = () => zchange(0.8);
$("larger").onclick = () => zchange(1.25);
new ResizeObserver(fit).observe(svg);
function coords(e) {
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(
    svg.getScreenCTM().inverse(),
  );
}
function sym(p) {
  const leads = '<path d="M-60 0H-30M30 0H60"/>';
  if (gate(p)) {
    return (
      '<rect x="-34" y="-30" width="68" height="60" rx="7"/><path d="M34 0H60 ' +
      (p.type === "not" ? "M-60 0H-34" : "M-60 -20H-34 M-60 20H-34") +
      '"/>'
    );
  }
  if (p.type === "ground")
    return '<path d="M0 -20V0 M-20 0H20 M-12 7H12 M-4 14H4"/>';
  if (p.type === "resistor")
    return (
      leads + '<path d="M-30 0l5 -11 10 22 10 -22 10 22 10 -22 10 22 5 -11"/>'
    );
  if (p.type === "capacitor")
    return '<path d="M-60 0H-6 M6 0H60 M-6 -22V22 M6 -22V22"/>';
  if (p.type === "diode")
    return '<path d="M-60 0H60 M15 -19V19"/><path fill="#243a58" d="M-16 -18L15 0L-16 18Z"/>';
  if (p.type === "inductor")
    return (
      leads +
      '<path d="M-30 0a10 13 0 0 1 20 0a10 13 0 0 1 20 0a10 13 0 0 1 20 0"/>'
    );
  if (p.type === "switch")
    return (
      '<path d="M-60 0H-20 L20 ' +
      (p.value ? 0 : -20) +
      ' M20 0H60"/><circle cx="-20" r="4"/><circle cx="20" r="4"/>'
    );
  const inner =
    p.type === "sine"
      ? "M-19 0Q-10 -23 0 0T19 0"
      : p.type === "pulse"
        ? "M-18 10H-10V-10H9V10H18"
        : "M-18 0H-4 M-11 -7V7 M12 -7V7";
  return leads + '<circle r="30"/><path d="' + inner + '"/>';
}
function desc(p) {
  if (gate(p)) return specs[p.type][0];
  if (p.type === "ground") return "0 V";
  if (p.type === "switch") return p.value ? "Closed" : "Open";
  return (
    p.value +
    " " +
    specs[p.type][1] +
    (generator(p) ? " · " + p.hz + " Hz" : "")
  );
}
function draw() {
  const pins = project.parts.flatMap(terminals);
  const get = (k) => pins.find((t) => t.key === k);
  let html = "";
  project.wires.forEach(([a, b], i) => {
    const u = get(a),
      v = get(b);
    // Route above vertical terminals, or through a central horizontal bend.
    const first = project.parts.find((p) => p.id === Number(a.split(".")[0]));
    const vertical = first.turn % 2;
    const path =
      "M" +
      u.x +
      " " +
      u.y +
      (vertical ? " V" + v.y + " H" + v.x : " H" + v.x + " V" + v.y);
    html +=
      '<g data-wire="' +
      i +
      '" fill="none"><path stroke-width="16" stroke="transparent" d="' +
      path +
      '"/><path stroke-width="3" stroke="' +
      (wire === i ? "#f87c24" : "#219785") +
      '" d="' +
      path +
      '"/></g>';
  });
  for (const p of project.parts) {
    const vertical = p.turn % 2;
    const tx = vertical ? 42 : 0,
      ty = vertical ? -6 : -50;
    const active = p === part;
    html +=
      '<g data-part="' +
      p.id +
      '" transform="translate(' +
      p.x +
      " " +
      p.y +
      ')" font-family="system-ui" font-size="14" text-anchor="' +
      (vertical ? "start" : "middle") +
      '">';
    html +=
      '<g transform="rotate(' +
      p.turn * 90 +
      ')" fill="#f7faff" stroke="' +
      (active ? "#2062cf" : "#243a58") +
      '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">';
    html +=
      '<rect x="-50" y="-36" width="100" height="72" rx="10" fill="' +
      (active ? "#deeaff" : "transparent") +
      '" stroke="' +
      (active ? "#96befc" : "none") +
      '" stroke-width="1.5"/>' +
      sym(p) +
      "</g>";
    if (gate(p))
      html +=
        '<text x="0" y="5" text-anchor="middle" font-weight="700">' +
        desc(p) +
        "</text>";
    if (p.type !== "ground")
      html +=
        '<text x="' +
        tx +
        '" y="' +
        ty +
        '" fill="#1c3e68" font-weight="700">' +
        label(p) +
        '</text><text x="' +
        tx +
        '" y="' +
        (ty + 17) +
        '" fill="#496482">' +
        (gate(p) ? "" : desc(p)) +
        "</text>";
    html += "</g>";
  }
  for (const pin of pins) {
    html +=
      '<g transform="translate(' +
      pin.x +
      " " +
      pin.y +
      ')"><circle data-pin="' +
      pin.key +
      '" r="8" fill="' +
      (pending === pin.key ? "#5be2bd" : "#fff") +
      '" stroke="#2462b7" stroke-width="2.5"/>';
    project.channels.forEach((k, i) => {
      if (pin.key === k)
        html +=
          '<g pointer-events="none" transform="translate(' +
          (i ? 16 : -16) +
          ' -16)"><circle r="11" fill="' +
          (i ? "#39cfb5" : "#ffbf43") +
          '"/><text text-anchor="middle" font-size="13" font-weight="700" y="4">' +
          (i ? "B" : "A") +
          "</text></g>";
    });
    html += "</g>";
  }
  $("drawing").innerHTML = html;
}
function attach(k) {
  if (mode === "a" || mode === "b") {
    history();
    project.channels[mode === "a" ? 0 : 1] = k;
    tool("wire");
    refresh();
  } else if (pending) {
    if (
      pending !== k &&
      project.wires.length < 100 &&
      !project.wires.some((pair) => pair.includes(k) && pair.includes(pending))
    ) {
      history();
      project.wires.push([pending, k]);
    }
    clearSelection();
    refresh();
  } else {
    pending = k;
    hint("Choose the other terminal. Press Esc to cancel.");
    $("cancel").hidden = false;
    draw();
  }
}
const snap = (v) => Math.max(-10000, Math.min(10000, Math.round(v / 20) * 20));
svg.onpointerdown = (e) => {
  if (e.button !== 0 || drag) return;
  svg.focus({ preventScroll: true });
  const q = coords(e),
    target = e.target;
  if (Object.hasOwn(specs, mode)) {
    if (project.parts.length >= 36) {
      hint("Maximum 36 components.");
      return;
    }
    history();
    const id = 1 + Math.max(0, ...project.parts.map((p) => p.id));
    part = component(
      mode,
      id,
      snap(q.x),
      snap(q.y),
      mode === "dc" || mode === "sine" || mode === "pulse" ? 1 : 0,
    );
    project.parts.push(part);
    wire = -1;
    tool("wire");
    refresh();
    return;
  }
  if (target.dataset.pin) return attach(target.dataset.pin);
  clearSelection();
  const line = target.closest("[data-wire]");
  if (line) {
    wire = Number(line.dataset.wire);
    refresh();
    return;
  }
  part = project.parts.find(
    (p) => p.id === Number(target.closest("[data-part]")?.dataset.part),
  );
  drag = {
    q,
    dx: (part?.x || 0) - q.x,
    dy: (part?.y || 0) - q.y,
    moved: false,
  };
  svg.setPointerCapture(e.pointerId);
  refresh();
};
svg.onpointermove = (e) => {
  if (!drag) return;
  const q = coords(e);
  if (part) {
    if (Math.hypot(q.x - drag.q.x, q.y - drag.q.y) < 4 && !drag.moved) return;
    if (!drag.moved) history();
    drag.moved = true;
    part.x = snap(q.x + drag.dx);
    part.y = snap(q.y + drag.dy);
    draw();
  } else {
    cx += drag.q.x - q.x;
    cy += drag.q.y - q.y;
    viewport();
  }
};
svg.onlostpointercapture = () => {
  drag = null;
  $("undo").disabled = !undo.length;
  $("redo").disabled = !redo.length;
};

$("rotate").onclick = () => {
  if (part) {
    history();
    part.turn = (part.turn + 1) % 4;
    draw();
    refresh();
  }
};
$("remove").onclick = () => {
  if (wire === -1 && !part) return;
  history();
  if (part) {
    const keys = terminals(part).map((p) => p.key);
    project.parts.splice(project.parts.indexOf(part), 1);
    project.wires = project.wires.filter(
      (pair) => !pair.some((k) => keys.includes(k)),
    );
    project.channels = project.channels.map((k) =>
      keys.includes(k) ? null : k,
    );
  } else project.wires.splice(wire, 1);
  clearSelection();
  refresh();
};
function field(title, key, min, max) {
  const label = document.createElement("label");
  label.textContent = title;
  const input = document.createElement("input");
  Object.assign(input, {
    type: "number",
    value: part[key],
    step: "any",
    min,
    max,
  });
  input.onchange = () => {
    if (!input.checkValidity() || !input.value) {
      input.value = part[key];
      return;
    }
    history();
    part[key] = input.valueAsNumber;
    refresh();
  };
  label.append(input);
  $("fields").append(label);
}
function editor() {
  $("undo").disabled = !undo.length;
  $("redo").disabled = !redo.length;
  $("remove").disabled = wire === -1 && !part;
  $("rotate").disabled = !part;
  $("fields").replaceChildren();
  $("title").textContent = part
    ? label(part) + " · " + specs[part.type][0]
    : wire >= 0
      ? "Wire " + (wire + 1)
      : "Inspector";
  if (!part) {
    $("fields").textContent =
      wire >= 0 ? "Delete to disconnect." : "Select a component to inspect it.";
    return;
  }
  if (part.type === "switch") {
    const button = document.createElement("button");
    button.textContent = part.value ? "Open switch" : "Close switch";
    button.onclick = () => {
      history();
      part.value = +!part.value;
      refresh();
    };
    $("fields").append(button);
  } else if (!gate(part) && part.type !== "ground") {
    const [, unit, , min, max] = specs[part.type];
    field("Value (" + unit + ")", "value", min, max);
    if (generator(part)) field("Frequency (Hz)", "hz", 0.1, 10000);
  }
}
const channel = (i) =>
  result.traces[result.index.get(project.channels[i]) ?? 0];
function measurements() {
  const i = Number($("cursor").value);
  const el = result.branches.find((e) => e.p === part);
  $("meters").replaceChildren();
  if (el) {
    const v = result.traces[el.a][i] - result.traces[el.b][i],
      a = el.current[i];
    for (const [key, value] of [
      ["Voltage", voltage(v)],
      ["Current", fmt(1000 * a) + " mA"],
      ["Power", fmt(v * a * 1000) + " mW"],
    ]) {
      const t = document.createElement("span");
      t.textContent = key;
      const n = document.createElement("strong");
      n.textContent = value;
      t.append(n);
      $("meters").append(t);
    }
  }
  const digital = $("digital").checked;
  const signals = [channel(0), channel(1)];
  const max = Math.max(
    0.01,
    ...signals.map((s) => Math.max(...s, -Math.min(...s))),
  );
  const y = (v) => 180 - (v * 148) / max;
  ctx.fillStyle = "#091525";
  ctx.fillRect(0, 0, 800, 360);
  ctx.lineWidth = 1.5;
  for (let j = 0; j < 11; j++) {
    ctx.strokeStyle = j === 5 ? "#46637c" : "#20364c";
    ctx.beginPath();
    ctx.moveTo(j * 80, 0);
    ctx.lineTo(j * 80, 360);
    ctx.moveTo(0, j * 36);
    ctx.lineTo(800, j * 36);
    ctx.stroke();
  }
  const text = [];
  signals.forEach((s, k) => {
    const value = s[i];
    text.push(
      project.channels[k]
        ? digital
          ? value >= 2.5
            ? "HIGH"
            : "LOW"
          : voltage(value)
        : "Off",
    );
    if (!project.channels[k]) return;
    ctx.strokeStyle = k ? "#53efce" : "#ffd469";
    ctx.lineWidth = 4;
    ctx.beginPath();
    s.forEach((v, j) =>
      ctx.lineTo(
        (j * 800) / result.count,
        digital ? 40 + k * 175 + (v < 2.5 ? 105 : 0) : y(v),
      ),
    );
    ctx.stroke();
  });
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo((i * 800) / result.count, 0);
  ctx.lineTo((i * 800) / result.count, 360);
  ctx.stroke();
  ctx.font = "20px monospace";
  ctx.fillStyle = "#d7e6fa";
  ctx.fillText(digital ? "2.5 V threshold" : "±" + voltage(max), 12, 23);
  $("readings").innerHTML =
    "<span>A " +
    text[0] +
    "</span><span>" +
    fmt(i * result.h * 1000) +
    " ms</span><span>B " +
    text[1] +
    "</span>";
}
function refresh() {
  result = simulate(project);
  const opts = [["", "Off"]];
  for (const p of project.parts)
    terminals(p).forEach(({ key }, i) =>
      opts.push([key, label(p) + " · " + (i + 1)]),
    );
  ["a", "b"].forEach((id, i) => {
    $(id).replaceChildren(...opts.map(([k, l]) => new Option(l, k)));
    $(id).value = project.channels[i] || "";
  });
  $("duration").value = project.duration;
  $("listen").disabled = !project.channels[1];
  $("warning").textContent = !project.parts.some((p) => p.type === "ground")
    ? "Add a ground reference for meaningful voltages."
    : result.unsettled
      ? "Diode solver did not converge."
      : project.parts.some((p) => generator(p) && p.hz * result.h > 0.05)
        ? "Reduce the time window to resolve this frequency."
        : "";
  draw();
  editor();
  measurements();
}
$("cursor").oninput = measurements;
$("digital").onchange = measurements;
function seek(e) {
  const rect = plot.getBoundingClientRect();
  $("cursor").value = Math.round(
    (result.count * (e.clientX - rect.left)) / rect.width,
  );
  measurements();
}
plot.onpointerdown = (e) => {
  plot.setPointerCapture(e.pointerId);
  seek(e);
};
plot.onpointermove = (e) => {
  if (e.buttons) seek(e);
};
for (const ms of [1, 2, 5, 10, 20, 25, 40, 50, 100, 200, 500, 1000])
  $("duration").add(new Option(ms + " ms", ms / 1000));
$("duration").onchange = () => {
  history();
  project.duration = Number($("duration").value);
  refresh();
};
["a", "b"].forEach(
  (id, i) =>
    ($(id).onchange = () => {
      history();
      project.channels[i] = $(id).value || null;
      refresh();
    }),
);
let audio;
$("listen").onclick = async () => {
  try {
    audio ??= new AudioContext();
    await audio.resume();
    const data = channel(1);
    const mean = data.reduce((a, b) => a + b, 0) / data.length;
    const peak = Math.max(...data) - Math.min(...data);
    if (peak < 0.001) {
      hint("No changing signal on channel B.");
      return;
    }
    const length = Math.round(project.duration * audio.sampleRate);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++)
      samples[i] =
        (0.18 * (data[Math.floor((i * result.count) / length)] - mean)) / peak;
    const src = audio.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(audio.destination);
    src.start();
    src.stop(audio.currentTime + 1);
  } catch {
    hint("Audio playback unavailable.");
  }
};
function save(text, name, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
$("save").onclick = () =>
  save(JSON.stringify(project, null, 2), "circuit.json", "application/json");
$("export").onclick = () => {
  const copy = svg.cloneNode(true);
  copy.setAttribute("width", svg.clientWidth);
  copy.setAttribute("height", svg.clientHeight);
  save(
    new XMLSerializer().serializeToString(copy),
    "circuit.svg",
    "image/svg+xml",
  );
};
$("csv").onclick = () => {
  const a = channel(0),
    b = channel(1);
  const lines = ["seconds,A_V,B_V"];
  for (let i = 0; i <= result.count; i++)
    lines.push([i * result.h, a[i], b[i]].join(","));
  save(lines.join("\n"), "scope.csv", "text/csv");
};
function load(key) {
  clearSelection();
  part = project.parts[2] || project.parts[0];
  $("lesson").textContent = examples[key]?.[0] || "Custom circuit";
  $("tip").textContent =
    examples[key]?.[1] ||
    "Select components to inspect them and use the scope to compare terminals.";
  $("examples").value = key;
  fit();
  refresh();
}
$("open").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  e.target.value = "";
  try {
    if (f.size > 1e6) throw Error();
    const parsed = validate(JSON.parse(await f.text()));
    history();
    project = parsed;
    load("");
  } catch {
    hint("Choose a valid circuit JSON file.");
  }
};
$("undo").onclick = () => restore(undo, redo);
$("redo").onclick = () => restore(redo, undo);
for (const [k, [name]] of Object.entries(examples))
  $("examples").add(new Option(name, k));
$("examples").add(new Option("Custom circuit", ""));
$("examples").lastChild.disabled = true;
$("examples").onchange = (e) => {
  history();
  project = example(e.target.value);
  $("digital").checked = ["adder", "logic"].includes(e.target.value);
  load(e.target.value);
};
document.addEventListener("keydown", (e) => {
  if (drag || e.target.matches("input,select,textarea")) return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (k === "z") $(e.shiftKey ? "redo" : "undo").click();
    else if (k === "s") $("save").click();
    else return;
  } else if (k === "delete" || k === "backspace") $("remove").click();
  else if (k === "r") $("rotate").click();
  else if (k === "f") fit();
  else if (k === "escape") tool("wire");
  else return;
  e.preventDefault();
});
load("low");
