import Phaser from "phaser";
import { addModel, Model } from "./Model";
import type { Obstacle } from "./landscape";
import { mixColor, random } from "./random";
import { BOATHOUSE, CAVE, groundHeight, HOMESTEAD, LAKE, Point, SEARCH_CAMP, STONES, WEATHER_STATION } from "./terrain";
import { ATLAS } from "./textures";

type World3D = Phaser.GameObjects.World3D;

const WOOD = 0x8b7358, OLD_WOOD = 0x857a6b, DARK = 0x2b2826, STONE = 0x8d8b85, STEEL = 0x8f9a9a;

/** Something with a text on it, which the player can read up close. */
export interface Readable extends Point { prompt: string, text: string }
export const BOARD: Readable = {
  x: SEARCH_CAMP.x + 2.2, z: SEARCH_CAMP.z - 2.4,
  prompt: "Look at the board",
  text: "Five photos of people, with a map of the lake in between.\n\nMISSING. Last seen on the trail near the water. If you see any of them, radio the camp.\n\nFour of the photos are crossed out. Under the fifth, in another handwriting: \"still here, just not like this\"",
};

/** A row of obstacles that nobody gets through. */
function wall(obstacles: Obstacle[], from: Point, to: Point, radius = 0.25) {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.5);
  for (let i = 0; i <= steps; i++) {
    obstacles.push({ x: from.x + (to.x - from.x) * i / steps, z: from.z + (to.z - from.z) * i / steps, radius });
  }
}

/** Turns places inside of a structure into places in the world, the same way that the mesh is turned. */
const turned = ({ x, z }: Point, angle: number) => (px: number, pz: number): Point =>
  ({ x: x + px * Math.cos(angle) + pz * Math.sin(angle), z: z - px * Math.sin(angle) + pz * Math.cos(angle) });

/** The bear lives here. It's open to the south, and has rocks all over it. */
export function addCave(world: World3D, obstacles: Obstacle[]) {
  const { x, z } = CAVE;
  const floor = groundHeight(x, z);
  const r = random(31);
  const ROWS = 6, SIDES = 9, FRONT = 3.6, DEPTH = 7.6;
  // the inside gets darker towards the back, as there is no light that knows about walls
  const inside = new Model();
  const bumps = Array.from({ length: (ROWS + 1) * (SIDES + 1) }, () => 0.86 + r() * 0.3);
  const point = (row: number, side: number): [number, number, number] => {
    const angle = side / SIDES * Math.PI, bump = bumps[row * (SIDES + 1) + side];
    const narrow = 1 - 0.3 * Math.pow(row / ROWS, 2);
    return [Math.cos(angle) * 2.9 * bump * narrow, Math.max(-0.4, Math.sin(angle) * 3 * bump * narrow - 0.3), FRONT - row / ROWS * DEPTH];
  };
  const dark = (row: number) => mixColor(0x6b655c, 0x120f0e, Math.min(1, row / 3.5));
  for (let row = 0; row < ROWS; row++) {
    for (let side = 0; side < SIDES; side++) {
      inside.quad(point(row, side), point(row, side + 1), point(row + 1, side + 1), point(row + 1, side), dark(row), "rock");
    }
    const near = FRONT - row / ROWS * DEPTH, far = near - DEPTH / ROWS;
    inside.quad([-2.9, 0.04, near], [2.9, 0.04, near], [2.9, 0.04, far], [-2.9, 0.04, far], mixColor(0x7d6b50, 0x1d1814, Math.min(1, row / 3.5)), "rock");
  }
  const back = FRONT - DEPTH;
  inside.quad([-2.9, -0.4, back], [2.9, -0.4, back], [2.9, 3.2, back], [-2.9, 3.2, back], 0x0e0c0b, "rock");
  inside.create(world, "cave");
  addModel(world, "cave", x, floor, z).setDoubleSided().setCastShadow(false);

  for (let row = 0; row < 7; row++) {
    for (let side = 0; side <= 7; side++) {
      const angle = side / 7 * Math.PI, size = 1.7 + r() * 0.8;
      const reach = 3.75 + size * 0.45;
      world.addMesh(x + Math.cos(angle) * reach, floor + Math.sin(angle) * reach - 0.3, z + FRONT - 0.5 - row * 1.25 + (r() - 0.5) * 0.6, "sphere6flat", ATLAS, "rock")
        .setSize(size * 1.5, size * 1.25, size * 1.5).setRotation(r() * 3, r() * 6, r()).setTint(mixColor(0x77756f, 0x98968c, r()));
    }
  }
  wall(obstacles, { x: x - 3.3, z: z + FRONT - 0.3 }, { x: x - 2.8, z: z + back }, 0.8);
  wall(obstacles, { x: x + 3.3, z: z + FRONT - 0.3 }, { x: x + 2.8, z: z + back }, 0.8);
  wall(obstacles, { x: x - 2.8, z: z + back - 0.4 }, { x: x + 2.8, z: z + back - 0.4 }, 0.8);

  // the nest, of branches, ferns and old leaves
  const nest = new Model();
  for (let i = 0; i < 46; i++) {
    const angle = r() * Math.PI * 2, reach = 1.25 + r() * 0.45, y = 0.08 + r() * 0.3, half = 0.35 + r() * 0.5, off = angle + Math.PI / 2 + (r() - 0.5) * 0.8;
    const [cx, cz] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    nest.tube([cx - Math.cos(off) * half, y, cz - Math.sin(off) * half], [cx + Math.cos(off) * half, y + (r() - 0.4) * 0.25, cz + Math.sin(off) * half], 0.05, 0.025, mixColor(0x3c2e22, 0x59452f, r()), "bark", 4);
  }
  nest.create(world, "nest");
  const bed = { x: CAVE.x, z: CAVE.z - 2.1 };
  addModel(world, "nest", bed.x, floor, bed.z);
  world.addMesh(bed.x, floor, bed.z, "sphere6flat", ATLAS, "leaves").setSize(2.7, 0.36, 2.7).setTint(0x4d3b26).setCastShadow(false);
  for (let i = 0; i < 14; i++) {
    const angle = i / 14 * Math.PI * 2;
    world.addBillboard(bed.x + Math.cos(angle) * 1.35, floor + 0.05, bed.z + Math.sin(angle) * 1.35, ATLAS, i % 3 ? "grass" : "fern").setSize(0.7, 0.45).setTint(0x6f5f42);
  }
}

