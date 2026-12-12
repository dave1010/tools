import { World, W, H, names, colors, AIR, SPRING } from "./engine.js";
import { scenes, scene } from "./scenes.js";
import { sky, paint } from "./paint.js";
const $ = (id) => document.getElementById(id);
const canvas = $("canvas"),
  ctx = canvas.getContext("2d");
const guide = [
  "Carve a channel through any material.",
  "Sinks in water. Touch lava or a heater to make glass.",
  "Flows downhill. Boil it into steam or freeze it into ice.",
  "A solid wall. Block streams and build bridges.",
  "Build a tree trunk. It catches fire on contact with flames.",
  "Drop seeds in water and a branching garden sprouts against gravity.",
  "Living shoots grow and branch. Keep them away from heat.",
  "Decorative petals. Grow flowers from seeds to earn points.",
  "Floats on water and carries fire across the surface.",
  "Rises and spreads through wood, oil and leaves. Water quenches it.",
  "Rises and turns back into rain as it cools.",
  "Turns sand to glass. Water hardens lava into rock and releases steam.",
  "Transparent solid. Build a vessel or a maze.",
  "Falls in air and melts near heat.",
  "Produces a stream of fresh water. Erase a spring to stop the flow.",
  "Removes falling material on contact.",
  "Boils water, lights wood, melts ice and fuses sand.",
  "Freezes adjacent water and condenses steam.",
  "Pulls nearby grains and liquids towards it. Gas moves away.",
  "Pushes nearby grains and liquids away. Gas moves towards it.",
];
let world,
  id,
  brush,
  paused = false,
  cursor,
  stroke,
  history = [],
  future = [],
  accumulator = 0,
  last = 0;
const gravityButtons = [...document.querySelectorAll(".gravity button")];
function status(msg) {
  $("status").textContent = msg;
}
function select(i) {
  brush = i;
  $("info").textContent = guide[i];
  Array.from($("palette").children).forEach((button, index) =>
    button.setAttribute("aria-pressed", i === index),
  );
  if (i >= SPRING && +$("radius").value > 1) $("radius").value = 1;
  $("size").textContent = 2 * +$("radius").value + 1 + " px";
}
function buttons() {
  $("scene").value = id;
  $("undo").disabled = !history.length;
  $("redo").disabled = !future.length;
  $("pause").textContent = paused ? "Play" : "Pause";
  gravityButtons.forEach((button, i) =>
    button.setAttribute("aria-pressed", i === world.gravity),
  );
}
function snapshot() {
  return { id, world: world.snapshot() };
}
function remember() {
  history.push(snapshot());
  if (history.length > 35) history.shift();
  future = [];
  buttons();
}
function restore(data) {
  if (!Number.isInteger(data.id) || !scenes[data.id])
    throw Error("Unknown scene");
  const next = new World();
  next.restore(data.world);
  id = data.id;
  world = next;
  sky(id);
  paused = true;
  stroke = null;
  buttons();
  status("Snapshot restored. Press Play to continue.");
}
function rewind(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  restore(from.pop());
}
function load(index) {
  if (world) remember();
  world = scene(index);
  id = index;
  sky(index);
  select(scenes[index].brush);
  paused = false;
  stroke = null;
  buttons();
  status("Drag to paint. Shift-drag or right-click to erase. Space pauses.");
}
function progress() {
  const { goal, tip, key, target } = scenes[id];
  const count = world.score[key] || 0;
  const won = count >= target;
  $("goal").textContent = won ? "✓ " + goal : goal || "Free play";
  $("tip").textContent = won
    ? "Goal reached. Keep experimenting or try the next scene."
    : tip;
  $("counter").hidden = !target;
  $("count").textContent = target ? count + " / " + target : "";
  $("progress").max = target || 1;
  $("progress").value = count;
  $("next").textContent = won ? "Next scene →" : "Skip →";
}
scenes.forEach((s, i) => $("scene").add(new Option(s.name, i)));
names.forEach((name, i) => {
  const button = document.createElement("button"),
    swatch = document.createElement("i");
  swatch.style.background = colors[i];
  button.style.setProperty("--color", i === AIR ? "#cddcff" : colors[i]);
  button.append(swatch, name);
  button.title = guide[i];
  button.onclick = () => select(i);
  $("palette").append(button);
});
$("radius").oninput = () =>
  ($("size").textContent = 2 * +$("radius").value + 1 + " px");
