import {
  FFT,
  clamp,
  channelData,
  tempo,
  decibels,
  note,
  profile,
  peaks,
  stats,
  processRegion,
  midi,
  wav,
  demo,
} from "./dsp.js";
const $ = (id) => document.getElementById(id);
const status = (s) => ($("status").textContent = s);
const scope = $("scope"),
  left = 48,
  right = 10;
const files = [];
let context,
  active,
  input,
  rate,
  selection,
  lo,
  hi,
  noise,
  power,
  past = [],
  future = [];
let player,
  epoch,
  raf,
  playing,
  drag,
  locked = false;
const duration = () => input.length / rate;
const region = () =>
  input.subarray(
    Math.floor(selection.start * rate),
    Math.ceil(selection.end * rate),
  );
const time = (x) => x.toFixed(3) + " s";
const level = (x) => (x ? decibels(x).toFixed(1) + " dBFS" : "−∞ dBFS");
const topHz = () => Math.min(rate / 2, +$("ceiling").value || Infinity);
const hzAt = (y) =>
  $("axis").value === "log"
    ? 30 * (Math.pow(1 + topHz() / 30, y) - 1)
    : y * topHz();
const frac = (hz) =>
  $("axis").value === "log"
    ? Math.log1p(hz / 30) / Math.log1p(topHz() / 30)
    : hz / topHz();
const toX = (t) =>
  left + ((scope.clientWidth - left - right) * (t - lo)) / (hi - lo);
const fromX = (x) =>
  lo + clamp((x - left) / (scope.clientWidth - left - right), 0, 1) * (hi - lo);
const colors = [
  [8, 11, 33],
  [48, 32, 112],
  [149, 65, 170],
  [237, 78, 129],
  [255, 165, 69],
  [255, 254, 179],
];
const palette = Array.from({ length: 256 }, (_, i) => {
  const n = (i / 255) * 5,
    k = Math.min(4, Math.floor(n));
  return colors[k].map((v, j) =>
    Math.round(v + (colors[k + 1][j] - v) * (n - k)),
  );
});

