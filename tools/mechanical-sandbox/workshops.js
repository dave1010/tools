// Keep each experiment with its builder. The optional bounds include the
// moving parts' travel beyond the starting pose, in millimetres.
const turn = 2 * Math.PI;
export const workshops = {};
export const builders = new Map();
export const bounds = {};

function group(title) {
  const rows = (workshops[title] = []);
  return (id, label, tip, build, travel) => {
    rows.push([id, label, tip]);
    builders.set(id, build);
    if (travel) bounds[id] = travel;
  };
}

const gears = group("Gear puzzles");
gears(
  "octagon",
  "Gear octagon",
  "Follow both paths to the bottom gear. Do they agree on its direction? Delete one side gear and check again.",
  ({ add }) => {
    const r = 60 / Math.sin(turn / 16);
    for (let i = 0; i < 8; i++) {
      const a = (i * turn) / 8;
      add("gear", r * Math.sin(a), -r * Math.cos(a), 24, i ? 0 : 24);
    }
    return { selected: 5 };
  },
);
gears(
  "crown",
  "Six-speed crown",
  "Each satellite touches the same driver. Find the fastest one and compare its torque with the slowest.",
  ({ add }) => {
    add("gear", 0, 0, 48, 24);
    [12, 16, 20, 24, 32, 36].forEach((teeth, i) => {
      const a = (i * turn) / 6;
      const r = (48 + teeth) * 2.5;
      add("gear", r * Math.cos(a), r * Math.sin(a), teeth);
    });
    return { selected: 2 };
  },
);
gears(
  "tree",
  "Gear tree",
  "Compare all four leaves. Which pairs have the same speed even though they sit on different branches?",
  ({ add }) => {
    add("gear", 0, 0, 40, 18);
    for (const side of [-1, 1]) {
      add("gear", side * 160, 0, 24);
      add("gear", side * 160, -100, 16);
      add("gear", side * 160, 140, 32);
    }
    return { selected: 3 };
  },
);
gears(
  "staircase",
  "Gear staircase",
  "The first and last gears are equal. Predict how the steps between them affect the output speed.",
  ({ add }) => {
    let x = 0,
      y = 0,
      previous = 0;
    for (const [i, size] of [28, 16, 36, 24, 12, 28].entries()) {
      const spacing = 2.5 * (previous + size);
      if (i % 2) x += spacing;
      else if (i) y += spacing;
      add("gear", x, y, size, i ? 0 : 32);
      previous = size;
    }
    return { selected: 6 };
  },
);
gears(
  "idler",
  "Idler comparison",
  "Both rows start at 40 RPM. Compare the right wheels to see what inserting one idler changes.",
  ({ add }) => {
    for (const y of [-125, 125]) {
      add("gear", -120, y, 20, 40);
      if (y > 0) add("gear", -25, y, 18);
      add("gear", y > 0 ? 120 : 30, y, 40);
    }
    return { selected: 5 };
  },
);
gears(
  "reducer",
  "Ten to one",
  "Watch the 10-tooth motor drive a 100-tooth wheel. Compare speed and ideal torque on each side.",
  ({ add }) => {
    add("gear", -275, 0, 10, 100);
    add("gear", 0, 0, 100);
    return { selected: 2 };
  },
);

const belts = group("Belt drives");
belts(
  "triangle",
  "Belt triangle",
  "Three belts close a loop. Delete one belt to see whether the other two keep every pulley turning.",
  ({ add, link }) => {
    const a = add("pulley", 0, -165, 20, 60);
    const b = add("pulley", -190, 120, 36);
    const c = add("pulley", 190, 120, 48);
    link("belt", a, b);
    link("belt", b, c);
    link("belt", c, a);
    return { selected: c.id };
  },
);
belts(
  "split",
  "Split transmission",
  "A central pulley feeds four corners. Double the motor speed and check the smallest output.",
  ({ add, link }) => {
    const hub = add("pulley", 0, 0, 28, 30);
    for (const [x, y, size] of [
      [-240, -165, 14],
      [240, -165, 21],
      [240, 165, 42],
      [-240, 165, 56],
    ])
      link("belt", hub, add("pulley", x, y, size));
    return { selected: 2 };
  },
);
belts(
  "reverser",
  "Reversing shafts",
  "The centre gears reverse direction. Follow the belts to see which output turns clockwise.",
  ({ add, link }) => {
    for (const side of [-1, 1]) {
      const drive = add("gear", side * 70, 0, 28, side < 0 ? 42 : 0);
      link("belt", drive, add("pulley", side * 320, 0, 40));
    }
    return { selected: 5 };
  },
);
belts(
  "lanes",
  "Belt versus mesh",
  "Both pairs have a 2:1 size ratio. Compare the signs of the two output speeds.",
  ({ add, link }) => {
    const a = add("pulley", -170, -125, 20, 50);
    link("belt", a, add("pulley", 120, -125, 40));
    add("gear", -30, 125, 20, 50);
    add("gear", 120, 125, 40);
    return { selected: 5 };
  },
);
belts(
  "mill",
  "Belt-driven mill",
  "A small motor turns a large crank. Count motor revolutions between two visits to the right end of the stroke.",
  ({ add, link, tip }) => {
    const motor = add("pulley", -285, 0, 16, 96);
    const crank = add("pulley", 0, 0, 48);
    link("belt", motor, crank);
    const ram = add("slider", 330, 0);
    link("bar", tip(crank, 0, 0.75), ram);
    return { selected: ram.id };
  },
);

