import Phaser from "phaser";
import { addModel, Model } from "./Model";
import { fbm, mixColor, random, smoothstep } from "./random";
import {
  BOUNDS, CAMP, CLEARINGS, CreekPoint, creeks, distanceToTrail, FALLS, groundHeight, HALF_SIZE, LAKE, LIFT_BOTTOM, LIFT_TOP, LOOKOUT, Point, slopeAt,
  TARN, waterLevel,
} from "./terrain";
import { addCave, addStructures } from "./structures";
import { ATLAS, Region } from "./textures";

type World3D = Phaser.GameObjects.World3D;

export interface Obstacle extends Point {
  radius: number,
  /** Something low, which doesn't block the view. */
  low?: boolean,
}

/** Moves something that ran into a tree, a rock or a wall back out of it. */
export class Obstacles {
  private readonly cells = new Map<string, Obstacle[]>();

  constructor(obstacles: Obstacle[]) {
    for (const obstacle of obstacles) {
      const reach = obstacle.radius + 1.2;
      for (let x = Math.floor((obstacle.x - reach) / 4); x <= Math.floor((obstacle.x + reach) / 4); x++) {
        for (let z = Math.floor((obstacle.z - reach) / 4); z <= Math.floor((obstacle.z + reach) / 4); z++) {
          const key = `${x},${z}`;
          this.cells.set(key, [...this.cells.get(key) ?? [], obstacle]);
        }
      }
    }
  }

  /** `radius` can be up to 1.2. Returns undefined if nothing is in the way. */
  push(x: number, z: number, radius: number): Point | undefined {
    let moved = false;
    for (const obstacle of this.cells.get(`${Math.floor(x / 4)},${Math.floor(z / 4)}`) ?? []) {
      const away = Math.hypot(x - obstacle.x, z - obstacle.z), closest = obstacle.radius + radius;
      if (obstacle.radius && away < closest && away > 0.001) {
        [x, z] = [obstacle.x + (x - obstacle.x) / away * closest, obstacle.z + (z - obstacle.z) / away * closest];
        moved = true;
      }
    }
    return moved ? { x, z } : undefined;
  }
}

/** What doesn't move in the world, and the water, which moves without going anywhere. */
export interface Landscape {
  obstacles: Obstacle[],
  /** Called with the time in seconds. */
  update(time: number): void,
}

export const FALLS_POOL = creeks.lower[0].level;
export const FALLS_LIP = creeks.upper[creeks.upper.length - 1].level;

export function createLandscape(world: World3D): Landscape {
  addGround(world);
  const flows = addWater(world);
  const spray = addSpray(world);
  const obstacles: Obstacle[] = [];
  addForest(world, obstacles);
  addCamp(world, obstacles);
  addLookout(world, obstacles);
  addCave(world, obstacles);
  addStructures(world, obstacles);
  return {
    obstacles,
    update(time) {
      flows.forEach(flow => flow(time));
      spray(time);
    },
  };
}

const forestDensity = (x: number, z: number) => smoothstep(-0.32, 0.18, fbm(x * 0.028 + 9, z * 0.028 - 4, 3));

function groundColor(x: number, z: number): number {
  const h = groundHeight(x, z);
  const slope = slopeAt(x, z, 2);
  const meadow = mixColor(0x6d8240, 0x7f8f4a, fbm(x * 0.07, z * 0.07) + 0.5);
  let color = mixColor(meadow, 0x51512f, forestDensity(x, z) * 0.75);
  color = mixColor(color, 0x8b8c72, smoothstep(34, 44, h) * 0.35);
  color = mixColor(color, 0x86847f, smoothstep(0.6, 1.05, slope));
  color = mixColor(color, 0xeef2f8, smoothstep(58, 72, h + fbm(x * 0.05, z * 0.05) * 16) * (1 - smoothstep(1.1, 1.8, slope)));
  for (const lake of [LAKE, TARN]) {
    const shore = Math.hypot(x - lake.x, z - lake.z) / lake.radius;
    if (shore < 1.4) {
      color = mixColor(color, 0x9a8b6c, 1 - smoothstep(lake.level + 0.3, lake.level + 0.9, h));
      color = mixColor(color, 0x3d4a40, 1 - smoothstep(lake.level - 1.5, lake.level, h));
    }
  }
  const trail = distanceToTrail(x, z);
  if (trail < 3 && waterLevel(x, z) == -Infinity) {
    color = mixColor(0x9c8259, color, smoothstep(0.7, 2.2, trail));
  }
  return mixColor(color, 0x8f7753, 1 - smoothstep(3, 7, Math.hypot(x - CAMP.x, z - CAMP.z)));
}

