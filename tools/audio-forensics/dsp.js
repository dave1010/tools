// Radix-2 FFT over reusable buffers. Forward spectra are Hann windowed.
export class FFT {
  constructor(n = 2048) {
    if (n < 2 || n > 65536 || (n & (n - 1)) !== 0)
      throw RangeError("Expected a power-of-two window.");
    this.n = n;
    this.re = new Float64Array(n);
    this.im = new Float64Array(n);
    this.order = new Uint32Array(n);
    this.cos = new Float64Array(n);
    this.sin = new Float64Array(n);
    this.hann = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n;
      this.cos[i] = Math.cos(angle);
      this.sin[i] = Math.sin(angle);
      this.hann[i] = (1 - this.cos[i]) / 2;
      this.order[i] = (this.order[i >>> 1] >>> 1) | ((i & 1) * (n >>> 1));
    }
  }
  transform(inverse = false) {
    const { n, re, im, cos, sin, order } = this;
    for (let i = 0; i < n; i++) {
      const j = order[i];
      if (i < j) {
        const r = re[i],
          v = im[i];
        re[i] = re[j];
        im[i] = im[j];
        re[j] = r;
        im[j] = v;
      }
    }
    for (let len = 2; len <= n; len *= 2) {
      const half = len / 2;
      for (let start = 0; start < n; start += len) {
        for (let a = start, k = 0; a < start + half; a++, k += n / len) {
          const b = a + half,
            c = cos[k],
            s = inverse ? sin[k] : -sin[k];
          const r = re[b] * c - im[b] * s,
            v = re[b] * s + im[b] * c;
          re[b] = re[a] - r;
          im[b] = im[a] - v;
          re[a] += r;
          im[a] += v;
        }
      }
    }
    if (inverse)
      for (let i = 0; i < n; i++) {
        re[i] /= n;
        im[i] /= n;
      }
  }
  read(input, offset) {
    for (let i = 0; i < this.n; i++)
      this.re[i] = (input[offset + i] || 0) * this.hann[i];
    this.im.fill(0);
    this.transform();
  }
  amplitude(bin) {
    return (
      (Math.hypot(this.re[bin], this.im[bin]) *
        (bin === 0 || bin === this.n / 2 ? 2 : 4)) /
      this.n
    );
  }
}

export function channelData(buffer, mode) {
  const a = buffer.getChannelData(0);
  if (buffer.numberOfChannels < 2 || mode === "left") return a;
  const b = buffer.getChannelData(1);
  if (mode === "right") return b;
  const out = new Float32Array(a.length),
    sign = mode === "side" ? -1 : 1;
  for (let i = 0; i < a.length; i++) out[i] = (a[i] + sign * b[i]) / 2;
  return out;
}

export const decibels = (v) => 20 * Math.log10(Math.max(1e-8, v));
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const noteNumber = (hz) => Math.round(69 + 12 * Math.log2(hz / 440));
export function note(hz) {
  if (!(hz > 0)) return "—";
  const key = noteNumber(hz);
  return (
    ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"][
      ((key % 12) + 12) % 12
    ] +
    (Math.floor(key / 12) - 1)
  );
}

export function profile(input, fft, frames = 96) {
  const result = new Float64Array(fft.n / 2 + 1);
  const count = Math.min(
    frames,
    Math.max(1, Math.ceil(input.length / (fft.n / 2))),
  );
  for (let i = 0; i < count; i++) {
    const offset = Math.round(
      (input.length - fft.n) * (count > 1 ? i / (count - 1) : 0.5),
    );
    fft.read(input, offset);
    for (let b = 0; b < result.length; b++)
      result[b] += fft.amplitude(b) ** 2 / count;
  }
  return result;
}
export function peaks(power, rate, min = 0, max = rate / 2) {
  const step = rate / ((power.length - 1) * 2);
  const result = [];
  for (let b = 1; b < power.length - 1; b++) {
    if (power[b] < 1e-10 || power[b] < power[b - 1] || power[b] <= power[b + 1])
      continue;
    const [l, m, r] = [power[b - 1], power[b], power[b + 1]].map((v) =>
      Math.log(Math.max(v, 1e-20)),
    );
    const offset = (l - r) / (2 * (l - 2 * m + r));
    const hz = step * (b + offset);
    if (hz >= min && hz <= max)
      result.push({ hz, level: 10 * Math.log10(power[b]) });
  }
  return result.sort((a, b) => b.level - a.level);
}