function surface(id) {
  const canvas = $(id),
    w = (canvas.width = canvas.clientWidth),
    h = (canvas.height = canvas.clientHeight);
  const c = canvas.getContext("2d");
  c.fillStyle = "#0a1020";
  c.fillRect(0, 0, w, h);
  c.font = "11px monospace";
  return { c, w, h };
}
function draw(fast = false) {
  navigatorView();
  const { c, w, h } = surface("wave");
  const extent = w - left - right;
  if (extent <= 0) return;
  c.fillStyle = "#20334b";
  c.fillRect(left, h / 2, extent, 1);
  c.fillStyle = "#87e7de";
  for (let x = 0; x < extent; x++) {
    const a = Math.floor(fromX(left + x) * rate),
      b = Math.min(input.length, Math.ceil(fromX(left + x + 1) * rate));
    let max = -1,
      min = 1;
    for (
      let i = a;
      i < b;
      i += fast ? Math.max(1, Math.floor((b - a) / 80)) : 1
    ) {
      max = Math.max(max, input[i]);
      min = Math.min(min, input[i]);
    }
    c.fillRect(
      x + left,
      h / 2 - max * h * 0.48,
      1,
      Math.max(1, (max - min) * h * 0.48),
    );
  }
  c.fillStyle = "#93acc6";
  c.fillText("+1", 12, 16);
  c.fillText("0", 12, h / 2 + 4);
  c.fillText("−1", 12, h - 8);
  const spec = surface("spec"),
    g = spec.c,
    H = spec.h - 22;
  const image = g.createImageData(extent, H);
  const fft = new FFT(+$("fft").value);
  const bins = new Uint16Array(H + 1);
  for (let i = 0; i <= H; i++)
    bins[i] = Math.round((hzAt(i / H) * fft.n) / rate);
  const magnitudes = new Float32Array(fft.n / 2 + 1);
  // Reuse FFTs across adjacent columns on large screens.
  const stride = Math.max(1, Math.ceil(extent / (fast ? 120 : 1200)));
  for (let x = 0; x < extent; x += stride) {
    fft.read(input, Math.floor(fromX(left + x) * rate) - fft.n / 2);
    for (let i = 0; i <= bins[H]; i++) magnitudes[i] = fft.amplitude(i);
    for (let y = 0; y < H; y++) {
      let value = magnitudes[bins[y]];
      for (let b = bins[y] + 1; b < bins[y + 1]; b++)
        value = Math.max(value, magnitudes[b]);
      const color =
        palette[clamp(Math.round(((90 + decibels(value)) * 255) / 90), 0, 255)];
      for (let dx = 0; dx < stride && x + dx < extent; dx++) {
        const i = ((H - 1 - y) * extent + x + dx) * 4;
        image.data[i] = color[0];
        image.data[i + 1] = color[1];
        image.data[i + 2] = color[2];
        image.data[i + 3] = 255;
      }
    }
  }
  g.putImageData(image, left, 0);
  let previous = -40;
  for (const hz of [
    0, 50, 100, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000,
    8000, 12000, 16000, 20000,
  ]) {
    const y = frac(hz) * H;
    if (y > H || y - previous < 24) continue;
    previous = y;
    g.fillStyle = "#f5f8ff27";
    g.fillRect(left, H - y, extent, 1);
    g.fillStyle = "#b1c5dd";
    g.fillText(
      hz >= 1000 ? hz / 1000 + "k" : hz || "Hz",
      8,
      Math.max(10, H - y + 4),
    );
  }
  const count = Math.max(2, Math.floor(extent / 95));
  for (let i = 0; i <= count; i++) {
    const x = left + (i * extent) / count;
    for (const surface of [g, c]) {
      surface.fillStyle = "#9bb7f02c";
      surface.fillRect(x, 0, 1, surface === g ? H : h);
    }
    g.fillStyle = "#acd0e7";
    g.fillText(time(fromX(x)), clamp(x - 19, 0, w - 65), H + 16, 64);
  }
  shade();
}
function shade() {
  const x = Math.max(left, toX(selection.start)),
    width = Math.min(scope.clientWidth - right, toX(selection.end)) - x;
  for (const id of ["mark", "band"]) {
    $(id).hidden = width <= 0;
    $(id).style.left = x + "px";
    $(id).style.width = width + "px";
  }
  const H = $("spec").clientHeight - 22;
  const upper =
    selection.mode === "raw" ? 1 : clamp(frac(selection.high), 0, 1);
  const lower = selection.mode === "raw" ? 0 : clamp(frac(selection.low), 0, 1);
  const band = $("band");
  band.style.top = $("spec").offsetTop + H * (1 - upper) + "px";
  band.style.height = Math.max(1, H * (upper - lower)) + "px";
  band.style.setProperty("--above", -H * (1 - upper) + "px");
  band.style.setProperty("--below", -H * lower + "px");
  band.style.borderColor = selection.mode === "reject" ? "#ff817a" : "#fffc";
  band.style.background =
    selection.mode === "reject" ? "#f8455e44" : "transparent";
}
function refresh() {
  const s = selection;
  for (const id of ["start", "end", "low", "high", "gain"])
    $(id).value = +s[id].toFixed(5);
  $("gainlabel").textContent = s.gain + " dB";
  $("length").textContent =
    time(s.end - s.start) +
    " selected · " +
    Math.round(s.high - s.low) +
    " Hz band";
  for (const mode of ["raw", "pass", "reject"])
    $(mode).setAttribute("aria-pressed", String(mode === s.mode));
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  $("denoise").disabled = !noise;
  $("denoise").checked = !!noise && s.denoise;
  if (!player) $("timer").textContent = time(s.start);
  shade();
}