function addGround(world: World3D) {
  const CELLS = 18, STEP = 2;
  const size = CELLS * STEP;
  for (let left = -HALF_SIZE; left < HALF_SIZE; left += size) {
    for (let top = -HALF_SIZE; top < HALF_SIZE; top += size) {
      const middle = groundHeight(left + size / 2, top + size / 2);
      const vertices: number[] = [], uvs: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = [];
      for (let row = 0; row <= CELLS; row++) {
        for (let column = 0; column <= CELLS; column++) {
          const x = left + column * STEP, z = top + row * STEP;
          vertices.push(x - left - size / 2, groundHeight(x, z) - middle, z - top - size / 2);
          uvs.push(column / CELLS, row / CELLS);
          const normal = new Phaser.Math.Vector3(groundHeight(x - 1.5, z) - groundHeight(x + 1.5, z), 3, groundHeight(x, z - 1.5) - groundHeight(x, z + 1.5)).normalize();
          normals.push(normal.x, normal.y, normal.z);
          colors.push(groundColor(x, z));
          if (row < CELLS && column < CELLS) {
            const a = row * (CELLS + 1) + column, b = a + 1, c = a + CELLS + 1, d = c + 1;
            indices.push(a, c, b, b, c, d);
          }
        }
      }
      const key = `ground${left},${top}`;
      world.createGeometry(key, vertices, uvs, indices, normals, colors);
      world.addMesh(left + size / 2, middle, top + size / 2, key, "snap-ground").setTextureRepeat(9).setCastShadow(false);
    }
  }
}

function addWater(world: World3D): ((time: number) => void)[] {
  const flows: ((time: number) => void)[] = [];

  for (const [i, lake] of [LAKE, TARN].entries()) {
    const reach = lake.radius * 1.32;
    const water = world.addPlane(lake.x, lake.level, lake.z, reach * 2, reach * 2, "snap-water")
      .setTextureRepeat(reach / 4).setTint(0x4c7383).setReflection(0.45).setCastShadow(false);
    // the smaller lake is higher up, in more wind
    flows.push(time => water.setTextureScroll(Math.sin(time * 0.21) * 0.12, -time * (0.05 + i * 0.03)));
  }

  const addStrip = (key: string, creek: CreekPoint[], speed: number) => {
    const vertices: number[] = [], uvs: number[] = [], indices: number[] = [];
    let along = 0;
    creek.forEach((point, i) => {
      const before = creek[Math.max(0, i - 1)], after = creek[Math.min(creek.length - 1, i + 1)];
      const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
      const side = { x: -(after.z - before.z) / length, z: (after.x - before.x) / length };
      along += i ? Math.hypot(point.x - before.x, point.z - before.z) : 0;
      const reach = point.halfWidth + 1.3;
      vertices.push(point.x - side.x * reach, point.level, point.z - side.z * reach, point.x + side.x * reach, point.level, point.z + side.z * reach);
      uvs.push(0, along / 5, 1, along / 5);
      if (i) {
        const a = i * 2;
        indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
      }
    });
    world.createGeometry(key, vertices, uvs, indices);
    // a repeat other than 1 makes the texture wrap around
    const strip = world.addMesh(0, 0, 0, key, "snap-water").setTextureRepeat(2, 1.0001).setTint(0x7fa3ab).setReflection(0.25)
      .setDoubleSided().setCastShadow(false);
    flows.push(time => strip.setTextureScroll(Math.sin(time * 1.3) * 0.02, -(time * speed / 5) % 1));
  };
  addStrip("creek-upper", creeks.upper, 1.6);
  addStrip("creek-lower", creeks.lower, 1.8);
  addStrip("creek-outflow", creeks.outflow, 1.2);

  // two sheets of falling water, of which the front one falls a little faster
  const drop = FALLS_LIP - FALLS_POOL;
  for (const [i, sheet] of [{ out: 0, width: FALLS.width, speed: 8 }, { out: 0.45, width: FALLS.width * 0.72, speed: 10 }].entries()) {
    const vertices: number[] = [], uvs: number[] = [], indices: number[] = [];
    const ROWS = 12;
    for (let row = 0; row <= ROWS; row++) {
      const t = row / ROWS;
      const half = sheet.width / 2 * (0.75 + 0.3 * t);
      // it shoots over the edge, then falls ever steeper
      const z = FALLS.top + 0.4 + (FALLS.bottom - FALLS.top + 0.6) * Math.sqrt(t) + sheet.out;
      const y = FALLS_LIP + 0.05 - drop * t;
      vertices.push(FALLS.x - half, y, z, FALLS.x + half, y, z);
      uvs.push(0, t, 1, t);
      if (row) {
        const a = row * 2;
        indices.push(a - 2, a, a - 1, a - 1, a, a + 1);
      }
    }
    world.createGeometry(`falls${i}`, vertices, uvs, indices);
    const metres = 7;
    const water = world.addMesh(0, 0, 0, `falls${i}`, "snap-falls").setTextureRepeat(1.0001 + i, drop / metres).setTint(0xf0f6fa)
      .setDoubleSided().setCastShadow(false);
    flows.push(time => water.setTextureScroll(i * 0.31, -(time * sheet.speed / metres) % 1));
  }
  return flows;
}