export function addStructures(world: World3D, obstacles: Obstacle[]) {
  addBoathouse(world, obstacles);
  addHomestead(world, obstacles);
  addWeatherStation(world, obstacles);
  addStones(world, obstacles);
  addSearchCamp(world, obstacles);
  // signposts where trails split up, with an arrow for each of them
  addSign(world, obstacles, { x: 48.5, z: 31 }, [0.6, -1.35, 2.6]);
  addSign(world, obstacles, { x: 6, z: 15.5 }, [1.5, -0.4, -1.8]);
  addSign(world, obstacles, { x: 26, z: -81.5 }, [-1.5, 1.4, 0.2]);
}

function addSign(world: World3D, obstacles: Obstacle[], { x, z }: Point, headings: number[]) {
  const post = new Model().tube([0, -0.3, 0], [0, 2.1, 0], 0.07, 0.06, OLD_WOOD);
  const key = `sign${x}`;
  post.create(world, key);
  const y = groundHeight(x, z);
  addModel(world, key, x, y, z);
  if (!(world as unknown as { geometries: Record<string, unknown> }).geometries.arrow) {
    new Model().box([0, 0, -0.42], [0.05, 0.22, 0.8], 0xa98f68, "planks").box([0, 0, -0.88], [0.05, 0.12, 0.12], 0xa98f68, "planks").create(world, "arrow");
  }
  headings.forEach((heading, i) => addModel(world, "arrow", x, y + 1.95 - i * 0.27, z).setRotation(0, heading, 0));
  obstacles.push({ x, z, radius: 0.08, low: true });
}