function measure() {
  refresh();
  const part = region();
  const { peak, rms, clipped } = stats(part);
  power = profile(part, new FFT(+$("fft").value));
  const bpm = tempo(part, rate);
  const metrics = $("metrics");
  metrics.replaceChildren();
  for (const [caption, value] of Object.entries({
    Peak: level(peak),
    RMS: level(rms),
    "Near full scale": clipped + " samples",
    "Pulse estimate": bpm ? bpm + " BPM" : "—",
  })) {
    const div = document.createElement("div"),
      label = document.createElement("small"),
      out = document.createElement("output");
    label.textContent = caption;
    out.textContent = value;
    div.append(label, out);
    metrics.append(div);
  }
  $("peaks").replaceChildren();
  for (const p of peaks(power, rate).slice(0, 4)) {
    const btn = document.createElement("button"),
      key = document.createElement("b");
    key.textContent = note(p.hz);
    btn.append(p.hz.toFixed(1) + " Hz", key, p.level.toFixed(1) + " dB");
    btn.onclick = () => {
      const radius = Math.max(55, p.hz * 0.08);
      edit({
        low: Math.max(0, p.hz - radius),
        high: Math.min(p.hz + radius, rate / 2),
        mode: "pass",
      });
    };
    $("peaks").append(btn);
  }
  if (!$("peaks").children.length)
    $("peaks").textContent = "No distinct tones.";
}
function remember(before = selection) {
  past.push({ ...before });
  if (past.length > 80) past.shift();
  future = [];
}
function edit(patch) {
  stop();
  remember();
  status(
    "Effects apply to Play region, WAV and MIDI. Plots show the original.",
  );
  Object.assign(selection, patch);
  if (selection.high > topHz() && selection.mode !== "raw") {
    $("ceiling").value = "0";
    draw();
  }
  measure();
}
function restore(from, to) {
  if (!from.length) return;
  stop();
  to.push(selection);
  selection = from.pop();
  if (selection.start < lo || selection.end > hi) {
    lo = 0;
    hi = duration();
  }
  draw();
  measure();
}
$("undo").onclick = () => restore(past, future);
$("redo").onclick = () => restore(future, past);
function coordinates(e) {
  const box = scope.getBoundingClientRect();
  const x = e.clientX - box.left,
    y = e.clientY - box.top - $("spec").offsetTop;
  const t = fromX(x),
    hz = hzAt(clamp(1 - y / ($("spec").clientHeight - 22), 0, 1));
  return { x, y, t, hz };
}
const pointers = new Map();
let pan = false,
  gesture,
  frame,
  settle;
const overview = $("overview");

function navigatorView() {
  const mini = $("mini");
  if (mini.width !== mini.clientWidth || mini.height !== mini.clientHeight) {
    const { c, w, h } = surface("mini");
    c.fillStyle = "#6ca7bf";
    for (let x = 0; x < w; x++) {
      let peak = 0;
      const end = ((x + 1) * input.length) / w;
      for (let i = Math.floor((x * input.length) / w); i < end; i++)
        peak = Math.max(peak, Math.abs(input[i]));
      c.fillRect(x, ((1 - peak) * h) / 2, 1, Math.max(1, peak * h));
    }
  }
  $("viewport").style.left = (100 * lo) / duration() + "%";
  $("viewport").style.width = (100 * (hi - lo)) / duration() + "%";
  $("scale").textContent = +(duration() / (hi - lo)).toFixed(1) + "×";
  overview.setAttribute("aria-valuemax", duration() - (hi - lo));
  overview.setAttribute("aria-valuenow", lo);
  overview.setAttribute("aria-valuetext", time(lo) + " to " + time(hi));
}

function view(start, span) {
  span = Math.min(duration(), span);
  lo = clamp(start, 0, duration() - span);
  hi = lo + span;
  navigatorView();
  shade();
  if (!frame)
    frame = requestAnimationFrame(() => {
      frame = null;
      draw(true);
    });
  clearTimeout(settle);
  settle = setTimeout(() => draw(), 140);
}
function zoomBy(
  factor,
  anchor = (lo + hi) / 2,
  fraction = 0.5,
  span = hi - lo,
) {
  const width = clamp(span / factor, Math.min(0.01, span), duration());
  view(anchor - fraction * width, width);
}
$("plus").onclick = () => zoomBy(2);
$("minus").onclick = () => zoomBy(0.5);
scope.onwheel = (e) => {
  if (locked || pointers.size) return;
  e.preventDefault();
  const t = coordinates(e).t;
  if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))
    view(
      lo + ((e.deltaX || e.deltaY) * (hi - lo)) / scope.clientWidth,
      hi - lo,
    );
  else
    zoomBy(
      Math.exp(-clamp(e.deltaY * (e.deltaMode ? 0.04 : 0.003), -1, 1)),
      t,
      (t - lo) / (hi - lo),
    );
};
let grab;
function slide(e) {
  const x = e.clientX - overview.getBoundingClientRect().left;
  view((x / overview.clientWidth) * duration() - grab, hi - lo);
}
overview.onpointerdown = (e) => {
  if (!e.isPrimary) return;
  overview.setPointerCapture(e.pointerId);
  const t =
    ((e.clientX - overview.getBoundingClientRect().left) /
      overview.clientWidth) *
    duration();
  grab = t >= lo && t <= hi ? t - lo : (hi - lo) / 2;
  slide(e);
};
overview.onpointermove = (e) => {
  if (overview.hasPointerCapture(e.pointerId)) slide(e);
};
overview.onkeydown = (e) => {
  if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    view(lo + (hi - lo) * (e.key === "ArrowLeft" ? -0.25 : 0.25), hi - lo);
  }
};
for (const id of ["panMode", "selectMode"])
  $(id).onclick = () => {
    pan = id === "panMode";
    scope.classList.toggle("pan", pan);
    $("panMode").setAttribute("aria-pressed", pan);
    $("selectMode").setAttribute("aria-pressed", !pan);
  };