/** Drops which are thrown up where the waterfall hits the pool, each on its own path over and over. */
function addSpray(world: World3D): (time: number) => void {
  const r = random(77);
  const drops = Array.from({ length: 70 }, () => ({
    mesh: world.addBillboard(0, 0, 0, ATLAS, "foam").setUpright(false).setOrigin(0.5, 0.5).setCastShadow(false),
    x: FALLS.x + (r() - 0.5) * FALLS.width * 1.1, z: FALLS.bottom + 0.6 + r() * 1.2,
    vx: (r() - 0.5) * 2.4, vy: 2 + r() * 3.4, vz: 0.4 + r() * 1.8, offset: r() * 9, size: 0.12 + r() * 0.4,
  }));
  return time => {
    for (const drop of drops) {
      const life = drop.vy / 4.9;
      const t = (time + drop.offset) % life;
      drop.mesh.setPosition(drop.x + drop.vx * t, FALLS_POOL + drop.vy * t - 4.9 * t * t, drop.z + drop.vz * t).setSize(drop.size, drop.size);
    }
  };
}

function addForest(world: World3D, obstacles: Obstacle[]) {
  const conifer = (key: string, height: number, layers: number, spread: number, from: number, color: number) => {
    const model = new Model().tube([0, -0.6, 0], [0, height * 0.75, 0], height * 0.02, height * 0.008, 0x6e5541, "bark", 5);
    for (let i = 0; i < layers; i++) {
      const t = i / layers;
      const tall = height * (1 - from) / layers;
      model.skirt(height * from + tall * i, spread * Math.pow(1 - t, 0.85) + 0.25, tall * 1.9, mixColor(color, 0x9fb070, t * 0.35), 7, i * 1.3);
    }
    return model.create(world, key);
  };
  const kinds = [
    { key: conifer("douglas-fir", 17, 6, 3.3, 0.2, 0x55733f), alpine: false },
    { key: conifer("hemlock", 14, 5, 2.9, 0.12, 0x5f7d48), alpine: false },
    { key: conifer("cedar", 20, 6, 3.7, 0.28, 0x4b6a3c), alpine: false },
    { key: conifer("subalpine-fir", 8, 5, 1.3, 0.06, 0x57755a), alpine: true },
  ];
  new Model().tube([0, -0.5, 0], [0.25, 9, 0], 0.32, 0.08, 0xa79d90).tube([0, 5, 0], [1.4, 6, 0.4], 0.07, 0.03, 0xa79d90)
    .tube([0.1, 6.6, 0], [-1, 7.4, -0.5], 0.06, 0.02, 0xa79d90).create(world, "snag");
  new Model().tube([-2.6, 0.25, 0], [2.6, 0.3, 0.2], 0.34, 0.26, 0x7a6a52).create(world, "log");

  const r = random(2024);
  const place = (minimum: number): Point | undefined => {
    const x = (r() * 2 - 1) * (HALF_SIZE - 4), z = (r() * 2 - 1) * (HALF_SIZE - 4);
    const inClearing = CLEARINGS.some(([place, radius]) => Math.hypot(x - place.x, z - place.z) < radius + minimum);
    // the chairlift has its own clearing, all the way up
    const underLift = Math.abs(x - 82) < 5 + minimum && z < LIFT_BOTTOM.z + 10 && z > LIFT_TOP.z - 10;
    const nearFalls = Math.abs(x - FALLS.x) < 9 && z > -64 && z < -36;
    if (inClearing || underLift || nearFalls || distanceToTrail(x, z) < 1 + minimum || waterLevel(x, z) > -Infinity) {
      return undefined;
    }
    return { x, z };
  };

  for (let i = 0; i < 5200; i++) {
    const spot = place(1.2);
    if (!spot) {
      continue;
    }
    const { x, z } = spot;
    const y = groundHeight(x, z);
    if (slopeAt(x, z) > 1 || y > 74 || y < 0.7 || r() > forestDensity(x, z) * (y > 34 ? 0.3 : 0.62)) {
      continue;
    }
    const kind = y > 34 ? kinds[3] : r() < 0.06 ? undefined : kinds[Math.floor(r() * 3)];
    const scale = 0.65 + r() * 0.65;
    addModel(world, kind?.key ?? "snag", x, y, z).setRotation(0, r() * 6.28, 0).setScale(scale, scale * (0.9 + r() * 0.25), scale)
      .setTint(mixColor(0xd8dcc8, 0xffffff, r())).setDoubleSided();
    if (Math.max(Math.abs(x), Math.abs(z)) < BOUNDS + 5) {
      obstacles.push({ x, z, radius: 0.35 * scale + 0.1 });
    }
  }

  for (let i = 0; i < 620; i++) {
    const spot = place(0.6);
    if (spot) {
      const size = 0.25 + Math.pow(r(), 3) * 2.2;
      world.addMesh(spot.x, groundHeight(spot.x, spot.z) + size * 0.2, spot.z, "sphere6flat", ATLAS, "rock")
        .setSize(size * (1.6 + r()), size * (1.1 + r() * 0.7), size * (1.6 + r())).setRotation(r(), r() * 6, r() * 0.5).setTint(mixColor(0x8d8a84, 0xaeb0a0, r()));
      if (size > 0.6) {
        obstacles.push({ x: spot.x, z: spot.z, radius: size * 0.95 });
      }
    }
  }
  // wet rocks around the pool of the waterfall
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const x = FALLS.x + side * (FALLS.width * 0.55 + r() * 5), z = FALLS.bottom + 1 + r() * 9;
    const size = 0.6 + r() * 1.3;
    world.addMesh(x, groundHeight(x, z) + size * 0.2, z, "sphere6flat", ATLAS, "rock").setSize(size * 1.8, size * 1.4, size * 1.7).setRotation(r(), r() * 6, 0).setTint(0x6b6f6c);
  }

  for (let i = 0; i < 30; i++) {
    const spot = place(3);
    if (spot && slopeAt(spot.x, spot.z) < 0.35 && forestDensity(spot.x, spot.z) > 0.4 && Math.abs(spot.x) < BOUNDS) {
      addModel(world, "log", spot.x, groundHeight(spot.x, spot.z), spot.z).setRotation(0, r() * 6, 0);
    }
  }

  for (let i = 0; i < 9000; i++) {
    const spot = place(0.3);
    if (!spot || Math.max(Math.abs(spot.x), Math.abs(spot.z)) > BOUNDS + 8) {
      continue;
    }
    const { x, z } = spot;
    const y = groundHeight(x, z), shade = forestDensity(x, z);
    if (y > 60 || y < 0.6 || slopeAt(x, z) > 0.8) {
      continue;
    }
    const kind: Region = r() < shade * 0.9 && y < 34 ? "fern" : r() < (y > 34 ? 0.3 : 0.1) ? "flowers" : "grass";
    const tall = (kind == "fern" ? 0.55 : 0.4) + r() * 0.4;
    world.addBillboard(x, y - 0.05, z, ATLAS, kind).setSize(tall * 1.5, tall).setTint(mixColor(0xc4ccb0, 0xffffff, r()));
  }
}