export function stats(input) {
  let energy = 0,
    peak = 0,
    clipped = 0;
  for (const value of input) {
    const abs = Math.abs(value);
    energy += value * value;
    peak = Math.max(peak, abs);
    if (abs >= 0.9999) clipped++;
  }
  return { peak, rms: Math.sqrt(energy / input.length), clipped };
}

export function tempo(input, rate) {
  if (input.length < rate * 2) return null;
  const step = Math.max(1, Math.round(rate * 0.01));
  const onset = new Float32Array(Math.floor(input.length / step));
  let prev = 0;
  for (let i = 0; i < onset.length; i++) {
    let energy = 0;
    for (let j = 0; j < step; j++) energy += input[step * i + j] ** 2;
    const level = Math.sqrt(energy / step);
    onset[i] = Math.max(0, level - prev);
    prev = level;
  }
  let best = 0,
    bpm = 0;
  for (let lag = 30; lag <= 100 && lag <= onset.length / 2; lag++) {
    let a = 0,
      b = 0,
      c = 0;
    for (let i = lag; i < onset.length; i++) {
      const x = onset[i],
        y = onset[i - lag];
      a += x * x;
      b += y * y;
      c += x * y;
    }
    const score = c / Math.sqrt(a * b + 1e-12);
    if (score > best) {
      best = score;
      bpm = (60 * rate) / (step * lag);
    }
  }
  return best > 0.25 ? Math.round(bpm) : null;
}