function fingers() {
  const [a, b = a] = pointers.values();
  return {
    x: (a.x + b.x) / 2,
    distance: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
  };
}
function beginPan() {
  const { x, distance } = fingers();
  gesture = { anchor: fromX(x), distance, span: hi - lo, x, start: lo };
}
scope.onpointerdown = (e) => {
  if (locked || pointers.size >= 2 || e.button > 1) return;
  scope.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, coordinates(e));
  if (pointers.size === 2 || pan || e.button === 1) {
    if (drag) {
      selection = drag.before;
      drag = null;
      refresh();
    }
    beginPan();
  } else {
    stop();
    drag = { ...coordinates(e), before: { ...selection } };
  }
};
scope.onpointermove = (e) => {
  const pos = coordinates(e);
  $("probe").textContent =
    time(pos.t) +
    (pos.y >= 0 ? " · " + Math.round(pos.hz) + " Hz · " + note(pos.hz) : "");
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, pos);
  if (gesture) {
    const { x, distance } = fingers();
    const extent = scope.clientWidth - left - right;
    if (pointers.size === 1)
      view(
        gesture.start + ((gesture.x - x) * gesture.span) / extent,
        gesture.span,
      );
    else
      zoomBy(
        distance / gesture.distance,
        gesture.anchor,
        clamp((x - left) / extent, 0, 1),
        gesture.span,
      );
    return;
  }
  const a = Math.min(pos.t, drag.t),
    b = Math.max(pos.t, drag.t);
  if (b - a > 1 / rate) {
    selection.start = a;
    selection.end = b;
  }
  if (drag.y >= 0 && Math.abs(pos.hz - drag.hz) > 1) {
    selection.low = Math.min(pos.hz, drag.hz);
    selection.high = Math.max(pos.hz, drag.hz);
    selection.mode = "pass";
  }
  refresh();
};
scope.onpointerup =
  scope.onpointercancel =
  scope.onlostpointercapture =
    (e) => {
      if (!pointers.delete(e.pointerId)) return;
      if (gesture) {
        if (pointers.size) beginPan();
        else gesture = null;
        return;
      }
      if (e.type !== "pointerup") selection = drag.before;
      else {
        remember(drag.before);
        const pos = coordinates(e);
        if (Math.abs(pos.x - drag.x) < 3) {
          selection.start = Math.min(hi - 1 / rate, pos.t);
          selection.end = hi;
        }
        status("Selection updated. Listen with Play region.");
      }
      drag = null;
      measure();
    };
$("all").onclick = () =>
  edit({ start: 0, end: duration(), mode: "raw", low: 0, high: rate / 2 });
$("zoom").onclick = () => {
  lo = selection.start;
  hi = selection.end;
  draw();
};
$("fit").onclick = () => {
  lo = 0;
  hi = duration();
  draw();
};
for (const id of ["fft", "ceiling", "axis"])
  $(id).onchange = () => {
    draw();
    measure();
  };
for (const mode of ["pass", "reject", "raw"])
  $(mode).onclick = () => edit({ mode });
