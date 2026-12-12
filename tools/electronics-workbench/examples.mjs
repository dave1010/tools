import { component } from "./circuit.mjs";
export const examples = {
  low: ["RC low-pass", "Raise the capacitance to smooth the pulse edges."],
  high: [
    "RC high-pass",
    "Shorten the RC time constant to sharpen each pulse into a spike.",
  ],
  divider: [
    "Voltage divider",
    "Change either resistor and compare input and output voltages.",
  ],
  rectify: [
    "Half-wave rectifier",
    "Remove the capacitor to see the raw rectified waveform.",
  ],
  rlc: [
    "RLC resonator",
    "Lower the resistance to see more ringing after each edge.",
  ],
  adder: [
    "Half adder",
    "The XOR gate gives the sum bit. The AND gate gives the carry.",
  ],
  logic: ["Logic inverter", "Compare the pulse with its inverted output."],
  blank: [
    "Blank circuit",
    "Add a source and ground. Click two terminals to connect them.",
  ],
};
export function example(key) {
  const parts = [],
    wires = [];
  let channels = [null, null],
    duration = 0.025;
  const add = (...args) => {
    const p = component(args[0], parts.length + 1, ...args.slice(1));
    parts.push(p);
    return [0, 1, 2].map((i) => p.id + "." + i);
  };
  const wire = (a, b) => wires.push([a, b]);
  if (["low", "high", "divider", "rectify", "rlc"].includes(key)) {
    const divider = key === "divider",
      rect = key === "rectify",
      lc = key === "rlc";
    const src = add(
      divider ? "dc" : rect ? "sine" : "pulse",
      100,
      200,
      1,
      divider ? 9 : 5,
      lc ? 40 : 100,
    );
    const top = add(
      rect ? "diode" : key === "high" ? "capacitor" : "resistor",
      240,
      100,
      0,
      rect ? 0.7 : key === "high" ? 1 : lc ? 20 : 1000,
    );
    const exit = add(
      key === "low" || lc ? "capacitor" : "resistor",
      lc ? 540 : 400,
      200,
      1,
      lc || key === "low" ? 1 : divider ? 2000 : 1000,
    );
    const gnd = add("ground", 100, 340);
    wire(src[0], top[0]);
    wire(src[1], gnd[0]);
    wire(exit[1], gnd[0]);
    if (lc) {
      duration = 0.04;
      const coil = add("inductor", 400, 100, 0, 10);
      wire(top[1], coil[0]);
      wire(coil[1], exit[0]);
    } else wire(top[1], exit[0]);
    if (rect) {
      const cap = add("capacitor", 560, 200, 1, 4.7);
      wire(cap[0], exit[0]);
      wire(cap[1], exit[1]);
    }
    channels = [src[0], exit[0]];
  } else if (key === "adder" || key === "logic") {
    const a = add("pulse", 140, 80, 2, 5, 100);
    const g = add("ground", 80, 170);
    wire(a[1], g[0]);
    if (key === "adder") {
      duration = 0.04;
      const b = add("pulse", 250, 300, 2, 5, 50);
      const out = add("xor", 480, 100),
        carry = add("and", 480, 280);
      wire(b[1], add("ground", 190, 390)[0]);
      for (const k of [out, carry]) {
        wire(k[0], a[0]);
        wire(k[1], b[0]);
      }
      channels = [out[2], carry[2]];
    } else {
      const out = add("not", 370, 80);
      wire(out[0], a[0]);
      channels = [a[0], out[1]];
    }
  }
  return { parts, wires, channels, duration };
}
