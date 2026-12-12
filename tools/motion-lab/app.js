import {
  analyze,
  fit,
  clamp,
  distance,
  demoPoint,
  tracker,
} from "./analysis.js";
import { demo, annotate, plot, surface } from "./render.js";

const $ = (id) => document.getElementById(id);
const clip = $("clip"),
  view = $("view"),
  ctx = view.getContext("2d");
const image = document.createElement("canvas"),
  src = image.getContext("2d");
const message = (text) => ($("status").textContent = text);
const time = (t) => t.toFixed(3) + " s";
let session,
  state,
  n,
  mode = "point",
  first = null;
let playing = false,
  epoch,
  base,
  rows,
  selected,
  byFrame,
  lastDraw = -1,
  busy = false,
  cancel = false;
let past = [],
  future = [];
const limit = () =>
  session.demo ? 120 : Math.max(0, Math.ceil(session.duration * state.fps) - 1);
const units = () => {
  const l = state.ruler ? "m" : "px";
  return {
    x: l,
    y: l,
    vx: l + "/s",
    vy: l + "/s",
    speed: l + "/s",
    ax: l + "/s²",
    ay: l + "/s²",
    theta: "°",
    omega: "°/s",
  };
};

const readings = {
  x: "Position X",
  y: "Height Y",
  speed: "Speed",
  ay: "Vertical accel.",
  theta: "Orientation",
  omega: "Angular velocity",
};
for (const [id, title] of Object.entries(readings)) {
  const cell = document.createElement("div");
  cell.innerHTML = "<dt>" + title + '</dt><dd id="r-' + id + '"></dd>';
  $("readings").append(cell);
}
function updateTools() {
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  $("remove").disabled = !state.points[n];
  $("auto").disabled = !!session.demo || !state.points[n] || n >= state.end;
  $("csv").disabled = !selected.length;
  $("help").textContent =
    mode === "scale"
      ? first
        ? "Click the other end of the known distance."
        : "Enter a known distance, then mark both ends in the frame."
      : mode === "angle"
        ? "Mark the centre, then a second point on the same object."
        : "Click a feature to mark it. Track forward follows that patch in a local video.";
  if (first && mode === "angle")
    $("help").textContent = "Now click the second point to define orientation.";
}
function recalc() {
  rows = analyze(state, image.height);
  byFrame = new Map(rows.map((r) => [r.n, r]));
  selected = rows.filter((r) => r.n >= state.start && r.n <= state.end);
  const gravity = fit(selected);
  $("gravity").textContent =
    gravity == null
      ? "Mark at least 3 points to fit a parabola."
      : "Fitted g ≈ " +
        gravity.toFixed(2) +
        " " +
        units().ay +
        " · assumes free flight";
  $("count").textContent =
    selected.length +
    (selected.length === 1 ? " mark" : " marks") +
    " in range";
  $("bounds").textContent =
    (state.start / state.fps).toFixed(2) +
    "–" +
    (state.end / state.fps).toFixed(2) +
    " s";
  $("ratio").textContent = state.ruler
    ? (distance(...state.ruler) / state.metres).toFixed(2) + " px/m"
    : "Uncalibrated";
  $("distance").value = state.metres;
  $("fps").value = state.fps;
  $("fps").disabled = session.demo;
  $("seek").max = limit();
  updateTools();
}

function timeline() {
  const { c, w, h } = surface($("ticks"));
  const X = (i) => 3 + ((w - 6) * i) / Math.max(1, limit());
  c.fillStyle = "#344760";
  c.fillRect(3, h / 2 - 3, w - 6, 6);
  c.fillStyle = "#486fb4";
  c.fillRect(X(state.start), h / 2 - 3, X(state.end) - X(state.start), 6);
  c.fillStyle = "#78dbbf";
  for (const r of rows) c.fillRect(X(r.n), h / 2 - 3, 1.5, 6);
}
function paint() {
  if (session.demo) demo(src, n / state.fps);
  else if (clip.readyState >= 2)
    src.drawImage(clip, 0, 0, image.width, image.height);
  ctx.drawImage(image, 0, 0);
  const row = byFrame.get(n);
  annotate(
    ctx,
    state,
    n,
    $("trail").checked,
    first,
    time(n / state.fps) +
      (row?.speed != null
        ? "  " + row.speed.toFixed(2) + " " + units().speed
        : ""),
  );
  $("time").textContent = time(n / state.fps) + " / " + time(session.duration);
  $("seek").value = n;
  const u = units();
  for (const id of Object.keys(readings)) {
    $("r-" + id).textContent =
      row?.[id] != null ? row[id].toFixed(2) + " " + u[id] : "—";
  }
  const key = $("metric").value;
  plot($("graph"), state, selected, n, key, u[key]);
  updateTools();
  lastDraw = n;
}