const cranks = group("Cranks & presses");
// Intersect a rod of fixed length with a horizontal or vertical guide.
function piston({ add, link }, end, axis, length, vertical = false, side = 1) {
  const cross = axis - (vertical ? end.x : end.y);
  const pos =
    (vertical ? end.y : end.x) + side * Math.sqrt(length ** 2 - cross ** 2);
  const slide = add("slider", vertical ? axis : pos, vertical ? pos : axis);
  slide.vertical = vertical;
  link("bar", end, slide);
  return slide;
}

cranks(
  "offset",
  "Offset quick return",
  "The guide sits above the shaft. Compare the time between speed minima on the outward and return strokes.",
  (kit) => {
    const end = kit.tip(kit.add("pulley", 0, 0, 40, 24), 0, 0.85);
    return { selected: piston(kit, end, -145, 260).id };
  },
);
cranks(
  "throws",
  "Twin strokes",
  "Two pins on the same crank have different radii. Measure each stroke and compare their ratio.",
  (kit) => {
    const hub = kit.add("pulley", 0, 0, 44, 30);
    piston(kit, kit.tip(hub, 0, 0.3), -90, 330);
    return { selected: piston(kit, kit.tip(hub, 0, 0.9), 90, 330).id };
  },
);
cranks(
  "elbow",
  "Right-angle pump",
  "A single pin drives perpendicular sliders. Pause when one reaches the end of its stroke and inspect the other.",
  (kit) => {
    const end = kit.tip(kit.add("pulley", 0, 0, 36, 30), turn / 8, 0.8);
    piston(kit, end, 0, 290);
    return { selected: piston(kit, end, 0, 290, true).id };
  },
  [0, 0, 385, 385],
);
cranks(
  "shuttle",
  "Double-ended shuttle",
  "Both rods share a pin. Watch the gap between the two carriages change as they travel together.",
  (kit) => {
    const end = kit.tip(kit.add("pulley", 0, 0, 40, 36), turn / 4, 0.9);
    piston(kit, end, 0, 270, false, -1);
    return { selected: piston(kit, end, 0, 270).id };
  },
);
cranks(
  "triplex",
  "Triplex pump",
  "Three cranks are spaced 120° apart. Slow the motor and count the upward strokes in one revolution.",
  (kit) => {
    const drive = kit.add("pulley", -175, 0, 26, 25);
    let last = drive;
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 175;
      const hub = i ? kit.add("pulley", x, 0, 26) : drive;
      if (i) kit.link("belt", last, hub);
      piston(kit, kit.tip(hub, (i * turn) / 3, 0.85), x, 245, true, -1);
      last = hub;
    }
    return { selected: drive.id };
  },
);
cranks(
  "scissors",
  "Scissor jack",
  "Watch the top and bottom joints spread as the slider approaches the fixed pin. Where is the lift fastest?",
  (kit) => {
    const { add, link, tip } = kit;
    const crank = add("pulley", -320, 0, 36, 18);
    const slide = piston(kit, tip(crank, 0, 0.85), 0, 310);
    const pivot = add("pin", 320, 0);
    const x = (slide.x + pivot.x) / 2;
    const y = Math.sqrt(225 ** 2 - (pivot.x - x) ** 2);
    let selected;
    for (const sign of [-1, 1]) {
      const joint = add("mass", x, sign * y);
      link("bar", slide, joint);
      link("bar", pivot, joint);
      if (sign === -1) selected = joint.id;
    }
    return { selected };
  },
);
cranks(
  "tandem",
  "Tandem compressor",
  "The second piston is connected directly to the first. Compare their speed graphs, then reverse the motor.",
  (kit) => {
    const end = kit.tip(kit.add("pulley", 0, 0, 40, 32), 0, 0.8);
    const a = piston(kit, end, 0, 270);
    return { selected: piston(kit, a, 0, 350).id };
  },
);