/** On the shore, open towards the water, with a boat that nobody came back for. */
function addBoathouse(world: World3D, obstacles: Obstacle[]) {
  const angle = Math.atan2(BOATHOUSE.x - LAKE.x, BOATHOUSE.z - LAKE.z) + Math.PI;
  const y = groundHeight(BOATHOUSE.x, BOATHOUSE.z) + 0.06;
  const model = new Model();
  // its front is towards positive z
  model.box([0, -0.1, 0.4], [4.4, 0.2, 6.2], WOOD, "planks").box([-2.1, 1.2, 0], [0.12, 2.5, 5], 0x7d4a3c, "planks").box([2.1, 1.2, 0], [0.12, 2.5, 5], 0x7d4a3c, "planks")
    .box([0, 1.2, -2.5], [4.3, 2.5, 0.12], 0x7d4a3c, "planks").box([0, 2.42, 2.5], [4.3, 0.25, 0.14], 0x6a3d32, "planks")
    .quad([-2.6, 2.3, 3], [0, 3.7, 3], [0, 3.7, -3], [-2.6, 2.3, -3], 0x55605c, "planks").quad([2.6, 2.3, -3], [0, 3.7, -3], [0, 3.7, 3], [2.6, 2.3, 3], 0x55605c, "planks")
    .quad([-2.1, 2.45, -2.5], [2.1, 2.45, -2.5], [0, 3.6, -2.5], [0, 3.6, -2.5], 0x7d4a3c, "planks")
    // shelves, a crate, and a coil of rope
    .box([-1.75, 1.3, -1.2], [0.5, 0.06, 2], WOOD, "planks").box([-1.8, 1.5, -1.6], [0.25, 0.34, 0.25], 0x3f6f66).box([-1.75, 1.46, -0.9], [0.3, 0.26, 0.4], 0xb08a3c)
    .box([1.4, 0.35, -1.8], [0.9, 0.7, 0.8], OLD_WOOD, "planks").tube([0.9, 0.02, 1.1], [0.9, 0.16, 1.1], 0.32, 0.3, 0xb5a078, "canvas", 8)
    .tube([1.95, 0.1, 0.4], [1.95, 2.1, 0.9], 0.03, 0.03, 0xb59a6c).box([1.94, 2.15, 0.93], [0.05, 0.55, 0.18], 0xb59a6c);
  for (const [px, pz] of [[-2, 3.3], [2, 3.3], [-2, -2.4], [2, -2.4]]) {
    model.tube([px, -2, pz], [px, 0, pz], 0.12, 0.12, OLD_WOOD);
  }
  model.create(world, "boathouse");
  addModel(world, "boathouse", BOATHOUSE.x, y, BOATHOUSE.z).setRotation(0, angle, 0).setDoubleSided();
  const at = turned(BOATHOUSE, angle);
  wall(obstacles, at(-2.1, 2.4), at(-2.1, -2.5));
  wall(obstacles, at(2.1, 2.4), at(2.1, -2.5));
  wall(obstacles, at(-2.1, -2.5), at(2.1, -2.5));

  const boat = new Model();
  const PAINT = 0x47708a;
  const rim: [number, number][] = [[0, 1.75], [0.55, 0.8], [0.66, -0.2], [0.5, -1.4]];
  for (let i = 0; i < 3; i++) {
    const [[x1, z1], [x2, z2]] = [rim[i], rim[i + 1]];
    for (const side of [-1, 1]) {
      boat.quad([side * x1 * 0.6, 0, z1 * 0.92], [side * x2 * 0.6, 0, z2 * 0.92], [side * x2, 0.42, z2], [side * x1, 0.42 + (i ? 0 : 0.12), z1], PAINT, "planks");
    }
    boat.quad([-x1 * 0.6, 0.03, z1 * 0.92], [x1 * 0.6, 0.03, z1 * 0.92], [x2 * 0.6, 0.03, z2 * 0.92], [-x2 * 0.6, 0.03, z2 * 0.92], WOOD, "planks");
  }
  boat.quad([-0.3, 0, -1.29], [0.3, 0, -1.29], [0.5, 0.42, -1.4], [-0.5, 0.42, -1.4], PAINT, "planks").box([0, 0.27, 0.1], [1.2, 0.05, 0.26], WOOD, "planks")
    .box([0, 0.27, -0.9], [1.05, 0.05, 0.26], WOOD, "planks").tube([-0.7, 0.45, 0.9], [0.4, 0.4, -1], 0.025, 0.025, 0xb59a6c);
  boat.create(world, "boat");
  const landing = at(3.4, 4.8);
  addModel(world, "boat", landing.x, Math.max(groundHeight(landing.x, landing.z), LAKE.level - 0.08), landing.z).setRotation(0, angle + 0.35, 0.06).setDoubleSided();
  obstacles.push({ ...landing, radius: 0.8, low: true });
}