function pause() {
  playing = false;
  clip.pause();
  $("play").textContent = "▶︎";
  $("play").setAttribute("aria-label", "Play");
}
// Browsers quantize media times. A tiny offset avoids seeking just before
// a frame boundary when the nominal timestamp is a recurring decimal.
function timestamp(i) {
  return Math.min(session.duration - 0.000001, i / state.fps + 0.0005);
}
function seek(index) {
  pause();
  first = null;
  n = clamp(Math.round(index), 0, limit());
  if (!session.demo) clip.currentTime = timestamp(n);
  paint();
}
clip.onseeked = () => {
  if (!busy && !playing) paint();
};

function animate(now) {
  if (playing) {
    const t = session.demo
      ? base + ((now - epoch) * Number($("speed").value)) / 1000
      : clip.currentTime;
    if (t >= session.duration || (!session.demo && clip.ended)) {
      if ($("loop").checked) play(true);
      else seek(limit());
    } else {
      n = Math.floor(t * state.fps);
      if (lastDraw !== n) paint();
    }
  }
  requestAnimationFrame(animate);
}
function play(restart = false) {
  first = null;
  if (restart || n === limit()) n = 0;
  base = n / state.fps;
  epoch = performance.now();
  playing = true;
  $("play").textContent = "Ⅱ";
  $("play").setAttribute("aria-label", "Pause");
  if (!session.demo) {
    clip.playbackRate = Number($("speed").value);
    clip.currentTime = base;
    clip.play().catch((error) => {
      if (playing) {
        pause();
        message(error.message);
      }
    });
  }
}
function setMode(id) {
  pause();
  first = null;
  mode = id;
  for (const k of ["point", "angle", "scale"])
    $(k).setAttribute("aria-pressed", String(k === id));
  paint();
}
function initialize(metadata, model, index) {
  session = metadata;
  state = model;
  n = index;
  first = null;
  past = [];
  future = [];
  view.width = image.width = session.width;
  view.height = image.height = session.height;
  $("tag").textContent = session.demo ? "Demo" : "Local";
  $("source").textContent = session.name;
  $("resolution").textContent = image.width + " × " + image.height;
  recalc();
  seek(n);
  setMode("point");
  timeline();
}
function example() {
  if (clip.src) {
    URL.revokeObjectURL(clip.src);
    clip.removeAttribute("src");
    clip.load();
  }
  const points = {};
  for (let i = 0; i <= 120; i++) points[i] = demoPoint(i / 60);
  initialize(
    {
      demo: true,
      width: 1280,
      height: 720,
      duration: 2,
      name: "Ball in free flight",
    },
    {
      fps: 60,
      metres: 1,
      ruler: [
        { x: 1080, y: 74 },
        { x: 1180, y: 74 },
      ],
      points,
      start: 0,
      end: 120,
    },
    58,
  );
  message("Simulated flight · 60 samples/s");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) play();
}
function snapshot() {
  return { state: structuredClone(state), n };
}
function saveHistory() {
  past.push(snapshot());
  // Limit memory for densely sampled clips.
  while (
    past.length >
    Math.min(40, Math.max(1, Math.floor(80000 / Math.max(1, rows.length))))
  )
    past.shift();
  future = [];
}
function restore(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  const undo = from.pop();
  state = undo.state;
  recalc();
  seek(undo.n);
  timeline();
  message("Measurements restored.");
}
function edit(change) {
  pause();
  saveHistory();
  first = null;
  change();
  recalc();
  paint();
  timeline();
}
function clickCanvas(event) {
  if (busy) return;
  pause();
  const box = view.getBoundingClientRect();
  const p = {
    x: ((event.clientX - box.left) * view.width) / box.width,
    y: ((event.clientY - box.top) * view.height) / box.height,
  };
  if (mode !== "point" && !first) {
    first = p;
    paint();
    return;
  }
  const origin = first;
  if (origin && distance(origin, p) < 2) {
    message("Choose two distinct points.");
    return;
  }
  if (mode === "scale") {
    edit(() => {
      state.ruler = [origin, p];
    });
    message("Calibrated. Distances now use metres.");
    setMode("point");
    return;
  }
  edit(() => {
    state.points[n] = origin ? { ...origin, b: p } : p;
  });
  message("Marked sample " + n + ".");
  if ($("advance").checked && n < limit()) seek(n + 1);
}
function navigate(dir) {
  seek(n + dir);
}
$("point").onclick = () => setMode("point");
$("angle").onclick = () => setMode("angle");
$("scale").onclick = () => setMode("scale");
view.onclick = clickCanvas;
$("undo").onclick = () => restore(past, future);
$("redo").onclick = () => restore(future, past);
$("remove").onclick = () =>
  edit(() => {
    delete state.points[n];
  });