for (const id of ["start", "end", "low", "high", "gain"])
  $(id).onchange = () => {
    const value = $(id).valueAsNumber;
    const s = { ...selection, [id]: value };
    if (
      !Number.isFinite(value) ||
      s.start < 0 ||
      s.end > duration() + 0.00001 ||
      s.end - s.start < 1 / rate ||
      s.low < 0 ||
      s.high > rate / 2 ||
      s.high <= s.low
    ) {
      status("Check time and frequency bounds.");
      refresh();
      return;
    }
    if (s.start < lo || s.end > hi + 0.00001) {
      lo = 0;
      hi = duration();
      draw();
    }
    if ((id === "low" || id === "high") && s.mode === "raw") s.mode = "pass";
    s.end = Math.min(duration(), s.end);
    edit(s);
  };
$("gain").oninput = () =>
  ($("gainlabel").textContent = $("gain").value + " dB");
$("learn").onclick = () => {
  noise = profile(region(), new FFT());
  edit({ denoise: true });
  status("Noise learned. Select the region to clean.");
};
$("denoise").onchange = () => edit({ denoise: $("denoise").checked });

function lock(value) {
  locked = value;
  $("layout").inert = value;
  document.querySelector("header").inert = value;
}
function audio() {
  if (!context) context = new AudioContext();
  return context;
}
function activate(index, reset = false) {
  stop();
  const item = files[index];
  const previous = selection;
  active = index;
  rate = item.buffer.sampleRate;
  $("name").textContent = item.name;
  $("details").textContent =
    rate + " Hz · " + item.buffer.numberOfChannels + " ch";
  for (const id of ["a", "b"])
    $(id).setAttribute("aria-pressed", String(id === ["a", "b"][index]));
  $("b").disabled = !files[1];
  $("compare").textContent = files[1] ? "Replace B" : "Add B";
  $("channel").disabled = item.buffer.numberOfChannels < 2;
  if (reset || $("channel").disabled) $("channel").value = "mid";
  input = channelData(item.buffer, $("channel").value);
  $("mini").width = 0;
  item.marks ??= [];
  listMarks();
  noise = null;
  past = [];
  future = [];
  selection = {
    start: 0,
    end: duration(),
    low: 0,
    high: rate / 2,
    mode: "raw",
    gain: 0,
    denoise: false,
  };
  if (!reset && previous && previous.start < duration()) {
    Object.assign(selection, previous, {
      end: Math.min(duration(), previous.end),
      denoise: false,
      high: Math.min(rate / 2, previous.high),
    });
    if (selection.high <= selection.low) {
      selection.low = 0;
      selection.high = rate / 2;
    }
  }
  lo = 0;
  hi = duration();
  draw();
  measure();
}
function example() {
  files[0] = { name: "Signal study · demo", buffer: demo(44100) };
  activate(0, true);
  status("Demo · Try Side to uncover a hidden sweep.");
}
let target = 0;
function choose(index) {
  target = index;
  $("file").click();
}
async function load(file, index) {
  if (!file || locked) return;
  stop();
  lock(true);
  try {
    if (file.size > 200 * 1024 * 1024)
      throw Error("Choose a recording under 200 MB.");
    status("Decoding locally…");
    const buffer = await audio().decodeAudioData(await file.arrayBuffer());
    if (buffer.duration > 600)
      throw Error("Use clips up to ten minutes for analysis.");
    files[index] = { buffer, name: file.name };
    activate(index, index === 0);
    status("Ready. Drag across the waveform or spectrogram.");
  } catch (e) {
    status(
      e.name === "EncodingError"
        ? "Cannot decode audio. Try PCM WAV or MP3."
        : e.message,
    );
  } finally {
    lock(false);
  }
}
$("open").onclick = () => choose(0);
$("compare").onclick = () => choose(1);
$("file").onchange = () => {
  load($("file").files[0], target);
  $("file").value = "";
};
$("demo").onclick = example;
$("a").onclick = () => {
  if (active !== 0) activate(0);
};
$("b").onclick = () => {
  if (active !== 1) activate(1);
};
$("channel").onchange = () => {
  activate(active);
  status("Channel changed. Noise profile cleared.");
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  load(e.dataTransfer.files[0], 0);
};

