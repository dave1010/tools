import { radius, layer } from "./transmission.js";

// A planetary set is edited as one assembly. Its shafts can drive other layers.
export function planetary(
  add,
  x,
  y,
  level = 1,
  hold = "ring",
  sunTeeth = 24,
  planetTeeth = 24,
) {
  const sun = add("gear", x, y, sunTeeth, hold === "sun" ? 0 : 45);
  const annulus = add(
    "ring",
    x,
    y,
    sunTeeth + 2 * planetTeeth,
    hold === "sun" ? 30 : 0,
  );
  const carrier = add("carrier", x, y, sunTeeth + planetTeeth);
  Object.assign(carrier, { sun: sun.id, annulus: annulus.id, hold });
  const reach = radius(carrier);
  for (const p of [sun, annulus, carrier])
    Object.assign(p, { stage: carrier.id, layer: level });
  // Equal spacing requires (S + R) / count to be integral.
  const count =
    (sun.teeth + annulus.teeth) % 3 === 0 &&
    reach * Math.sqrt(3) > 5 * planetTeeth
      ? 3
      : 2;
  for (let i = 0; i < count; i++) {
    const phase = (i * Math.PI * 2) / count;
    const p = add(
      "gear",
      x + reach * Math.cos(phase),
      y + reach * Math.sin(phase),
      planetTeeth,
    );
    Object.assign(p, {
      arm: carrier.id,
      phase,
      reach,
      planet: true,
      stage: carrier.id,
      layer: level,
      angle: phase * (1 + sunTeeth / planetTeeth) + Math.PI / planetTeeth,
    });
  }
  annulus.angle = 0;
  return carrier;
}

export function guided(add, drive) {
  const cam = drive.kind === "cam";
  const p = add(
    "slider",
    drive.x,
    drive.y +
      (cam
        ? -radius(drive) - 30 + drive.lift * Math.sin(drive.angle)
        : radius(drive) + 28),
  );
  return Object.assign(p, {
    driver: drive.id,
    vertical: cam,
    layer: layer(drive),
  });
}