$("clear").onclick = () => {
  edit(() => {
    state.points = {};
  });
  message("All marks cleared. Undo to restore.");
};
$("distance").onchange = () => {
  const value = $("distance").valueAsNumber;
  if ($("distance").validity.valid && value > 0)
    edit(() => {
      state.metres = value;
    });
  else $("distance").value = state.metres;
};
$("fps").onchange = () => {
  const fps = $("fps").valueAsNumber;
  if (
    !Number.isFinite(fps) ||
    fps < 1 ||
    fps > 120 ||
    session.duration * fps > 200000
  ) {
    $("fps").value = state.fps;
    message("Choose 1–120 samples/s, up to 200,000 samples.");
    return;
  }
  edit(() => {
    const ratio = fps / state.fps;
    state.fps = fps;
    const map = (i) => clamp(Math.round(i * ratio), 0, limit());
    state.points = Object.fromEntries(
      Object.entries(state.points).map(([i, p]) => [map(+i), p]),
    );
    n = map(n);
    state.start = 0;
    state.end = limit();
  });
  seek(n);
  message("Resampled marks at the nearest time. Range reset.");
};
$("start").onclick = () =>
  edit(() => {
    state.start = n;
    state.end = Math.max(n, state.end);
  });
$("end").onclick = () =>
  edit(() => {
    state.end = n;
    state.start = Math.min(n, state.start);
  });
$("full").onclick = () =>
  edit(() => {
    state.start = 0;
    state.end = limit();
  });
$("trail").onchange = paint;
$("metric").onchange = paint;
$("seek").oninput = () => seek(+$("seek").value);
$("back").onclick = () => navigate(-1);
$("next").onclick = () => navigate(1);
$("play").onclick = () => (playing ? pause() : play());
$("speed").onchange = () => {
  if (playing) play();
};
$("graph").onclick = (e) => {
  const ratio = (e.offsetX - 64) / ($("graph").clientWidth - 84);
  seek(state.start + clamp(ratio, 0, 1) * (state.end - state.start));
};
window.addEventListener("resize", () => {
  timeline();
  paint();
});
document.addEventListener("keydown", (e) => {
  if (busy || e.target.matches("input,select,summary") || e.altKey) return;
  if (e.ctrlKey || e.metaKey) {
    if (e.key.toLowerCase() === "z") {
      e.preventDefault();
      $(e.shiftKey ? "redo" : "undo").click();
    }
    return;
  }
  if (e.key === " " && e.target.matches("button") && e.target !== $("play"))
    return;
  const action = {
    " ": "play",
    ArrowLeft: "back",
    ArrowRight: "next",
    Delete: "remove",
    p: "point",
    r: "angle",
    c: "scale",
    i: "start",
    o: "end",
    Escape: "point",
  }[e.key];
  if (action) {
    e.preventDefault();
    $(action).click();
  }
});
document.addEventListener("click", (e) => {
  for (const menu of document.querySelectorAll("details"))
    if (menu.querySelector("summary") !== e.target) menu.open = false;
});

function lock(value, stoppable = true) {
  busy = value;
  cancel = false;
  for (const node of document.querySelectorAll(
    "header,.player,#range,.trace,#toolbox>:not(#statusrow)",
  ))
    node.inert = value;
  $("stop").hidden = !value || !stoppable;
  if (value) {
    pause();
    first = null;
  }
}
$("stop").onclick = () => {
  cancel = true;
  message("Stopping…");
};