// A periodic Hann with 50% overlap sums to unity. Include partial windows
// at each edge so that bypass is transparent even for short selections.
export async function processRegion(
  input,
  rate,
  { mode, low, high, noise, gain = 0 },
  onProgress = () => {},
) {
  const output = new Float32Array(input.length);
  if (mode === "raw" && !noise) output.set(input);
  else {
    const fft = new FFT(),
      half = fft.n / 2;
    const weights = new Float64Array(half + 1);
    const feather = Math.max(rate / fft.n, (high - low) * 0.025);
    for (let b = 0; b <= half; b++) {
      const hz = (b * rate) / fft.n;
      const band = clamp(1 + Math.min(hz - low, high - hz) / feather, 0, 1);
      weights[b] = mode === "pass" ? band : mode === "reject" ? 1 - band : 1;
    }
    for (let start = -half; start < input.length; start += half) {
      if (start % (128 * half) === 0) {
        onProgress(start / input.length);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      fft.read(input, start);
      for (let i = 0; i <= half; i++) {
        const g = noise
          ? Math.max(
              0.05,
              1 - (1.5 * noise[i]) / (fft.amplitude(i) ** 2 + 1e-20),
            )
          : 1;
        const w = g * weights[i];
        fft.re[i] *= w;
        fft.im[i] *= w;
        if (i !== 0 && i !== half) {
          fft.re[fft.n - i] *= w;
          fft.im[fft.n - i] *= w;
        }
      }
      fft.transform(true);
      for (
        let j = Math.max(0, -start);
        j < fft.n && j + start < input.length;
        j++
      )
        output[j + start] += fft.re[j];
    }
  }
  const multiplier = 10 ** (gain / 20);
  for (let i = 0; i < output.length; i++)
    output[i] = clamp(output[i] * multiplier, -1, 1);
  return output;
}

export function wav(samples, rate) {
  const data = new DataView(new ArrayBuffer(44 + 2 * samples.length));
  const tag = (at, s) => {
    for (let i = 0; i < s.length; i++) data.setUint8(at + i, s.charCodeAt(i));
  };
  tag(0, "RIFF");
  data.setUint32(4, data.byteLength - 8, true);
  tag(8, "WAVEfmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, rate, true);
  data.setUint32(28, rate * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  tag(36, "data");
  data.setUint32(40, 2 * samples.length, true);
  samples.forEach((value, i) =>
    data.setInt16(44 + i * 2, Math.round(clamp(value, -1, 1) * 32767), true),
  );
  return data.buffer;
}

// 120 BPM, 500 ticks per beat gives 1 tick per millisecond.
export function midi(input, rate) {
  const track = [0, 255, 81, 3, 7, 161, 32];
  let lastTime = 0,
    lastPitch = null;
  function event(time, key, on) {
    let delta = time - lastTime;
    const bytes = [delta & 127];
    while ((delta >>= 7)) bytes.unshift(128 | (delta & 127));
    track.push(...bytes, on ? 144 : 128, key, on ? 90 : 0);
    lastTime = time;
  }
  const fft = new FFT(4096),
    hop = Math.round(rate * 0.08);
  for (let start = 0; start < input.length; start += hop) {
    fft.read(input, start + Math.floor(hop / 2 - fft.n / 2));
    const power = Float64Array.from(
      { length: fft.n / 2 + 1 },
      (_, i) => fft.amplitude(i) ** 2,
    );
    const loudest = peaks(power, rate, 65, 2100)[0];
    const pitch = loudest?.level > -40 ? noteNumber(loudest.hz) : null;
    if (lastPitch !== pitch) {
      const time = Math.round((start * 1000) / rate);
      if (lastPitch != null) event(time, lastPitch, false);
      if (pitch != null) event(time, pitch, true);
      lastPitch = pitch;
    }
  }
  if (lastPitch != null)
    event(Math.round((input.length * 1000) / rate), lastPitch, false);
  track.push(0, 255, 47, 0);
  const bytes = new Uint8Array(22 + track.length);
  bytes.set([
    77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 1, 244, 77, 84, 114, 107,
  ]);
  new DataView(bytes.buffer).setUint32(18, track.length);
  bytes.set(track, 22);
  return bytes;
}

export function demo(rate) {
  let seed = 74125;
  const noise = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32 - 0.5;
  const tone = (frequency, t) => Math.sin(2 * Math.PI * frequency * t);
  const notes = [
    220, 330, 440, 523.25, 659.26, 523.25, 440, 330, 293.66, 440, 587.33,
    739.99, 880, 739.99, 587.33, 440,
  ];
  const left = new Float32Array(rate * 10),
    right = new Float32Array(left.length);
  for (let i = 0; i < left.length; i++) {
    const t = i / rate,
      b = Math.floor(t * 2) - 2,
      phase = t % 0.5;
    const bed = 0.045 * tone(60, t) + 0.012 * noise();
    const f = notes[b];
    const env = Math.min(1, phase * 120) * Math.exp(-phase * 5);
    const bass = f
      ? 0.16 * tone(110 - 55 * phase, phase) * Math.exp(-phase * 24)
      : 0;
    const melody = f
      ? env *
          (0.44 * tone(f, t) +
            0.16 * tone(2 * f, t) +
            0.08 * tone(3 * f, t) +
            0.05 * tone(4 * f, t)) +
        bass
      : 0;
    const s = t - 3;
    const sweep =
      s > 0 && s < 3
        ? 0.08 * Math.sin((Math.PI * s) / 3) * tone(900 + 700 * s, s)
        : 0;
    left[i] = bed + melody + sweep;
    right[i] = bed + melody - 0.55 * sweep;
  }
  return {
    sampleRate: rate,
    length: left.length,
    numberOfChannels: 2,
    getChannelData: (i) => (i ? right : left),
  };
}