/** A house that burned down a long time ago. Only the chimney and some of the walls are left. */
function addHomestead(world: World3D, obstacles: Obstacle[]) {
  const { x, z } = HOMESTEAD;
  const BURNT = 0x4a413a;
  new Model().box([0, 0.1, -3], [7, 0.7, 0.45], STONE, "rock").box([-3.4, 0.1, 0], [0.45, 0.7, 6], STONE, "rock").box([3.4, 0.05, -1], [0.45, 0.6, 4], STONE, "rock")
    .box([-2.2, 0.05, 3], [2.8, 0.5, 0.45], STONE, "rock").box([2.6, 0, 3], [1.9, 0.45, 0.45], STONE, "rock")
    .box([0.4, 2.6, -3.1], [1.5, 5.6, 1], STONE, "rock", 0.62).box([0.4, 0.75, -2.55], [0.9, 0.95, 0.2], 0x161312).box([0.4, 1.35, -2.45], [1.5, 0.14, 0.4], BURNT, "planks")
    .box([-3.35, 1.4, -2.9], [0.2, 2.6, 0.2], BURNT, "bark", 0.7).box([-3.35, 0.95, 0.2], [0.18, 1.5, 0.18], BURNT, "bark", 0.5).box([3.35, 1.1, -2.9], [0.2, 2, 0.2], BURNT, "bark", 0.6)
    .tube([-3.3, 2.5, -2.8], [0.6, 0.45, 0.4], 0.11, 0.09, BURNT).tube([1.2, 0.2, 1.6], [3.1, 0.4, -0.4], 0.1, 0.08, BURNT)
    // a bed frame, and a chair that stands upright as if someone still uses it
    .box([-2.3, 0.35, -1.6], [1.1, 0.06, 2], STEEL).box([-2.3, 0.6, -2.55], [1.1, 0.7, 0.05], STEEL)
    .box([1.6, 0.45, -1.2], [0.45, 0.05, 0.45], 0xa88a60, "planks").box([1.6, 0.8, -1.42], [0.45, 0.65, 0.05], 0xa88a60, "planks")
    .box([1.42, 0.22, -1.02], [0.05, 0.45, 0.05], 0xa88a60).box([1.78, 0.22, -1.02], [0.05, 0.45, 0.05], 0xa88a60).box([1.42, 0.22, -1.38], [0.05, 0.45, 0.05], 0xa88a60).box([1.78, 0.22, -1.38], [0.05, 0.45, 0.05], 0xa88a60)
    .create(world, "homestead");
  addModel(world, "homestead", x, groundHeight(x, z), z);
  const at = turned(HOMESTEAD, 0);
  const walls: Obstacle[] = [];
  wall(walls, at(-3.4, -3), at(3.4, -3));
  wall(walls, at(-3.4, -3), at(-3.4, 3));
  wall(walls, at(3.4, -3), at(3.4, 1));
  wall(walls, at(-3.4, 3), at(-0.8, 3));
  wall(walls, at(1.7, 3), at(3.4, 3));
  obstacles.push(...walls.map(each => ({ ...each, low: true })), { ...at(0.4, -3.1), radius: 0.8 }, { ...at(1.6, -1.2), radius: 0.25, low: true }, { ...at(-2.3, -1.6), radius: 0.7, low: true });
}

export const MAST_HEIGHT = 11;

