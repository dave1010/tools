import { trackPath, obstacle, railPart, bendHandle } from "./tracks.js";
import { wheel, radius, tau, radial, distance, bearing } from "./mechanics.js";

import { layer } from "./transmission.js";
const steel = ["#c1d7ee", "#769cc2", "#335473"];
const brass = ["#ffe2a3", "#f4b85b", "#a96114"];
const blue = ["#8edcff", "#439ee7", "#1a5b98"];
const ink = "#101d2f";
const paper = "#cde4fa";
const focus = "#79f3da";
function point(c, p) {
  c.lineTo(p.x, p.y);
}
function finish(c, fill, stroke, w) {
  if (fill) {
    c.fillStyle = fill;
    c.fill("evenodd");
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke();
  }
}
function ring(c, x, y, r) {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, tau);
}
function disc(c, x, y, r, fill, stroke, w = 1) {
  c.beginPath();
  ring(c, x, y, r);
  finish(c, fill, stroke, w);
}
function line(c, p, q, color, width = 1) {
  c.beginPath();
  c.moveTo(p.x, p.y);
  point(c, q);
  finish(c, null, color, width);
}
function gradient(c, r, [a, b, d]) {
  const g = c.createLinearGradient(-r * 0.3, -r, r * 0.3, r);
  g.addColorStop(0, a);
  g.addColorStop(0.6, b);
  g.addColorStop(1, d);
  return g;
}
function bolt(c, p, size = 1, color = steel) {
  c.save();
  c.translate(p.x, p.y);
  c.scale(size, size);
  disc(c, 0, 0, 10, ink, "#fff7", 1.2);
  disc(c, 0, 0, 7, gradient(c, 7, color));
  disc(c, 0, 0, 3, "#1a3450");
  c.restore();
}
function gear(c, p, active) {
  c.save();
  c.translate(p.x, p.y);
  const r = radius(p);
  const colors =
    p.color && !p.hand
      ? [paper, p.color, "#284566"]
      : p.motor
        ? brass
        : p.id % 2 === 0
          ? steel
          : blue;
  const gear = p.kind === "gear";
  const outer = r + (gear ? 4 : 0);
  // Colour gradients stay fixed to the light as the body turns.
  const grad = gradient(c, r, colors);
  const teeth = () => {
    c.beginPath();
    const d = tau / p.teeth;
    for (let i = 0; i < p.teeth; i++) {
      const theta = p.angle + d * i;
      for (const [offset, height] of [
        [-0.5, -5],
        [-0.34, -5],
        [-0.16, 4],
        [0.16, 4],
        [0.34, -5],
      ]) {
        const t = theta + offset * d;
        c.lineTo((r + height) * Math.cos(t), (r + height) * Math.sin(t));
      }
    }
    c.closePath();
  };
  if (gear) teeth();
  else {
    c.beginPath();
    ring(c, 0, 0, r);
  }
  if (r >= 48) {
    // Arced windows give the spokes a constant width near the hub.
    const spokes = r > 94 ? 6 : 5;
    for (let i = 0; i < spokes; i++) {
      const phi = p.angle + (i * tau) / spokes;
      const da = tau / spokes;
      const rr = r - 17,
        ri = Math.max(20, r * 0.34);
      const inner = 6 / ri,
        edge = 6 / rr;
      c.moveTo(rr * Math.cos(phi + edge), rr * Math.sin(phi + edge));
      c.arc(0, 0, rr, phi + edge, phi + da - edge);
      c.arc(0, 0, ri, phi + da - inner, phi + inner, true);
      c.closePath();
    }
  }
  c.shadowColor = "#030b18a8";
  c.shadowBlur = 8;
  c.shadowOffsetY = 5;
  finish(c, grad, null);
  c.shadowColor = "transparent";
  finish(c, null, colors[0], 1);
  disc(c, 0, 0, r - 10, null, "#091d3b66", 1);
  disc(c, 0, 0, r - 12, null, "#ffffff73", 0.8);
  if (r > 55) disc(c, 0, 0, r * 0.28, null, "#16334c66", 1.5);
  c.rotate(p.angle);
  if (!gear) disc(c, 0, 0, r - 3, null, ink, 1.7);
  const dot = r - (gear ? 10 : 7);
  disc(c, dot, 0, 3.7, ink, "#fff8");
  if (r >= 36) {
    const rr = Math.max(12, r * 0.21);
    disc(c, 0, 0, rr, colors[2], colors[0], 1.2);
    for (let i = 0; i < 4 && rr >= 18; i++) {
      const q = radial({ x: 0, y: 0 }, (tau * i) / 4, rr - 3);
      disc(c, q.x, q.y, 1.6, colors[0]);
    }
  }
  bolt(c, { x: 0, y: 0 }, Math.min(1.4, r / 43));
  c.restore();
  if (active) {
    c.save();
    c.setLineDash([5, 5]);
    disc(c, p.x, p.y, outer + 9, null, focus, 1.6);
    c.restore();
  }
}
function belt(c, a, b, width, selected) {
  const phi = bearing(a, b);
  const spread = Math.acos(
    Math.max(-1, Math.min(1, (radius(a) - radius(b)) / (distance(a, b) || 1))),
  );
  const t = phi - spread,
    u = phi + spread;
  c.beginPath();
  c.arc(a.x, a.y, radius(a), u, t + tau);
  c.arc(b.x, b.y, radius(b), t, u);
  c.closePath();
  c.strokeStyle = ink;
  c.lineWidth = 10;
  c.stroke();
  c.strokeStyle = selected ? focus : "#7d98b0";
  c.lineWidth = 7;
  c.stroke();
  c.setLineDash([3, 8]);
  c.lineDashOffset = -a.angle * radius(a);
  c.strokeStyle = "#172d48";
  c.lineWidth = 5;
  c.stroke();
  c.setLineDash([]);
  c.lineDashOffset = 0;
}
function bar(c, u, v, active) {
  c.save();
  c.translate(u.x, u.y);
  c.rotate(bearing(u, v));
  const len = distance(u, v);
  const beam = (width, col) =>
    line(c, { x: 0, y: 0 }, { x: len, y: 0 }, col, width);
  beam(27, ink);
  beam(24, active ? focus : gradient(c, 12, steel));
  if (len > 70) line(c, { x: 22, y: 0 }, { x: len - 22, y: 0 }, "#314c6b", 6);
  c.restore();
}
function coil(c, u, v, active) {
  c.save();
  c.translate(u.x, u.y);
  c.rotate(bearing(u, v));
  const len = distance(u, v);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(len * 0.1, 0);
  for (let i = 0; i < 26; i++)
    c.lineTo(len * (0.1 + (0.8 * (i + 0.5)) / 26), i % 2 === 0 ? 14 : -14);
  c.lineTo(len * 0.9, 0);
  c.lineTo(len, 0);
  finish(c, null, ink, 8);
  finish(c, null, active ? focus : "#ffcb70", 4);
  c.restore();
}
function carriage(c, p, active) {
  c.save();
  c.translate(p.x, p.y);
  if (p.vertical) c.rotate(Math.PI / 2);
  c.beginPath();
  c.roundRect(-34, -28, 68, 56, 6);
  finish(
    c,
    gradient(c, 28, active ? [focus, "#48ad9e", "#236056"] : steel),
    ink,
    3,
  );
  for (const x of [-24, 24]) line(c, { x, y: -21 }, { x, y: 21 }, "#274560", 4);
  c.restore();
}
function rail(c, p) {
  c.save();
  c.translate(p.x, p.y);
  if (p.vertical) c.rotate(Math.PI / 2);
  for (const s of [-1, 1]) {
    for (const [width, color] of [
      [14, ink],
      [10, "#415873"],
      [3, "#8da2bd"],
    ]) {
      line(c, { x: -155, y: s * 34 }, { x: 155, y: s * 34 }, color, width);
    }
    for (let x = -144; x <= 144; x += 36) disc(c, x, s * 34, 2.6, "#172a40");
  }
  c.restore();
}

