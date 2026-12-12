import {
  World,
  W,
  H,
  SAND,
  WATER,
  STONE,
  WOOD,
  SEED,
  LEAF,
  FLOWER,
  OIL,
  STEAM,
  LAVA,
  GLASS,
  ICE,
  SPRING,
  DRAIN,
  HEATER,
  CHILLER,
  WELL,
  PUSH,
  FIRE,
} from "./engine.js";
export const scenes = [
  {
    name: "The floating gardens",
    goal: "Grow 30 flowers",
    tip: "Scatter seeds into pools of water.",
    key: "blooms",
    target: 30,
    brush: SEED,
  },
  {
    name: "Glassworks",
    goal: "Fuse 185 grains into glass",
    tip: "Pour sand onto the hot orange rock.",
    key: "glass",
    target: 185,
    brush: SAND,
  },
  {
    name: "Frostfall",
    goal: "Freeze 150 drops",
    tip: "Paint coolers under the falling water.",
    key: "ice",
    target: 150,
    brush: CHILLER,
  },
  {
    name: "Cloud factory",
    goal: "Boil 300 drops",
    tip: "Paint heaters in the water. Watch it rain back.",
    key: "steam",
    target: 300,
    brush: HEATER,
  },
  {
    name: "Violet vortex",
    goal: "Drain 75 particles",
    tip: "Use wells or rotate gravity to reach the pink drains.",
    key: "drained",
    target: 75,
    brush: WELL,
  },
  {
    name: "Firefly parade",
    goal: "Ignite 180 pixels",
    tip: "Touch fire to the hanging wooden vines to start a chain reaction.",
    key: "burned",
    target: 180,
    brush: FIRE,
  },
  {
    name: "Blank canvas",
    tip: "Paint new worlds. Shift-drag or right-click to erase.",
    brush: WATER,
  },
];
export function scene(id) {
  const world = new World();
  const put = (x, y, t) => {
    if (x >= 0 && x < W && y >= 0 && y < H)
      world.set(Math.round(y) * W + Math.round(x), t);
  };
  function line(x, y, x1, y1, t, r = 0) {
    const n = Math.max(Math.abs(x1 - x), Math.abs(y1 - y));
    for (let i = 0; i <= n; i++)
      world.brush(x + ((x1 - x) * i) / n, y + ((y1 - y) * i) / n, r, t, true);
  }
  function box(x, y, w, h, t) {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) put(i, j, t);
  }
  function tree(x, y, size) {
    const height = Math.round(size * 1.75);
    line(x, y, x - 2, y - height, WOOD, 1);
    for (const dir of [-1, 1]) {
      line(x - 1, y - size, x + dir * size * 0.7, y - height + 2, WOOD);
      world.brush(
        x + dir * size * 0.6,
        y - height + 2,
        Math.ceil(size * 0.65),
        LEAF,
        true,
      );
    }
    world.brush(x - 1, y - height - 3, size, LEAF, true);
    for (let i = 0; i < size * 1.8; i++) {
      const px = x + Math.round((world.random() - 0.5) * size * 2),
        py = y - height + Math.round((world.random() - 0.5) * size * 1.5);
      if (world.cells[py * W + px] === LEAF) put(px, py, FLOWER);
    }
  }
  function island(x, y, width, depth) {
    for (let k = -width; k <= width; k++) {
      const high = Math.floor(
        depth *
          Math.sqrt(1 - (k / width) ** 2) *
          (0.86 + world.random() * 0.25),
      );
      for (let j = 0; j <= high; j++) put(x + k, y + j, j < 2 ? LEAF : STONE);
      if (world.random() < 0.25) put(x + k, y - 1, LEAF);
    }
  }
  if (id === 0) {
    for (let x = 0; x < W; x++) {
      const y = Math.round(117 + Math.sin(x / 12) * 5 + Math.sin(x / 4) * 2);
      for (let j = y; j < H; j++) put(x, j, j < y + 3 ? SAND : STONE);
      for (let j = 104; j < y; j++) put(x, j, WATER);
    }
    island(26, 46, 29, 17);
    tree(20, 46, 11);
    island(100, 77, 41, 20);
    tree(92, 77, 12);
    tree(112, 77, 7);
    island(197, 44, 30, 22);
    tree(204, 44, 10);
    for (const [x, y] of [
      [44, 43],
      [177, 41],
      [126, 74],
    ]) {
      box(x - 2, y, 5, 2, SPRING);
      const edge = x < 140 ? x + 12 : x - 12;
      line(x, y + 1, edge, y + 1, WATER, 1);
      box(edge - 1, y + 3, 3, 100 - y, WATER);
    }
    box(3, 114, 4, 2, DRAIN);
    box(215, 112, 5, 2, DRAIN);
  } else if (id === 1) {
    line(0, 43, 68, 89, STONE, 4);
    line(223, 43, 156, 89, STONE, 4);
    box(0, 112, W, 24, STONE);
    box(32, 104, 160, 8, LAVA);
    for (const x of [70, 112, 154]) {
      line(x - 14, 84, x + 14, 84, HEATER, 1);
      box(x - 6, 23, 12, 4, SAND);
    }
    for (let j = 0; j < 19; j++) box(30 + j * 8, 111 - (j % 6), 3, 2, HEATER);
  } else if (id === 2) {
    for (let x = 0; x < W; x++) {
      const y = Math.round(118 + Math.sin(x / 19) * 6);
      for (let j = y; j < H; j++) put(x, j, ICE);
    }
    for (let j = 0; j < 5; j++) {
      const x = 22 + j * 45;
      box(x - 4, 10, 8, 3, SPRING);
      line(x, 13, x, 80, WATER, 1);
      line(x - 17, 68, x + 16, 53, STONE, 1);
    }
    box(5, 114, 10, 1, DRAIN);
    box(205, 110, 10, 1, DRAIN);
  } else if (id === 3) {
    box(0, 96, W, 40, WATER);
    island(25, 66, 28, 18);
    island(202, 66, 28, 18);
    for (const x of [53, 112, 171]) {
      box(x - 6, 104, 12, 5, LAVA);
      box(x - 4, 57, 8, 40, STEAM);
    }
    box(44, 16, 136, 2, GLASS);
    for (let i = 0; i < 5; i++) box(53 + i * 26, 18, 9, 1, CHILLER);
  } else if (id === 4) {
    box(65, 8, 94, 17, SAND);
    box(65, 26, 94, 8, OIL);
    line(45, 29, 84, 72, GLASS, 2);
    line(179, 29, 140, 72, GLASS, 2);
    box(107, 81, 10, 2, PUSH);
    box(0, 44, 5, 89, DRAIN);
    box(W - 5, 44, 5, 89, DRAIN);
    world.brush(52, 110, 3, WELL, true);
    world.brush(172, 110, 3, WELL, true);
  } else if (id === 5) {
    box(0, 114, W, 22, WATER);
    box(0, 106, W, 8, OIL);
    for (let i = 0; i < 7; i++) {
      const x = 16 + i * 32;
      const y = i % 2 ? 49 : 68;
      tree(x, y, 9);
      line(x, y, x, 96, WOOD, 1);
      if (i) line(x - 32, 83, x, 83, WOOD, 1);
    }
  }
  for (let i = 0; i < world.cells.length; i++)
    if (world.cells[i] === LEAF) world.age[i] = 3;
  return world;
}