function addCamp(world: World3D, obstacles: Obstacle[]) {
  const { x, z } = CAMP;
  const y = groundHeight(x, z);
  const CLOTH = 0xd9803a, SHADE = 0xb5642b;
  new Model()
    .quad([-1.3, 0, 1.5], [-1.3, 0, -1.5], [0, 1.55, -1.5], [0, 1.55, 1.5], CLOTH, "canvas")
    .quad([1.3, 0, -1.5], [1.3, 0, 1.5], [0, 1.55, 1.5], [0, 1.55, -1.5], CLOTH, "canvas")
    .quad([1.3, 0, -1.5], [-1.3, 0, -1.5], [0, 1.55, -1.5], [0, 1.55, -1.5], SHADE, "canvas")
    // the front is half open, and dark inside
    .quad([-1.3, 0, 1.5], [-0.35, 0, 1.5], [0, 1.55, 1.5], [0, 1.55, 1.5], SHADE, "canvas")
    .quad([-0.35, 0, 1.45], [1.3, 0, 1.45], [0, 1.55, 1.45], [0, 1.55, 1.45], 0x2a2220)
    .create(world, "tent");
  addModel(world, "tent", x - 3.4, y, z - 2.6).setRotation(0, 0.9, 0).setDoubleSided();
  obstacles.push({ x: x - 3.4, z: z - 2.6, radius: 1.5 });

  const r = random(8);
  for (let i = 0; i < 9; i++) {
    const angle = i / 9 * Math.PI * 2;
    world.addMesh(x + Math.cos(angle) * 0.75, y + 0.08, z + Math.sin(angle) * 0.75, "sphere6flat", ATLAS, "rock").setSize(0.42, 0.34, 0.36).setRotation(r(), r() * 6, r()).setTint(0x8a8781);
  }
  new Model().tube([-0.45, 0.08, -0.1], [0.4, 0.3, 0.12], 0.08, 0.06, 0x57432f).tube([0.4, 0.08, -0.25], [-0.3, 0.32, 0.2], 0.08, 0.06, 0x4a3828)
    .tube([0.05, 0.08, 0.45], [0, 0.34, -0.3], 0.07, 0.06, 0x57432f).create(world, "firewood");
  addModel(world, "firewood", x, y, z);
  addModel(world, "log", x + 1.2, y - 0.02, z + 2.2).setRotation(0, 0.35, 0).setScale(0.55, 0.9, 0.9);
  obstacles.push({ x, z, radius: 0.8 }, { x: x + 1.2, z: z + 2.2, radius: 0.7 });

  // a small pier, for the view over the lake
  const pier = new Model();
  for (let i = 0; i < 9; i++) {
    pier.box([0, 0.5, i * 0.95], [1.6, 0.09, 0.86], 0xa38a66, "planks");
  }
  for (const side of [-0.7, 0.7]) {
    pier.tube([side, -2.5, 7.4], [side, 0.95, 7.4], 0.09, 0.09, 0x7d6a50).tube([side, -2.5, 3.6], [side, 0.5, 3.6], 0.09, 0.09, 0x7d6a50);
  }
  pier.create(world, "pier");
  addModel(world, "pier", PIER.x, 0, PIER.from);
}

