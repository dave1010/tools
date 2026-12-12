// A cellular sandbox. Distances are in cells, time in simulation ticks.
export const W = 224,
  H = 136,
  N = W * H;
export const AIR = 0,
  SAND = 1,
  WATER = 2,
  STONE = 3,
  WOOD = 4,
  SEED = 5,
  LEAF = 6,
  FLOWER = 7,
  OIL = 8,
  FIRE = 9,
  STEAM = 10,
  LAVA = 11,
  GLASS = 12,
  ICE = 13,
  SPRING = 14,
  DRAIN = 15,
  HEATER = 16,
  CHILLER = 17,
  WELL = 18,
  PUSH = 19;
export const names = [
  "Erase",
  "Sand",
  "Water",
  "Rock",
  "Wood",
  "Seed",
  "Leaf",
  "Bloom",
  "Oil",
  "Fire",
  "Steam",
  "Lava",
  "Glass",
  "Ice",
  "Spring",
  "Drain",
  "Heater",
  "Cooler",
  "Attract",
  "Repel",
];
export const colors = [
  "#101d36",
  "#f4b65d",
  "#1687f4",
  "#4d5477",
  "#9b563d",
  "#b0eb56",
  "#26b78a",
  "#ff7ab0",
  "#ab7cde",
  "#ffab18",
  "#c0e5f3",
  "#fb4e17",
  "#49daca",
  "#b8f8ff",
  "#438cfd",
  "#d35eb3",
  "#ff6163",
  "#5ee3f4",
  "#7e66ff",
  "#ffca5f",
];
const density = [
  0, 5, 3, 99, 99, 4, 99, 99, 2, 1, 1, 4, 99, 2.5, 99, 99, 99, 99, 99, 99,
];
const dirs = [1, W, -1, -W];
const canBurn = [WOOD, SEED, LEAF, FLOWER, OIL];
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export class World {
  constructor(seed = 42133) {
    this.seed = seed;
    this.cells = new Uint8Array(N);
    this.age = new Uint16Array(N);
    this.done = new Uint8Array(N);
    this.pullX = new Float32Array(N);
    this.pullY = new Float32Array(N);
    this.dirty = false;
    this.ticks = 0;
    this.gravity = 1;
    this.score = {
      glass: 0,
      steam: 0,
      blooms: 0,
      ice: 0,
      drained: 0,
      burned: 0,
    };
  }
  random() {
    return (this.seed = (this.seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  }
  set(i, t, age = 0) {
    if (t >= WELL || this.cells[i] >= WELL) this.dirty = true;
    this.cells[i] = t;
    this.age[i] = age;
    this.done[i] = 1;
  }
  brush(x, y, r, type, overwrite = false) {
    x = Math.round(x);
    y = Math.round(y);
    for (let j = Math.max(0, y - r); j <= Math.min(H - 1, y + r); j++) {
      for (let k = Math.max(0, x - r); k <= Math.min(W - 1, x + r); k++) {
        const i = j * W + k;
        if ((x - k) ** 2 + (y - j) ** 2 > r * r) continue;
        if (overwrite || !type || !this.cells[i] || type >= SPRING)
          this.set(i, type);
        else if (type === FIRE) this.heat(i);
      }
    }
  }
  heat(i) {
    const t = this.cells[i];
    if (t === WATER) {
      this.set(i, STEAM);
      this.score.steam++;
    } else if (t === ICE) this.set(i, WATER);
    else if (t === SAND) {
      this.set(i, GLASS);
      this.score.glass++;
    } else if (canBurn.includes(t)) {
      this.set(i, FIRE);
      this.score.burned++;
    }
  }
  // Superpose small radial fields and let each cell sample the local vector.
  fields() {
    this.pullX.fill(0);
    this.pullY.fill(0);
    // Aggregate nearby painted cells to keep large strokes cheap.
    const nodes = new Map();
    for (let i = 0; i < N; i++)
      if (this.cells[i] >= WELL) {
        const x = i % W,
          y = (i / W) | 0;
        const k = (x >> 3) + (y >> 3) * W;
        const node = nodes.get(k) || { x, y, weight: 0 };
        node.weight += this.cells[i] === WELL ? 1 : -1;
        nodes.set(k, node);
      }
    for (const { x, y, weight } of nodes.values()) {
      for (let j = Math.max(0, y - 28); j <= Math.min(y + 28, H - 1); j++) {
        for (let k = Math.max(0, x - 28); k <= Math.min(x + 28, W - 1); k++) {
          const dx = x - k,
            dy = y - j,
            r = Math.hypot(dx, dy);
          if (!r || r > 28) continue;
          const force = ((1 - r / 28) * clamp(weight, -4, 4) * 3) / r;
          this.pullX[k + j * W] += dx * force;
          this.pullY[k + j * W] += dy * force;
        }
      }
    }
    this.dirty = false;
  }
  move(i, to) {
    if (to < 0 || to >= N || Math.abs((i % W) - (to % W)) > 1) return false;
    const t = this.cells[i],
      d = this.cells[to];
    if (d === DRAIN) {
      this.set(i, AIR);
      this.score.drained++;
      return true;
    }
    if (
      d &&
      (density[t] <= density[d] || this.done[to] || t === STEAM || t === FIRE)
    )
      return false;
    const age = this.age[i];
    this.set(i, d, this.age[to]);
    this.set(to, t, age);
    return true;
  }
  react(i, j) {
    const a = this.cells[i],
      b = this.cells[j];
    if ((a === LAVA || a === FIRE) && (b === WATER || b === ICE)) {
      this.heat(j);
      this.set(i, a === LAVA ? STONE : AIR);
    } else if (a === HEATER || a === FIRE || a === LAVA) {
      if (a !== FIRE || this.random() < 0.55) this.heat(j);
    } else if (a === CHILLER) {
      if (b === WATER) {
        this.set(j, ICE);
        this.score.ice++;
      }
      if (b === STEAM) this.set(j, WATER);
      if (b === LAVA) this.set(j, STONE);
      if (b === FIRE) this.set(j, AIR);
    } else if (a === SEED && b === WATER) {
      this.set(i, LEAF, 1);
      this.set(j, LEAF, 1);
    } else if (a === SPRING && !b && this.random() < 0.3) this.set(j, WATER);
  }
  step() {
    this.ticks++;
    this.done.fill(0);
    if (this.dirty) this.fields();
    const forward = this.random() < 0.5;
    for (let n = 0; n < N; n++) {
      const i = forward ? n : N - 1 - n;
      const t = this.cells[i];
      if (
        !t ||
        this.done[i] ||
        t === STONE ||
        t === GLASS ||
        t === WOOD ||
        t === FLOWER ||
        t === DRAIN ||
        t >= WELL
      )
        continue;
      if (t === LEAF && this.age[i] >= 3) continue;
      const age = ++this.age[i];
      if (t === LEAF) {
        if (age === 3) {
          // A newly germinated shoot grows upwards, branches, then flowers.
          const up = dirs[(this.gravity + 2) % 4],
            side = dirs[(this.gravity + 1) % 4];
          for (let branch = 0; branch < 2; branch++) {
            if (branch && this.random() > 0.24) break;
            const j = i + up + side * (Math.floor(this.random() * 3) - 1);
            if (
              j < 0 ||
              j >= N ||
              Math.abs((i % W) - (j % W)) > 1 ||
              ![AIR, WATER].includes(this.cells[j])
            )
              continue;
            if (this.random() < 0.19) {
              this.set(j, FLOWER);
              this.score.blooms++;
            } else this.set(j, LEAF, 1);
          }
        }
        continue;
      }
      if (t === STEAM && age > 95 && this.random() < 0.06) {
        this.set(i, WATER);
        continue;
      }
      if (t === FIRE && age > 6 && this.random() < 0.13) {
        this.set(i, AIR);
        continue;
      }
      if (
        t === HEATER ||
        t === CHILLER ||
        t === LAVA ||
        t === FIRE ||
        t === SEED ||
        t === SPRING
      ) {
        const j = i + dirs[(this.random() * 4) | 0];
        if (j >= 0 && j < N && Math.abs((i % W) - (j % W)) <= 1)
          this.react(i, j);
        if (this.cells[i] !== t || t >= SPRING) continue;
      }
      if (t === LAVA && this.random() < 0.73) continue;
      let dx =
        (this.gravity === 0 ? 1 : this.gravity === 2 ? -1 : 0) + this.pullX[i];
      let dy =
        (this.gravity === 1 ? 1 : this.gravity === 3 ? -1 : 0) + this.pullY[i];
      let fall = dirs[this.gravity],
        bias = 0;
      if (this.pullX[i] || this.pullY[i]) {
        const horizontal = Math.abs(dx) > Math.abs(dy);
        fall = horizontal ? Math.sign(dx) : W * Math.sign(dy);
        bias = clamp((horizontal ? dy : dx) * 0.2, -0.49, 0.49);
      }
      const gas = t === STEAM || t === FIRE;
      if (gas) fall = -fall;
      const side =
        (Math.abs(fall) === 1 ? W : 1) * (this.random() < 0.5 + bias ? 1 : -1);
      if (gas && this.random() < 0.32 && this.move(i, i + side)) continue;
      if (
        this.move(i, i + fall) ||
        this.move(i, i + fall + side) ||
        this.move(i, i + fall - side)
      )
        continue;
      if (t === WATER || t === OIL || gas || t === LAVA) {
        if (!this.move(i, i + side)) this.move(i, i - side);
      }
    }
  }
  snapshot() {
    return {
      version: 1,
      seed: this.seed,
      gravity: this.gravity,
      ticks: this.ticks,
      score: { ...this.score },
      cells: this.cells.slice(),
      age: this.age.slice(),
    };
  }
  restore(s) {
    if (
      s.version !== 1 ||
      s.cells?.length !== N ||
      s.age?.length !== N ||
      !s.cells.every(
        (v) => Number.isInteger(v) && v >= 0 && v < names.length,
      ) ||
      !s.age.every((v) => Number.isInteger(v) && v >= 0 && v <= 65535) ||
      ![0, 1, 2, 3].includes(s.gravity) ||
      ![
        s.seed,
        s.ticks,
        ...Object.keys(this.score).map((k) => s.score?.[k]),
      ].every((v) => Number.isSafeInteger(v) && v >= 0)
    )
      throw Error("Invalid world");
    this.cells.set(s.cells);
    this.age.set(s.age);
    this.gravity = s.gravity;
    this.ticks = s.ticks;
    this.seed = s.seed;
    this.score = { ...s.score };
    this.dirty = true;
  }
}