const pens = group("Pen paths");
// The two rod lengths are set by the pen's initial position. The cranks
// can reach every phase without stretching the rods.
function plotter(left, right, phase, linked = false) {
  return ({ add, link, tip }) => {
    const a = add("pulley", -180, -110, 36, left);
    const b = add("pulley", 180, -110, 36, linked ? 0 : right);
    if (linked) link("belt", a, b);
    const pen = add("mass", 0, 195);
    link("bar", tip(a, -turn / 4, 0.8), pen);
    link("bar", tip(b, phase, 0.8), pen);
    return { selected: pen.id };
  };
}
for (const [id, title, hint, build] of [
  [
    "compass",
    "Parallel compass",
    "A belt keeps both cranks in phase. Trace the circle made by their common pen.",
    plotter(24, 24, -turn / 4, true),
  ],
  [
    "mirror",
    "Mirror pen",
    "Equal and opposite speeds keep the pen on a vertical line. Change one speed by 2 RPM to break the symmetry.",
    plotter(30, -30, -turn / 4),
  ],
  [
    "weave",
    "Five over two",
    "The left crank makes five turns while the right makes two. Does the pen retrace the path after four seconds?",
    plotter(75, 30, -turn / 4),
  ],
  [
    "shamrock",
    "Counterspin weave",
    "Follow the crossings. Reverse the faster motor to compare the trace with both cranks turning together.",
    plotter(45, -60, -turn / 4),
  ],
  [
    "phase",
    "Quarter turn offset",
    "The shafts run at equal speed but one pin leads by 90°. Compare the trace with Parallel compass.",
    plotter(24, 24, 0),
  ],
])
  pens(id, title, hint, build, [-300, -220, 300, 420]);

const swings = group("Pendulum lab");
function bob({ add, link }, pivot, length, angle) {
  const p = add(
    "mass",
    pivot.x + length * Math.sin(angle),
    pivot.y + length * Math.cos(angle),
  );
  link("bar", pivot, p);
  return p;
}
for (const [id, title, hint, lengths, angles, masses] of [
  [
    "period",
    "Length race",
    "The long rod is four times the length. Count how many short swings fit into a long one.",
    [100, 400],
    [0.36, 0.36],
    [1, 1],
  ],
  [
    "massTest",
    "Heavy versus light",
    "One bob has ten times the mass. Compare their periods, then shorten just one rod.",
    [270, 270],
    [0.6, 0.6],
    [1, 10],
  ],
  [
    "amplitude",
    "Wide swing",
    "The rods match. Watch the wider swing fall behind the small one as the cycles accumulate.",
    [260, 260],
    [0.2, 1.25],
    [1, 1],
  ],
]) {
  swings(
    id,
    title,
    hint,
    (kit) => {
      for (let i = 0; i < 2; i++) {
        const pivot = kit.add("pin", i * 400, 0);
        bob(kit, pivot, lengths[i], angles[i]).mass = masses[i];
      }
      return { gravity: 9.81, drag: 0.01, selected: 5 };
    },
    [
      -lengths[0] * Math.sin(angles[0]) - 30,
      -30,
      430 + lengths[1] * Math.sin(angles[1]),
      lengths[1] + 30,
    ],
  );
}
swings(
  "relay",
  "Swing relay",
  "A spring links each pair of neighbours. Time how long it takes the far end to respond to the first swing.",
  (kit) => {
    let previous;
    for (let i = 0; i < 5; i++) {
      const p = bob(kit, kit.add("pin", i * 200, 0), 245, i ? 0 : -0.45);
      if (previous) spring(kit, previous, p, 12, 200);
      previous = p;
    }
    return { gravity: 9.81, drag: 0.025, selected: previous.id };
  },
  [-150, -30, 950, 285],
);
swings(
  "rope",
  "Hanging chain",
  "Five links fall from a diagonal. Compare the tip trace with the path of the first joint.",
  (kit) => {
    let p = kit.add("pin", 0, 0);
    for (let i = 0; i < 5; i++) p = bob(kit, p, 85, 1);
    return { gravity: 9.81, drag: 0.05, selected: p.id };
  },
  [-420, -30, 420, 460],
);
swings(
  "seesaw",
  "Orbiting twins",
  "The two pivots ride opposite sides of one wheel. Slow the motor and see how closely the bobs follow their pivots.",
  (kit) => {
    const hub = kit.add("pulley", 0, 0, 52, 30);
    bob(kit, kit.tip(hub, 0, 0.85), 200, 0);
    const p = bob(kit, kit.tip(hub, turn / 2, 0.85), 200, 0);
    return { gravity: 9.81, drag: 0.45, selected: p.id };
  },
  [-350, -160, 350, 350],
);