/** Up on the bench. It still measures the weather, for nobody. */
function addWeatherStation(world: World3D, obstacles: Obstacle[]) {
  const { x, z } = WEATHER_STATION;
  const model = new Model();
  for (const [px, pz] of [[-0.5, -0.3], [0.5, -0.3], [0, 0.55]]) {
    model.tube([px, -0.5, pz], [px * 0.2, MAST_HEIGHT, pz * 0.2], 0.05, 0.03, 0xb5493c, "plain", 5);
  }
  for (let i = 0; i < 9; i++) {
    const y = 0.8 + i * 1.15, size = 1 - 0.8 * y / MAST_HEIGHT;
    model.box([0, y, -0.3 * size], [size, 0.05, 0.05], i % 2 ? 0xe8e4dc : 0xb5493c).tube([0.5 * size, y, -0.3 * size], [0, y + 0.5, 0.55 * size], 0.02, 0.02, 0xe8e4dc, "plain", 4)
      .tube([-0.5 * size, y, -0.3 * size], [0, y + 0.5, 0.55 * size], 0.02, 0.02, 0xe8e4dc, "plain", 4);
  }
  model.box([2.6, 1.05, 0], [2.4, 2.2, 2], 0x9aa39c, "planks").box([2.6, 2.25, 0], [2.7, 0.14, 2.3], 0x59645f).box([2.6, 1, 1.01], [0.8, 1.7, 0.05], 0x59645f).box([1.38, 1.4, 0], [0.05, 0.6, 0.9], DARK)
    // a white box with slats, with the thermometers in it
    .box([-2, 1.3, 0.4], [0.7, 0.7, 0.6], 0xe8e6de, "planks").tube([-2, -0.3, 0.4], [-2, 1, 0.4], 0.06, 0.06, 0xe8e6de, "plain", 4);
  model.create(world, "weather-station");
  addModel(world, "weather-station", x, groundHeight(x, z), z);
  obstacles.push({ x, z, radius: 0.6 }, { x: x - 2, z: z + 0.4, radius: 0.4 }, { x: x + 2, z, radius: 1.05 }, { x: x + 3.2, z, radius: 1.05 });
}

/** Older than anything else here. */
function addStones(world: World3D, obstacles: Obstacle[]) {
  const r = random(64);
  for (let i = 0; i < 9; i++) {
    const angle = i / 9 * Math.PI * 2 + 0.35;
    const [x, z] = [STONES.x + Math.sin(angle) * 5.2, STONES.z + Math.cos(angle) * 5.2];
    const height = 1.7 + r() * 1.5;
    const key = `stone${i}`;
    new Model().box([0, height / 2 - 0.3, 0], [0.95 + r() * 0.4, height + 0.6, 0.42], mixColor(0x77797a, 0x94938a, r()), "rock", 0.6 + r() * 0.25, [(r() - 0.5) * 0.4, 0])
      .box([0, 0, 0], [1.4, 0.3, 0.8], 0x5f7048, "rock", 0.7).create(world, key);
    addModel(world, key, x, groundHeight(x, z), z).setRotation((r() - 0.5) * 0.16, angle, (r() - 0.5) * 0.22);
    obstacles.push({ x, z, radius: 0.5 });
  }
  world.addMesh(STONES.x, groundHeight(STONES.x, STONES.z) + 0.1, STONES.z, "sphere6flat", ATLAS, "rock").setSize(2.4, 0.7, 1.7).setTint(0x7a7c78);
  obstacles.push({ ...STONES, radius: 0.95, low: true });
}