function stop() {
  if (player) {
    $("timer").textContent = time(selection.start);
    player.onended = null;
    player.stop();
    player.disconnect();
    player = null;
  }
  cancelAnimationFrame(raf);
  $("cursor").style.display = "none";
  $("play").classList.remove("stop");
  $("play").textContent = "Play region";
  $("dry").textContent = "Play original";
}
function moveCursor() {
  if (!player) return;
  const t =
    ((context.currentTime - epoch) * player.playbackRate.value) %
    player.buffer.duration;
  const position = $("reverse").checked
    ? selection.end - t
    : selection.start + t;
  $("timer").textContent = time(position);
  $("cursor").style.display = position < lo || position > hi ? "none" : "block";
  $("cursor").style.left = toX(position) + "px";
  raf = requestAnimationFrame(moveCursor);
}
async function render(dry) {
  return dry
    ? region()
    : processRegion(
        region(),
        rate,
        { ...selection, noise: selection.denoise ? noise : null },
        (fraction) => status("Filtering " + Math.round(fraction * 100) + "%"),
      );
}
async function listen(dry) {
  if (locked) return;
  const toggle = player && dry === playing;
  stop();
  if (toggle) {
    status("Stopped.");
    return;
  }
  lock(true);
  try {
    const ac = audio();
    await ac.resume();
    const samples = await render(dry);
    const buffer = ac.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    player = ac.createBufferSource();
    if ($("reverse").checked) buffer.getChannelData(0).reverse();
    player.playbackRate.value = +$("speed").value;
    player.buffer = buffer;
    player.loop = $("loop").checked;
    player.connect(ac.destination);
    player.onended = () => {
      stop();
      status("Playback complete.");
    };
    epoch = ac.currentTime;
    playing = dry;
    player.start();
    $("play").classList.toggle("stop", !dry);
    $(dry ? "dry" : "play").textContent = "Stop";
    status(
      dry
        ? "Original channel · effects bypassed"
        : "Playing region · " +
            { raw: "full band", pass: "isolated", reject: "band removed" }[
              selection.mode
            ],
    );
    moveCursor();
  } catch (e) {
    stop();
    status(e.message);
  } finally {
    lock(false);
  }
}
$("loop").onchange = () => {
  if (player) player.loop = $("loop").checked;
};
$("play").onclick = () => listen(false);
$("dry").onclick = () => listen(true);
document.onkeydown = (e) => {
  if (locked) return;
  if (e.key === "Escape") stop();
  if (e.target.matches("select,input,button")) return;
  if (e.key === " ") {
    e.preventDefault();
    listen(false);
  }
};

function save(data, type, extension) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = "region." + extension;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  status("Saved " + extension.toUpperCase() + ".");
}
for (const id of ["wav", "midi"])
  $(id).onclick = async () => {
    stop();
    lock(true);
    try {
      const samples = await render(false);
      if (id === "wav") save(wav(samples, rate), "audio/wav", "wav");
      else save(midi(samples, rate), "audio/midi", "mid");
    } catch (e) {
      status(e.message);
    } finally {
      lock(false);
    }
  };
$("csv").onclick = () => {
  const lines = ["frequency_hz,mean_power_dbfs"];
  power.forEach((p, i) =>
    lines.push(
      [(i * rate) / (2 * (power.length - 1)), decibels(Math.sqrt(p))].join(","),
    ),
  );
  save(lines.join("\r\n"), "text/csv", "csv");
};
$("png").onclick = () => {
  const img = document.createElement("canvas");
  img.width = $("wave").width;
  img.height = $("wave").height + $("spec").height;
  const c = img.getContext("2d");
  c.drawImage($("wave"), 0, 0);
  c.drawImage($("spec"), 0, $("wave").height);
  img.toBlob((blob) => save(blob, "image/png", "png"));
};
let timer;
new ResizeObserver(() => {
  clearTimeout(timer);
  timer = setTimeout(draw, 90);
}).observe(scope);