$("scene").onchange = () => load(+$("scene").value);
$("reset").onclick = () => load(id);
$("clear").onclick = () => load(scenes.length - 1);
$("next").onclick = () => load((id + 1) % scenes.length);
$("pause").onclick = () => {
  paused = !paused;
  buttons();
};
$("step").onclick = () => {
  paused = true;
  world.step();
  buttons();
};
$("undo").onclick = () => rewind(history, future);
$("redo").onclick = () => rewind(future, history);
gravityButtons.forEach(
  (button, i) =>
    (button.onclick = () => {
      remember();
      world.gravity = i;
      buttons();
    }),
);
function loc(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: Math.floor(((e.clientX - r.left) * W) / r.width),
    y: Math.floor(((e.clientY - r.top) * H) / r.height),
  };
}
function stamp() {
  if (!stroke) return;
  const { x, y } = stroke;
  const n = Math.max(1, Math.abs(cursor.x - x), Math.abs(cursor.y - y));
  for (let i = 1; i <= n; i++)
    world.brush(
      x + ((cursor.x - x) * i) / n,
      y + ((cursor.y - y) * i) / n,
      +$("radius").value,
      stroke.tool,
      $("overwrite").checked,
    );
  Object.assign(stroke, cursor);
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  if (stroke) return;
  canvas.setPointerCapture(e.pointerId);
  remember();
  cursor = loc(e);
  stroke = {
    ...cursor,
    id: e.pointerId,
    tool: e.button === 2 || e.shiftKey ? AIR : brush,
  };
  stamp();
};
canvas.onpointermove = (e) => {
  if (stroke && stroke.id !== e.pointerId) return;
  cursor = loc(e);
  stamp();
};
canvas.onpointerup =
  canvas.onpointercancel =
  canvas.onlostpointercapture =
    (e) => {
      if (stroke?.id === e.pointerId) stroke = null;
    };
canvas.onpointerleave = () => {
  if (!stroke) cursor = null;
};
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input,select")) return;
  if (e.code === "Space") {
    e.preventDefault();
    $("pause").click();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    $(e.shiftKey ? "redo" : "undo").click();
  }
  if (e.key === "[" || e.key === "]") {
    $("radius").value = +$("radius").value + (e.key === "[" ? -1 : 1);
    $("radius").oninput();
  }
  if (e.key === "g") gravityButtons[(world.gravity + 1) % 4].click();
});
function save(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 15000);
}
$("save").onclick = () => {
  const data = snapshot();
  data.world.cells = Array.from(data.world.cells);
  data.world.age = Array.from(data.world.age);
  save(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
    "physics.json",
  );
};
$("png").onclick = () => {
  paint(ctx, world);
  canvas.toBlob((blob) => save(blob, "physics.png"));
};
$("open").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    if (file.size > 2000000) throw Error();
    const old = snapshot();
    restore(JSON.parse(await file.text()));
    history.push(old);
    if (history.length > 35) history.shift();
    future = [];
    buttons();
  } catch {
    status("Invalid snapshot. Choose a project saved by this tool.");
  }
};
function frame(now) {
  const elapsed = Math.min(100, now - last);
  if (elapsed >= 1000 / 32) {
    last = now;
    if (!paused) {
      accumulator += elapsed * 0.035 * +$("speed").value;
      while (accumulator >= 1) {
        stamp();
        world.step();
        accumulator--;
      }
    }
    paint(ctx, world);
    if (cursor) {
      ctx.beginPath();
      ctx.strokeStyle = "#ffffffd0";
      ctx.lineWidth = 2;
      ctx.arc(
        cursor.x * 4 + 2,
        cursor.y * 4 + 2,
        4 * +$("radius").value + 2,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    progress();
  }
  requestAnimationFrame(frame);
}
load(0);
requestAnimationFrame(frame);