/** Where the people stayed who came to look for the others. */
function addSearchCamp(world: World3D, obstacles: Obstacle[]) {
  const { x, z } = SEARCH_CAMP;
  const y = groundHeight(x, z);
  const CLOTH = 0x6f7d56, SHADE = 0x566243;
  new Model().quad([-1.3, 0, 1.6], [-1.3, 0, -1.6], [0, 1.5, -1.6], [0, 1.5, 1.6], CLOTH, "canvas").quad([1.3, 0, -1.6], [1.3, 0, 1.6], [0, 1.5, 1.6], [0, 1.5, -1.6], CLOTH, "canvas")
    .quad([1.3, 0, -1.6], [-1.3, 0, -1.6], [0, 1.5, -1.6], [0, 1.5, -1.6], SHADE, "canvas").quad([-1.3, 0, 1.55], [1.3, 0, 1.55], [0, 1.5, 1.55], [0, 1.5, 1.55], 0x1d1a18)
    .create(world, "army-tent");
  // this one fell over
  new Model().quad([-1.4, 0.02, 1.5], [1.2, 0.02, 1.7], [0.7, 0.45, 0.1], [-1, 0.7, 0], CLOTH, "canvas").quad([-1, 0.7, 0], [0.7, 0.45, 0.1], [1.4, 0.02, -1.5], [-1.2, 0.02, -1.7], SHADE, "canvas")
    .tube([-1.1, 0, 0.1], [-0.95, 1.1, -0.1], 0.03, 0.03, STEEL, "plain", 4).create(world, "torn-tent");
  addModel(world, "army-tent", x - 2.6, y, z - 1.4).setRotation(0, 0.7, 0).setDoubleSided();
  addModel(world, "torn-tent", x - 1.6, y, z + 3).setRotation(0, -0.5, 0).setDoubleSided();
  obstacles.push({ x: x - 2.6, z: z - 1.4, radius: 1.4, low: true }, { x: x - 1.6, z: z + 3, radius: 0.9, low: true });

  // the table with the radio, whose chair lies on the ground
  new Model().box([0, 0.75, 0], [1.7, 0.06, 0.8], WOOD, "planks").box([-0.75, 0.36, 0], [0.06, 0.75, 0.7], OLD_WOOD).box([0.75, 0.36, 0], [0.06, 0.75, 0.7], OLD_WOOD)
    .box([-0.4, 0.95, 0], [0.55, 0.35, 0.3], 0x3e4a42).box([-0.5, 0.98, 0.16], [0.2, 0.12, 0.03], 0xb9b28a).tube([-0.2, 1.1, -0.05], [-0.05, 1.9, -0.1], 0.012, 0.008, STEEL, "plain", 4)
    .box([0.35, 0.79, 0.05], [0.42, 0.02, 0.3], 0xe8e2cf).box([0.6, 0.85, -0.2], [0.1, 0.14, 0.1], 0x9a4a35)
    .box([0.2, 0.22, 1.1], [0.05, 0.42, 0.42], OLD_WOOD, "planks").box([0.5, 0.05, 1.1], [0.6, 0.05, 0.42], OLD_WOOD, "planks").create(world, "radio-table");
  addModel(world, "radio-table", x + 1.6, y, z + 2).setRotation(0, -0.6, 0);
  obstacles.push({ x: x + 1.6, z: z + 2, radius: 0.75, low: true });

  const board = new Model().tube([-0.85, -0.3, 0], [-0.85, 1.9, 0], 0.05, 0.05, OLD_WOOD).tube([0.85, -0.3, 0], [0.85, 1.9, 0], 0.05, 0.05, OLD_WOOD).box([0, 1.35, 0], [1.7, 1, 0.06], 0xa88a60, "planks")
    .box([0, 1.32, 0.04], [0.6, 0.5, 0.02], 0xc9cfae);
  for (const [i, [px, py]] of [[-0.6, 1.62], [-0.6, 1.14], [0.62, 1.62], [0.62, 1.14], [0, 1.7]].entries()) {
    board.box([px, py, 0.045], [0.24, 0.3, 0.02], 0xf0ead8).box([px, py + 0.03, 0.06], [0.14, 0.16, 0.01], 0x6e645c);
    if (i < 4) {
      board.tube([px - 0.11, py - 0.13, 0.075], [px + 0.11, py + 0.14, 0.075], 0.012, 0.012, 0xa3271f, "plain", 4).tube([px + 0.11, py - 0.13, 0.075], [px - 0.11, py + 0.14, 0.075], 0.012, 0.012, 0xa3271f, "plain", 4);
    }
  }
  board.create(world, "board");
  addModel(world, "board", BOARD.x, groundHeight(BOARD.x, BOARD.z), BOARD.z);
  wall(obstacles, { x: BOARD.x - 0.8, z: BOARD.z }, { x: BOARD.x + 0.8, z: BOARD.z }, 0.12);
  for (const [px, pz, turn] of [[3.6, 0.2, 0.3], [3.4, 1, 1], [-0.2, -3.4, 0.7]]) {
    world.addBox(x + px, groundHeight(x + px, z + pz) + 0.25, z + pz, 0.75, 0.5, 0.5, ATLAS, "planks").setTint(0x7a8462).setRotation(0, turn, 0);
    obstacles.push({ x: x + px, z: z + pz, radius: 0.4, low: true });
  }
}