const springs = group("Elastic systems");
function spring({ link }, a, b, stiffness, length) {
  Object.assign(link("spring", a, b), { stiffness, length });
}
springs(
  "parallel",
  "Parallel springs",
  "Both carriages have the same mass. Compare one spring with two pulling together. Which carriage cycles faster?",
  (kit) => {
    const a = kit.add("slider", 60, -115);
    const b = kit.add("slider", 60, 115);
    spring(kit, kit.add("pin", -280, -115), a, 40, 280);
    spring(kit, kit.add("pin", -280, 115), b, 40, 280);
    spring(kit, kit.add("pin", 280, 115), b, 40, 280);
    return { drag: 0.04, selected: b.id };
  },
);
springs(
  "absorber",
  "Tuned absorber",
  "A crank drives a sprung carriage. The small second mass is tuned to the motor frequency. Change its mass and watch the first carriage.",
  (kit) => {
    const drive = kit.add("pulley", -350, 0, 24, 60);
    const a = kit.add("slider", 0, 0);
    const b = kit.add("slider", 350, 0);
    b.mass = 0.5;
    spring(kit, kit.tip(drive, 0, 0.5), a, 40, 350);
    spring(kit, a, b, b.mass * turn ** 2, 350);
    return { drag: 0.25, selected: a.id };
  },
);
springs(
  "pluck",
  "Plucked string",
  "A stretched row of springs is lifted off centre. Watch the two pulses reach the ends at different times.",
  (kit) => {
    let last = kit.add("pin", 0, 0);
    let selected;
    for (let i = 1; i <= 12; i++) {
      const p = kit.add(i === 12 ? "pin" : "mass", 80 * i, i === 4 ? -100 : 0);
      spring(kit, last, p, 340, 50);
      if (i === 4) selected = p.id;
      last = p;
    }
    return { drag: 0.05, selected };
  },
  [-30, -150, 990, 150],
);
springs(
  "lattice",
  "Elastic mesh",
  "Four corner pins hold a grid under tension. Pull the centre joint sideways and follow the disturbance along the edges.",
  (kit) => {
    const grid = [];
    let selected;
    for (let y = 0; y < 5; y++) {
      const row = [];
      for (let x = 0; x < 5; x++) {
        const fixed = (x === 0 || x === 4) && (y === 0 || y === 4);
        const p = kit.add(fixed ? "pin" : "mass", x * 120, y * 120);
        if (x === 2 && y === 2) {
          p.x += 64;
          selected = p.id;
        }
        if (x) spring(kit, row[x - 1], p, 90, 100);
        if (y) spring(kit, grid[y - 1][x], p, 90, 100);
        row.push(p);
      }
      grid.push(row);
    }
    return { drag: 0.18, selected };
  },
  [-65, -65, 545, 545],
);
springs(
  "bungee",
  "Elastic pendulum",
  "A spring takes the place of a rigid rod. Watch vertical bouncing trade places with sideways swinging.",
  (kit) => {
    const bob = kit.add("mass", 100, 440);
    spring(kit, kit.add("pin", 0, 0), bob, 120, 245);
    return { gravity: 9.81, drag: 0.04, selected: bob.id };
  },
  [-320, -30, 320, 490],
);
springs(
  "isolator",
  "Two-stage suspension",
  "Two loads hang in series. Compare the upper and lower spring tensions after increasing damping and letting the loads settle.",
  (kit) => {
    const a = kit.add("slider", 0, 260);
    const b = kit.add("slider", 0, 620);
    a.vertical = b.vertical = true;
    spring(kit, kit.add("pin", 0, 0), a, 160, 175);
    spring(kit, a, b, 110, 210);
    return { gravity: 9.81, drag: 0.45, selected: b.id };
  },
);