function waitFor(event) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(fail, 15000);
    function clear() {
      clearTimeout(timer);
      clip.removeEventListener(event, ready);
      clip.removeEventListener("error", fail);
    }
    function ready() {
      clear();
      resolve();
    }
    function fail() {
      clear();
      reject(Error("Unable to decode video. Try MP4 or WebM."));
    }
    clip.addEventListener(event, ready);
    clip.addEventListener("error", fail);
  });
}

async function openClip(file) {
  lock(true, false);
  message("Opening video…");
  if (clip.src) URL.revokeObjectURL(clip.src);
  try {
    clip.src = URL.createObjectURL(file);
    await waitFor("loadeddata");
    if (
      !Number.isFinite(clip.duration) ||
      clip.duration <= 0 ||
      clip.duration > 200000
    )
      throw Error("Use a shorter clip with a known duration.");
    const k = Math.min(1, 1920 / Math.max(clip.videoWidth, clip.videoHeight));
    const width = Math.round(clip.videoWidth * k),
      height = Math.round(clip.videoHeight * k);
    if (width < 32 || height < 32) throw Error("The video frame is too small.");
    const fps = Math.min(30, Math.floor(200000 / clip.duration));
    initialize(
      {
        name: file.name,
        bytes: file.size,
        demo: false,
        width,
        height,
        duration: clip.duration,
      },
      {
        points: {},
        fps,
        metres: 1,
        ruler: null,
        start: 0,
        end: Math.ceil(clip.duration * fps) - 1,
      },
      0,
    );
    $("advance").checked = false;
    message(
      "Set the sample rate, then mark a feature or calibrate with Ruler.",
    );
  } catch (error) {
    example();
    message(error.message);
  } finally {
    lock(false);
  }
}
function fileHandler(id, run) {
  $(id).onchange = async () => {
    const file = $(id).files[0];
    $(id).value = "";
    if (file && !busy) await run(file);
  };
}
$("open").onclick = () => $("file").click();
$("demo").onclick = example;
$("load").onclick = () => $("project").click();
fileHandler("file", openClip);
window.addEventListener("dragover", (event) => event.preventDefault());
window.addEventListener("drop", (event) => {
  event.preventDefault();
  const file = event.dataTransfer.files[0];
  if (!busy && file)
    (file.name.endsWith(".json") ? openProject : openClip)(file);
});

async function frame(i) {
  n = i;
  if (!session.demo) {
    if (clip.currentTime !== timestamp(i)) clip.currentTime = timestamp(i);
    if (clip.seeking) await waitFor("seeked");
  }
  paint();
}

$("auto").onclick = async () => {
  lock(true);
  try {
    await frame(n);
    const follow = tracker(image, state.points[n]);
    saveHistory();
    for (let i = n + 1; i <= state.end; i++) {
      if (cancel) break;
      message("Tracking sample " + i + " of " + state.end + "…");
      await frame(i);
      if (cancel) break;
      const point = follow();
      if (!point) {
        message("Lost the feature. Mark it again to continue.");
        return;
      }
      state.points[n] = point;
      if (i % 5 === 0) {
        recalc();
        paint();
        timeline();
      }
    }
    message(
      cancel
        ? "Tracking stopped. Review your marks."
        : "Tracking finished. Review your marks.",
    );
  } catch (error) {
    message(error.message);
  } finally {
    lock(false);
    recalc();
    paint();
    timeline();
  }
};