function hardware(c, p, parts, active) {
  const r = radius(p);
  if (p.kind === "carrier") {
    for (const q of parts.filter((q) => q.arm === p.id && q.planet)) {
      line(c, p, q, ink, 24);
      line(c, p, q, active ? focus : "#e5b766", 18);
      bolt(c, q);
    }
    bolt(c, p, 1.5, brass);
    return;
  }
  if (p.kind === "cam") {
    const offset = radial(p, p.angle, p.lift);
    disc(
      c,
      offset.x,
      offset.y,
      r,
      gradientAt(c, offset, r, p.motor ? brass : blue),
      active ? focus : ink,
      3,
    );
    line(c, p, offset, ink, 5);
    bolt(c, p, 1.3);
    return;
  }
  if (p.kind === "ring") {
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.angle);
    c.beginPath();
    ring(c, 0, 0, r + 18);
    c.closePath();
    for (let i = 0; i < p.teeth; i++) {
      for (const [u, h] of [
        [-0.5, 5],
        [-0.32, 5],
        [-0.15, -4],
        [0.15, -4],
        [0.32, 5],
      ]) {
        const t = ((i + u) * tau) / p.teeth;
        c.lineTo((r + h) * Math.cos(t), (r + h) * Math.sin(t));
      }
    }
    c.closePath();
    finish(
      c,
      gradient(c, r, p.motor ? brass : steel),
      active ? focus : paper,
      1.5,
    );
    disc(c, r + 11, 0, 4, ink);
    c.restore();
    return;
  }
  gear(c, p, active);
}
function gradientAt(c, p, r, colors) {
  c.save();
  c.translate(p.x, p.y);
  const fill = gradient(c, r, colors);
  c.restore();
  return fill;
}
function rack(c, p) {
  const pitch = 5 * Math.PI;
  c.beginPath();
  c.moveTo(p.x - 12 * pitch, p.y + 10);
  for (let i = -12; i < 12; i++)
    for (const [u, h] of [
      [0, -23],
      [0.18, -23],
      [0.34, -32],
      [0.66, -32],
      [0.82, -23],
      [1, -23],
    ])
      c.lineTo(p.x + (i + u) * pitch, p.y + h);
  c.lineTo(p.x + 12 * pitch, p.y + 10);
  c.closePath();
  finish(c, "#94b7d6", ink, 2);
  line(
    c,
    { x: p.x - 175, y: p.y - 6 },
    { x: p.x + 175, y: p.y - 6 },
    "#385c80",
    5,
  );
}
function arrow(c, a, b, z, color) {
  const t = bearing(a, b),
    size = 7 / z;
  line(c, a, b, color, 1.6 / z);
  for (const sign of [-1, 1])
    line(c, b, radial(b, t + Math.PI + sign * 0.55, size), color, 2 / z);
}
function driveOverlay(c, p, d, z, time) {
  if (!d.powered) return;
  const r = radius(p) * 0.73;
  const color = d.stalled ? "#ff8577" : "#79f3da";
  if (d.from && distance(d.from, p) > 1) {
    const a = d.from,
      b = p;
    line(c, a, b, color + "66", 2 / z);
    const t = (time * 0.75) % 1;
    disc(c, a.x + t * (b.x - a.x), a.y + t * (b.y - a.y), 4 / z, color);
    arrow(c, a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, z, color);
  }
  if (!d.rpm) return;
  const sign = Math.sign(d.rpm);
  c.beginPath();
  c.arc(p.x, p.y, r, -Math.PI / 2 - sign, -Math.PI / 2 + sign, sign < 0);
  finish(c, null, color, 2 / z);
  arrow(
    c,
    radial(p, -Math.PI / 2 + 0.88 * sign, r),
    radial(p, -Math.PI / 2 + sign, r),
    z,
    color,
  );
}
function glass(c, p) {
  const { x, y, size: r } = p;
  const fill = c.createRadialGradient(x - r * 0.36, y - r * 0.4, 0, x, y, r);
  fill.addColorStop(0, "white");
  fill.addColorStop(0.25, p.color || "#62ddff");
  fill.addColorStop(0.84, "#215684");
  fill.addColorStop(1, p.color || "#61dcf7");
  disc(c, x, y, r, fill, "#effbff", 1.8);
  disc(c, x - r * 0.32, y - r * 0.4, r * 0.18, "white");
}
function trackArt(c, p, s, active, z) {
  const color = active
    ? focus
    : p.color ||
      (p.kind === "bumper"
        ? "#ff748f"
        : p.kind === "flipper"
          ? "#ffb74b"
          : "#78d6f1");
  if (p.kind === "bumper") {
    const r = p.size;
    disc(c, p.x, p.y, r, ink, color, 3);
    disc(c, p.x, p.y, r * 0.78, s.flash ? "white" : color);
    if (r > 24) {
      disc(c, p.x, p.y, r * 0.56, "#49233d");
      c.beginPath();
      for (let i = 0; i < 10; i++)
        point(
          c,
          radial(p, (tau * i) / 10 - tau / 4, r * (i % 2 ? 0.18 : 0.39)),
        );
      finish(c, s.flash ? "white" : color);
    } else disc(c, p.x, p.y, r * 0.35, ink);
    if (s.flash)
      disc(c, p.x, p.y, r * (2 - s.flash * 8), null, "#ffffff99", 2 / z);
    return;
  }
  const path = trackPath(p, s.angle);
  c.beginPath();
  for (const pt of path) point(c, pt);
  finish(c, null, ink, p.size * 2 + 4);
  finish(c, null, color, p.size * 2);
  finish(c, null, p.kind === "track" ? "#2a617e" : "#bc5425", p.size * 1.1);
  if (p.kind === "flipper") bolt(c, p, p.size / 11);
  if (active && p.kind === "track")
    disc(c, bendHandle(p).x, bendHandle(p).y, 7 / z, "#ffd17c", ink, 2 / z);
  if (active)
    for (const pt of [p, path.at(-1)])
      disc(c, pt.x, pt.y, 6 / z, ink, focus, 2 / z);
}

