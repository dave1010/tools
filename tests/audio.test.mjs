import test from "node:test";
import assert from "node:assert/strict";
import {
  FFT,
  profile,
  peaks,
  stats,
  tempo,
  processRegion,
  wav,
  midi,
  channelData,
  demo,
  note,
} from "../tools/audio-forensics/dsp.js";
const rate = 44100;
const tone = (hz) =>
  Float32Array.from(
    { length: rate },
    (_, i) => Math.sin((i * 2 * Math.PI * hz) / rate) * 0.5,
  );
test("Identify a concert A and measure peak and RMS", () => {
  const audio = tone(440);
  const peak = peaks(profile(audio, new FFT(4096)), rate)[0];
  assert.ok(Math.abs(peak.hz - 440) < 1);
  assert.equal(note(peak.hz), "A4");
  assert.ok(Math.abs(stats(audio).rms - Math.SQRT1_2 * 0.5) < 0.001);
});
test("FFT overlap-add reconstructs a short final window", async () => {
  const input = tone(440);
  const out = await processRegion(input, rate, {
    mode: "pass",
    low: 0,
    high: rate / 2,
  });
  assert.ok(out.every((v, i) => Math.abs(v - input[i]) < 1e-5));
});
test("Isolate or suppress a tone and reduce profiled noise", async () => {
  const a = tone(440),
    b = tone(3000);
  const mix = a.map((v, i) => v + b[i]);
  for (const mode of ["pass", "reject"]) {
    const filtered = await processRegion(mix, rate, {
      mode,
      low: 220,
      high: 700,
    });
    const error = filtered.map((v, i) => v - (mode === "pass" ? a : b)[i]);
    assert.ok(stats(error).rms < 0.02);
  }
  const cleaned = await processRegion(a, rate, {
    mode: "raw",
    noise: profile(a, new FFT()),
  });
  assert.ok(stats(cleaned).rms < 0.03);
});
test("Stereo cancellation and pulse detection", () => {
  const data = demo(rate);
  const side = channelData(data, "side");
  assert.equal(stats(side.subarray(0, rate * 2)).peak, 0);
  assert.ok(stats(side).peak > 0.04);
  assert.equal(tempo(channelData(data, "mid"), rate), 120);
});
test("PCM and MIDI preserve rate, length and note number", () => {
  const audio = tone(440);
  const pcm = new DataView(wav(audio, rate));
  assert.equal(pcm.getUint32(24, true), rate);
  assert.equal(pcm.getUint32(40, true), audio.length * 2);
  const file = midi(audio, rate);
  assert.equal(new DataView(file.buffer).getUint32(18), file.length - 22);
  assert.equal(file[file.indexOf(144) + 1], 69);
});
