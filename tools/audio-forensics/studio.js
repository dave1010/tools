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
function draw() {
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
    for (let i = a; i < b; i++) {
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
  const stride = Math.max(1, Math.ceil(extent / 1200));
  for (let x = 0; x < extent; x++) {
    if (x % stride === 0) {
      fft.read(input, Math.floor(fromX(left + x) * rate) - fft.n / 2);
      for (let i = 0; i <= bins[H]; i++) magnitudes[i] = fft.amplitude(i);
    }
    for (let y = 0; y < H; y++) {
      let value = magnitudes[bins[y]];
      for (let b = bins[y] + 1; b < bins[y + 1]; b++)
        value = Math.max(value, magnitudes[b]);
      const color =
        palette[clamp(Math.round(((90 + decibels(value)) * 255) / 90), 0, 255)];
      const i = ((H - 1 - y) * extent + x) * 4;
      image.data[i] = color[0];
      image.data[i + 1] = color[1];
      image.data[i + 2] = color[2];
      image.data[i + 3] = 255;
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
  const x = toX(selection.start),
    width = toX(selection.end) - x;
  for (const id of ["mark", "band"]) {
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
function remember() {
  past.push({ ...selection });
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
scope.onpointerdown = (e) => {
  if (locked || drag) return;
  stop();
  remember();
  drag = coordinates(e);
  scope.setPointerCapture(e.pointerId);
};
scope.onpointermove = (e) => {
  const pos = coordinates(e);
  $("probe").textContent =
    time(pos.t) +
    (pos.y >= 0 ? " · " + Math.round(pos.hz) + " Hz · " + note(pos.hz) : "");
  if (!drag) return;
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
scope.onpointerup = (e) => {
  if (!drag) return;
  const pos = coordinates(e);
  if (Math.abs(pos.x - drag.x) < 3) {
    selection.start = Math.min(hi - 1 / rate, pos.t);
    selection.end = hi;
  }
  drag = null;
  measure();
  status("Selection updated. Listen with Play region.");
};
scope.onpointercancel = () => {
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
    player.onended = null;
    player.stop();
    player.disconnect();
    player = null;
  }
  cancelAnimationFrame(raf);
  $("cursor").style.display = "none";
  $("play").textContent = "Play region";
  $("dry").textContent = "Play original";
}
function moveCursor() {
  if (!player) return;
  const t =
    selection.start + ((context.currentTime - epoch) % player.buffer.duration);
  $("timer").textContent = time(t);
  $("cursor").style.display = t < lo || t > hi ? "none" : "block";
  $("cursor").style.left = toX(t) + "px";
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
example();