$("speed").onchange = () => {
  if (!player) return;
  const now = context.currentTime;
  epoch = now - ((now - epoch) * player.playbackRate.value) / +$("speed").value;
  player.playbackRate.value = +$("speed").value;
};
$("reverse").onchange = stop;
$("preset").onchange = () => {
  if (!$("preset").value) return;
  const [low, high, mode] = $("preset").value.split(",");
  edit({ low: +low, high: Math.min(rate / 2, +high), mode });
  $("preset").value = "";
};
function listMarks() {
  const saved = $("saved");
  saved.replaceChildren(new Option("Saved regions", ""));
  files[active].marks.forEach(({ start, end }, i) =>
    saved.add(new Option(i + 1 + " · " + time(start) + " – " + time(end), i)),
  );
  $("forget").disabled = true;
  saved.disabled = saved.options.length === 1;
}
$("bookmark").onclick = () => {
  const { start, end, low, high, mode } = selection;
  const marks = files[active].marks;
  marks.push({ start, end, low, high, mode });
  listMarks();
  $("saved").value = marks.length - 1;
  $("forget").disabled = false;
};
$("saved").onchange = () => {
  const id = $("saved").value;
  $("forget").disabled = !id;
  if (id) {
    edit(files[active].marks[id]);
    $("zoom").click();
  }
};
$("forget").onclick = () => {
  const id = $("saved").value;
  if (id) files[active].marks.splice(+id, 1);
  listMarks();
  $("forget").disabled = true;
};

const dialog = $("capture"),
  preview = $("preview");
let take;
function release(session) {
  clearInterval(session.interval);
  session.stream?.getTracks().forEach((track) => track.stop());
  session.source?.disconnect();
}
function closeCapture() {
  const session = take;
  if (!session) return;
  take = null;
  if (session.recorder?.state === "recording") session.recorder.stop();
  release(session);
  preview.pause();
  if (session.url) URL.revokeObjectURL(session.url);
  preview.removeAttribute("src");
  preview.load();
  dialog.close();
  lock(false);
}
dialog.oncancel = $("discard").onclick = closeCapture;
window.addEventListener("pagehide", closeCapture);
$("finish").onclick = () => {
  $("finish").disabled = true;
  if (take.recorder.state === "recording") take.recorder.stop();
  release(take);
};
for (const [index, id] of ["useA", "useB"].entries())
  $(id).onclick = () => {
    const file = take.file;
    closeCapture();
    load(file, index);
  };
$("record").onclick = async () => {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    status(
      "Recording requires HTTPS or localhost and a browser with microphone support.",
    );
    return;
  }
  stop();
  lock(true);
  const session = (take = {});
  const message = $("micStatus");
  message.textContent = "Waiting for microphone access…";
  $("finish").hidden = false;
  $("finish").disabled = true;
  $("meter").value = 0;
  $("meter").hidden = false;
  preview.hidden = $("useA").hidden = $("useB").hidden = true;
  dialog.showModal();
  function fail(error) {
    release(session);
    if (take !== session) return;
    $("finish").hidden = $("meter").hidden = true;
    message.textContent =
      error.name === "NotAllowedError"
        ? "Microphone blocked. Allow access in site settings and try again."
        : "Recording failed. Check your microphone. " + error.message;
  }
  try {
    const ac = audio();
    await ac.resume();
    if (take !== session) return;
    const stream = (session.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    }));
    if (take !== session) return release(session);
    const recorder = (session.recorder = new MediaRecorder(stream));
    const source = (session.source = ac.createMediaStreamSource(stream));
    const analyser = ac.createAnalyser();
    source.connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onerror = (e) => {
      recorder.onstop = null;
      fail(e.error);
    };
    recorder.onstop = () => {
      release(session);
      if (take !== session) return;
      if (!chunks.length) return fail(Error("No audio received."));
      session.file = new File(
        chunks,
        "Microphone · " + new Date().toLocaleTimeString(),
        { type: chunks[0].type },
      );
      preview.src = session.url = URL.createObjectURL(session.file);
      $("finish").hidden = $("meter").hidden = true;
      preview.hidden = $("useA").hidden = $("useB").hidden = false;
      $("useB").textContent = files[1] ? "Replace B" : "Use as B";
      message.textContent = "Review your take and choose a track.";
    };
    recorder.start(1000);
    $("finish").disabled = false;
    const start = performance.now();
    session.interval = setInterval(() => {
      analyser.getFloatTimeDomainData(data);
      $("meter").value = stats(data).peak;
      const elapsed = (performance.now() - start) / 1000;
      message.textContent = "Recording · " + elapsed.toFixed(1) + " s / 599 s";
      if (elapsed >= 599) $("finish").click();
    }, 80);
  } catch (error) {
    fail(error);
  }
};

example();