export function render(
  c,
  {
    view,
    model,
    sim,
    selected,
    trace,
    labels,
    history,
    hover,
    pending,
    measurement,
    tool,
    drag,
    rails,
    activeLayer = 0,
    selection = new Set(),
    flow = false,
    vectors = false,
    time = 0,
    compare = false,
  },
) {
  const { z, x: cx, y: cy, w, h, dpr } = view;
  const screen = (p) => ({
    x: (p.x - cx) * z + w / 2,
    y: (p.y - cy) * z + h / 2,
  });
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = ink;
  c.fillRect(0, 0, w, h);
  const grid = Math.max(6, 25 * z * (z < 0.38 ? 4 : z > 2.4 ? 0.5 : 1));
  const zero = screen({ x: 0, y: 0 });
  for (let col = -Math.floor(zero.x / grid); zero.x + col * grid < w; col++) {
    for (let row = -Math.floor(zero.y / grid); zero.y + row * grid < h; row++) {
      const major = !(col % 4 || row % 4);
      c.fillStyle = major ? "#425a76" : "#293e58";
      c.fillRect(
        zero.x + col * grid,
        zero.y + row * grid,
        major ? 2 : 1.4,
        major ? 2 : 1.4,
      );
    }
  }
  c.save();
  c.translate(zero.x, zero.y);
  c.scale(z, z);
  c.lineCap = c.lineJoin = "round";
  const parts = model.parts
    .filter((p) => !activeLayer || layer(p) === activeLayer)
    .sort((a, b) => layer(a) - layer(b));
  const active = (p) => selected === p || selection.has(p.id);
  // Render a complete plane at a time, back to front.
  for (const level of new Set(parts.map(layer))) {
    const plane = parts.filter((p) => layer(p) === level);
    for (const p of plane)
      if (obstacle(p)) trackArt(c, p, sim.field.byId.get(p.id), active(p), z);
    for (const p of plane)
      if (p.kind === "slider" && !p.driver) rail(c, rails.get(p.id) || p);
    for (const p of plane)
      if (p.arm && !p.planet) {
        const base = sim.byId.get(p.arm);
        line(c, base, p, ink, 22);
        line(c, base, p, "#7793b5", 15);
      }
    for (const p of plane)
      if (wheel(p) && p.kind !== "carrier") hardware(c, p, parts, active(p));
    for (const p of plane)
      if (p.kind === "carrier") hardware(c, p, parts, active(p));
    for (const p of plane)
      if (p.kind === "belt")
        belt(c, sim.byId.get(p.a.id), sim.byId.get(p.b.id), z, active(p));
    for (const p of plane)
      if (p.kind === "slider") {
        if (p.driver && !p.vertical) rack(c, p);
        else carriage(c, p, active(p));
      }
    for (const p of plane)
      if (p.a && p.kind !== "belt") {
        const a = sim.anchor(p.a),
          b = sim.anchor(p.b);
        if (p.kind === "bar") bar(c, a, b, active(p));
        else coil(c, a, b, active(p));
        bolt(c, a);
        bolt(c, b);
      }
    for (const p of plane) {
      if (p.kind === "pin") {
        c.beginPath();
        c.moveTo(p.x, p.y - 8);
        c.lineTo(p.x - 22, p.y + 22);
        c.lineTo(p.x + 22, p.y + 22);
        c.closePath();
        finish(c, "#637c9a", paper, 1);
        line(
          c,
          { x: p.x - 26, y: p.y + 22 },
          { x: p.x + 26, y: p.y + 22 },
          paper,
          3,
        );
      }
      if (obstacle(p)) continue;
      if (p.marble) glass(c, p);
      else if (p.kind === "mass")
        disc(c, p.x, p.y, p.size ?? 13, p.color || "#f7b767", ink, 2);
      if (!p.a && !wheel(p)) {
        if (!p.marble) bolt(c, p);
        if (active(p))
          disc(c, p.x, p.y, (p.size ?? 13) + 5, null, focus, 2 / z);
      }
    }
  }
  const hands = parts.filter((p) => p.hand);
  for (const p of hands) {
    if (
      p.hand !==
      Math.max(...hands.filter((q) => distance(p, q) < 0.01).map((q) => q.hand))
    )
      continue;
    if (hands.filter((q) => distance(p, q) < 0.01).length < 2) continue;
    disc(c, p.x, p.y, p.hand, "#0a172c99", "#b4c9e3", 2 / z);
    for (let i = 0; i < 60; i++) {
      const a = (i * tau) / 60;
      line(
        c,
        radial(p, a, p.hand * 0.99),
        radial(p, a, p.hand * (i % 5 ? 0.963 : 0.91)),
        paper,
        (i % 5 ? 1 : 2) / z,
      );
    }
  }
  for (const p of parts) {
    if (p.shaft) disc(c, p.x, p.y, 12, null, "#f6c679", 3);
    if (p.hand) {
      const tip = radial(p, p.angle - Math.PI / 2, p.hand);
      line(c, p, tip, ink, 6 / z);
      line(c, p, tip, p.color || focus, 3 / z);
      bolt(c, p);
    }
    if (flow && wheel(p)) driveOverlay(c, p, sim.drives.get(p), z, time);
    if (vectors && p.mass)
      arrow(c, p, { x: p.x + p.vx * 0.08, y: p.y + p.vy * 0.08 }, z, "#ffb868");
  }
  if (trace && selected && parts.includes(selected) && history.length) {
    const pts = history.slice(-150);
    if (compare) {
      c.beginPath();
      for (const row of pts) if (row.length > 4) c.lineTo(row[4], row[5]);
      finish(c, null, "#ffb868", 2 / z);
    }
    c.beginPath();
    for (const row of pts) c.lineTo(row[1], row[2]);
    finish(c, null, focus, 1.9 / z);
    disc(c, pts.at(-1)[1], pts.at(-1)[2], 3 / z, focus);
  }
  if (railPart({ kind: tool }) && pending) {
    if (hover) line(c, pending, hover, focus, 4 / z);
    disc(c, pending.x, pending.y, 6 / z, focus);
  }
  if (drag?.snap) {
    const p = drag.part;
    disc(c, p.x, p.y, radius(p), null, focus, 2 / z);
  }
  if (hover && ["bar", "spring", "belt"].includes(tool)) {
    const dest = hover.anchor ? sim.anchor(hover.anchor) : hover;
    if (pending) line(c, sim.anchor(pending), dest, focus, 2 / z);
    disc(c, dest.x, dest.y, 7 / z, "#79f3da44", focus, 2 / z);
  }
  c.restore();
  function tag(x, y, text, col = paper) {
    c.font = "600 11px ui-monospace,monospace";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const width = c.measureText(text).width + 16;
    x = Math.min(w - width / 2 - 4, Math.max(width / 2 + 4, x));
    c.beginPath();
    c.roundRect(x - width / 2, y - 11, width, 22, 5);
    finish(c, "#0b1829f2", col + "66", 1);
    c.fillStyle = col;
    c.fillText(text, x, y + 1);
  }
  const tags = [];
  if (labels)
    for (const p of parts) {
      if (!wheel(p)) {
        if (p.label && !p.a) {
          const s = screen(p);
          tag(s.x, s.y - 32, p.label);
        }
        continue;
      }
      if (hands.length > 1 && hands.some((q) => distance(q, p) < q.hand))
        continue;
      if (p.planet && p !== selected) continue;
      const s = screen(p);
      if (s.x < 0 || s.x > w || s.y < 0 || s.y > h) continue;
      const speed = sim.drives.get(p).rpm;
      const label =
        (p.label ||
          (p.kind === "carrier" && "Carrier") ||
          (p.motor ? "M · " : "") +
            (["gear", "ring"].includes(p.kind)
              ? p.teeth + "T"
              : 2 * radius(p) + " mm")) +
        (w >= 610 ? " · " + Number(speed.toPrecision(4)) + " rpm" : "");
      const offset = radius(p) * z + 25;
      const y =
        s.y > h * 0.55 && s.y + offset < h - 50 ? s.y + offset : s.y - offset;
      const tx = Math.max(60, Math.min(w - 60, s.x));
      if (
        tags.some(
          (t) =>
            Math.abs(tx - t.x) < (w >= 610 ? 148 : 96) &&
            Math.abs(y - t.y) < 25,
        )
      )
        continue;
      tags.push({ x: tx, y });
      tag(
        s.x,
        Math.max(24, y),
        label,
        p.motor ? "#ffcd75" : p === selected ? focus : paper,
      );
    }
  if (measurement) {
    const [a, b] = measurement;
    const p = screen(a),
      q = screen(b);
    line(c, p, q, focus, 2);
    disc(c, p.x, p.y, 4, focus);
    disc(c, q.x, q.y, 4, focus);
    tag(
      (p.x + q.x) / 2,
      (p.y + q.y) / 2 - 18,
      distance(a, b).toFixed(1) + " mm",
      focus,
    );
  }
  if (!parts.length) {
    c.font = "600 16px system-ui";
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.fillStyle = paper;
    c.fillText("Choose a part and place it here", w / 2, h * 0.41);
  }
}