export const PIER = { x: 34, from: 53, to: 61.4, height: 0.55 };

/** An abandoned hut on the far side of the creek, for a part of the story which is still to be written. */
function addLookout(world: World3D, obstacles: Obstacle[]) {
  const { x, z } = LOOKOUT;
  const y = groundHeight(x, z);
  const WOOD = 0x8d7c68, DARK = 0x2b2826;
  const model = new Model();
  for (const [px, pz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) {
    model.tube([px * 1.25, -0.6, pz * 1.25], [px, 5, pz], 0.16, 0.13, WOOD);
  }
  model.box([0, 5.05, 0], [5.4, 0.14, 5.4], WOOD, "planks").box([0, 6.3, 0], [3.6, 2.4, 3.6], 0xa3937c, "planks")
    .box([0, 6.6, 1.72], [2.6, 0.9, 0.2], DARK).box([1.72, 6.6, 0], [0.2, 0.9, 2.6], DARK).box([0, 6.6, -1.72], [2.6, 0.9, 0.2], DARK)
    .box([0, 7.8, 0], [4.8, 0.7, 4.8], 0x6d5a4d, "planks", 0.2)
    .tube([-1.9, 0.6, 1.9], [1.7, 4, 1.8], 0.06, 0.06, WOOD).tube([1.9, 0.6, -1.9], [-1.7, 4, -1.8], 0.06, 0.06, WOOD);
  model.create(world, "lookout");
  addModel(world, "lookout", x, y, z).setRotation(0, 0.4, 0);
  for (const [px, pz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
    obstacles.push({ x: x + px * 0.92 + pz * 0.39, z: z + pz * 0.92 - px * 0.39, radius: 0.35 });
  }
}