function download(data, suffix, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = "motion-lab." + suffix;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
$("csv").onclick = () => {
  const u = units(),
    keys = Object.keys(u);
  const header = [
    "sample",
    "time (s)",
    ...keys.map((k) => k + " (" + u[k] + ")"),
  ].join(",");
  const data = selected.map((r) =>
    [r.n, r.time, ...keys.map((k) => r[k])].join(","),
  );
  download([header, ...data].join("\r\n"), "csv", "text/csv");
};
$("snapshot").onclick = () => {
  pause();
  paint();
  view.toBlob((blob) => {
    if (blob) download(blob, "png", "image/png");
    else message("Unable to export frame.");
  });
};
$("save").onclick = () => {
  download(
    JSON.stringify({ version: 1, session, n, state }),
    "json",
    "application/json",
  );
  message("Project saved. Keep the original clip to reopen it.");
};

async function openProject(file) {
  lock(true, false);
  try {
    if (file.size > 60000000) throw Error("Project exceeds 60 MB.");
    const {
      session: s,
      state: model,
      n: index,
      version,
    } = JSON.parse(await file.text());
    const invalid = () => {
      throw Error("Invalid Motion Lab project.");
    };
    if (!s || version !== 1 || typeof s.demo !== "boolean" || !model) invalid();
    if (s.demo) {
      if (
        s.width !== 1280 ||
        s.height !== 720 ||
        s.duration !== 2 ||
        model.fps !== 60
      )
        invalid();
    } else if (
      ["name", "bytes", "width", "height", "duration", "demo"].some(
        (k) => s[k] !== session[k],
      )
    ) {
      throw Error("Open the original video first, then load this project.");
    }
    const { metres, ruler, start, end, points, fps } = model;
    const valid = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
    if (
      !valid(fps, 1, 120) ||
      fps * s.duration > 200000 ||
      !valid(metres, 0.000001, 100000)
    )
      invalid();
    const max = s.demo ? 120 : Math.ceil(s.duration * fps) - 1;
    if (
      ![start, end, index].every(
        (i) => Number.isInteger(i) && valid(i, 0, max),
      ) ||
      end < start
    )
      invalid();
    function check(p) {
      if (!p || !valid(p.x, 0, s.width) || !valid(p.y, 0, s.height)) invalid();
      return { x: p.x, y: p.y };
    }
    let ref = null;
    if (ruler) {
      if (
        !Array.isArray(ruler) ||
        ruler.length !== 2 ||
        distance(...ruler.map(check)) < 2
      )
        invalid();
      ref = ruler.map(check);
    }
    if (!points || typeof points !== "object" || Array.isArray(points))
      invalid();
    const marks = {};
    for (const [key, p] of Object.entries(points)) {
      if (
        !Number.isInteger(+key) ||
        String(+key) !== key ||
        !valid(+key, 0, max)
      )
        invalid();
      marks[key] = check(p);
      if (p.b) marks[key].b = check(p.b);
    }
    if (s.demo) example();
    initialize(
      session,
      { metres, ruler: ref, start, end, points: marks, fps },
      index,
    );
    message("Project loaded.");
  } catch (error) {
    message(
      error instanceof SyntaxError ? "Invalid project JSON." : error.message,
    );
  } finally {
    lock(false);
  }
}
fileHandler("project", openProject);

// Capture the rendered analysis surface at the chosen playback speed.
// The source stays local. The video is silent and uses wall-clock timing.
$("record").onclick = async () => {
  const mime = ["video/webm;codecs=vp8", "video/webm", "video/mp4"].find((t) =>
    window.MediaRecorder?.isTypeSupported(t),
  );
  if (!mime || !view.captureStream) {
    message("Canvas recording unavailable in this browser.");
    return;
  }
  if (state.start === state.end) {
    message("Select more than one sample.");
    return;
  }
  const before = n;
  lock(true);
  let recorder, stream;
  try {
    await frame(state.start);
    stream = view.captureStream(30);
    recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks = [];
    let failed = false;
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onerror = () => {
      failed = true;
      cancel = true;
    };
    const finished = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    const speed = Number($("speed").value);
    if (!session.demo) {
      clip.playbackRate = speed;
      await clip.play();
    }
    const start = performance.now();
    recorder.start();
    while (!cancel) {
      const elapsed = session.demo
        ? ((performance.now() - start) * speed) / 1000
        : clip.currentTime - state.start / state.fps;
      n = clamp(
        state.start + Math.floor(elapsed * state.fps),
        state.start,
        state.end,
      );
      paint();
      message(
        "Recording… " +
          Math.round((100 * (n - state.start)) / (state.end - state.start)) +
          "% · Keep this tab visible.",
      );
      if (n >= state.end || (!session.demo && clip.ended)) break;
      await new Promise(requestAnimationFrame);
    }
    if (recorder.state !== "inactive") recorder.stop();
    await finished;
    if (failed || !chunks.length)
      throw Error("Recording failed. Try a shorter clip.");
    if (!cancel)
      download(
        new Blob(chunks, { type: mime }),
        mime.includes("webm") ? "webm" : "mp4",
        mime,
      );
    message(
      cancel ? "Recording cancelled." : "Silent annotated video exported.",
    );
  } catch (error) {
    message(error.message);
  } finally {
    if (recorder?.state === "recording") recorder.stop();
    stream?.getTracks().forEach((track) => track.stop());
    lock(false);
    seek(before);
  }
};
example();
requestAnimationFrame(animate);