export const machines = {
  compound: [
    "Compound reduction",
    "The middle wheels share a shaft. Switch between layers to follow the 5× and 6× reductions.",
    ({ add }) => {
      add("gear", -180, 0, 12, 60);
      add("gear", 0, 0, 60).shaft = 2;
      Object.assign(add("gear", 0, 0, 10), { shaft: 2, layer: 2 });
      add("gear", 175, 0, 60).layer = 2;
      return { selected: 4 };
    },
  ],
  timepiece: [
    "Three-hand clock",
    "Three independent concentric shafts. The red hand turns once a minute. Set the motor to 120 RPM for a time lapse.",
    ({ add }) => {
      // Reverted pairs have equal tooth sums so the output returns to the centre.
      for (const [x, teeth, level, shaft, hand, color] of [
        [0, 22, 1, 1, 330, "#ff726c"],
        [385, 132, 1, 2],
        [385, 14, 2, 2],
        [0, 140, 2, 3, 275, "#f5fbff"],
        [0, 15, 3, 3],
        [-150, 45, 3, 4],
        [-150, 12, 4, 4],
        [0, 48, 4, 5, 165, "#ffcf72"],
      ]) {
        const p = add("gear", x, 0, teeth, shaft === 1 ? 1 : 0);
        Object.assign(p, { layer: level, shaft, hand: hand || 0 });
        if (hand)
          Object.assign(p, {
            color,
            angle: shaft === 1 ? Math.PI : shaft === 3 ? Math.PI * 0.35 : -0.96,
            label: shaft === 1 ? "Seconds" : shaft === 3 ? "Minutes" : "Hours",
          });
      }
      return { selected: 1 };
    },
  ],
  inside: [
    "Internal mesh",
    "The pinion runs against the inside of the ring. Compare their directions and speeds.",
    ({ add }) => {
      add("gear", 135, 0, 18, 48);
      add("ring", 0, 0, 72);
      return { selected: 2 };
    },
  ],
  rackDrive: [
    "Rack and pinion",
    "The rack travels one pitch circumference per turn. Reverse the motor or reset to bring it back.",
    ({ add }) => {
      const pinion = add("gear", 0, 0, 24, 4);
      const rack = guided(add, pinion);
      rack.x = 150;
      return { selected: rack.id };
    },
  ],
  valve: [
    "Cam followers",
    "Compare two eccentric cams on a belt. Change eccentricity to adjust the lift.",
    ({ add, link }) => {
      const a = add("cam", -145, 60, 36, 36),
        b = add("cam", 145, 60, 36);
      b.angle = Math.PI;
      b.lift = 35;
      link("belt", a, b);
      guided(add, a);
      return { selected: guided(add, b).id };
    },
  ],
  beam: [
    "Walking beam",
    "Two rods tap a single beam. Compare the strokes at one third and two thirds of its length.",
    ({ add, link, tip }) => {
      const pivot = add("pin", -255, 0),
        end = add("mass", 255, 0);
      const beam = link("bar", pivot, end);
      const motor = add("pulley", 255, 235, 32, 24);
      link("bar", tip(motor, 0, 0.8), end);
      for (const fraction of [1 / 3, 2 / 3]) {
        const x = pivot.x + 510 * fraction;
        const p = add("slider", x, -230);
        p.vertical = true;
        link("bar", { id: beam.id, x, y: 0, fraction }, p);
      }
      return { selected: end.id };
    },
  ],
  planetary: [
    "Planetary reduction",
    "The ring is held. Watch the carrier turn at one quarter of the sun speed and drive the second layer.",
    ({ add }) => {
      const arm = planetary(add, 0, 0);
      arm.shaft = arm.id;
      Object.assign(add("gear", 0, 0, 16), { shaft: arm.id, layer: 2 });
      add("gear", 0, 260, 88).layer = 2;
      return { selected: arm.id };
    },
  ],
  overdrive: [
    "Fixed sun",
    "The ring drives the planets around a stationary sun. Compare ring and carrier speeds.",
    ({ add }) => ({ selected: planetary(add, 0, 0, 1, "sun", 30, 18).id }),
  ],
  reverseStage: [
    "Fixed carrier",
    "The planet centres stay still. Compare the directions of the sun and the annulus.",
    ({ add }) => ({ selected: planetary(add, 0, 0, 1, "carrier").annulus }),
  ],
  satellite: [
    "Orbiting shaft",
    "The outer pulley rides on the crank. Its own motor spins the blue hand independently of the orbit.",
    ({ add }) => {
      const hub = add("pulley", 0, 0, 60, 12);
      const rider = add("pulley", 235, 0, 28, -36);
      Object.assign(rider, {
        arm: hub.id,
        reach: 235,
        phase: 0,
        hand: 95,
        color: "#70caff",
        layer: 2,
      });
      return { selected: rider.id };
    },
  ],
  rewind: [
    "Spring return",
    "A wound spring pulls a free flywheel. Enable its motor or change inertia to compare the response.",
    ({ add, link, tip }) => {
      const drum = add("pulley", 0, 0, 64);
      drum.inertia = 0.13;
      const spring = link(
        "spring",
        tip(drum, -Math.PI / 2, 0.85),
        add("pin", 380, 0),
      );
      Object.assign(spring, { length: 220, stiffness: 55 });
      return { selected: drum.id, physics: true, drag: 0.12 };
    },
  ],
  flywheel: [
    "Flywheel race",
    "Same torque, different inertia. Pin one wheel in Measurements and select the other to compare their acceleration.",
    ({ add }) => {
      const light = add("pulley", -140, 0, 44, 90),
        heavy = add("pulley", 140, 0, 44, 90);
      light.torque = heavy.torque = 0.6;
      light.inertia = 0.05;
      heavy.inertia = 0.5;
      return { selected: heavy.id, physics: true, drag: 0.02 };
    },
  ],
  brake: [
    "Overloaded motor",
    "A 3:1 reduction drives a 4 N·m load. Increase the motor torque above 1.33 N·m to start moving.",
    ({ add }) => {
      add("gear", -100, 0, 20, 60).torque = 1;
      add("gear", 100, 0, 60).load = 4;
      return { selected: 2, physics: true };
    },
  ],
  cradle: [
    "Newton's cradle",
    "Five equal masses collide. Compare the transfer with lower restitution, or switch collisions off.",
    ({ add, link }) => {
      for (let i = 0; i < 5; i++) {
        const x = i * 60;
        const bob = add("mass", x - (i ? 0 : 180), i ? 300 : 240);
        bob.size = 30;
        link("bar", add("pin", x, 0), bob);
      }
      return {
        selected: 13,
        gravity: 9.81,
        physics: true,
        collisions: true,
        restitution: 1,
        drag: 0,
      };
    },
  ],
};

export function sizeStage(parts, carrier, sunTeeth, planetTeeth) {
  const planets = parts.filter((p) => p.planet && p.arm === carrier.id);
  const count = planets.length;
  const ringTeeth = sunTeeth + planetTeeth * 2;
  const reach = 2.5 * (sunTeeth + planetTeeth);
  if (
    !Number.isInteger(sunTeeth) ||
    !Number.isInteger(planetTeeth) ||
    Math.min(sunTeeth, planetTeeth) < 8 ||
    ringTeeth > 200
  )
    return "Use at least 8 teeth and a ring of at most 200 teeth.";
  if ((sunTeeth + ringTeeth) % count)
    return "Sun + ring teeth must be divisible by " + count + ".";
  if (reach * Math.sin(Math.PI / count) < planetTeeth * 2.5)
    return "The planets would overlap.";
  const sun = parts.find((p) => p.id === carrier.sun),
    ring = parts.find((p) => p.id === carrier.annulus);
  sun.teeth = sunTeeth;
  ring.teeth = ringTeeth;
  carrier.teeth = sunTeeth + planetTeeth;
  for (const p of planets) {
    p.teeth = planetTeeth;
    const theta = carrier.angle + p.phase;
    p.angle =
      (theta +
        ((theta - sun.angle) * sunTeeth) / planetTeeth +
        Math.PI / planetTeeth) %
      (2 * Math.PI);
  }
  ring.angle =
    (carrier.angle + (sunTeeth / ringTeeth) * (carrier.angle - sun.angle)) %
    (2 * Math.PI);
  for (const p of parts)
    if (
      p.arm === carrier.id &&
      (p.planet || planets.some((q) => q.shaft && q.shaft === p.shaft))
    )
      p.reach = reach;
}
