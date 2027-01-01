import { clamp, fbm, mix, noise, smoothstep } from "./random";

/**
 * The shape of the land, in metres. x is east, z is south, y is up.
 *
 * The forest and the lake are in the south. North of them, a cliff that can't be climbed runs across the whole map,
 * with an alpine bench and a tarn above it, which only the chairlift reaches. A creek runs from the tarn over the cliff,
 * through the forest to the lake, and out of it to the south, so it cuts off the west side until something bridges it.
 */

export interface Point { x: number, z: number }

export const HALF_SIZE = 180;
/** The player can't go further than this, but can see the land beyond it. */
export const BOUNDS = 150;
const STEP = 2;
const COUNT = HALF_SIZE * 2 / STEP + 1;

export const CAMP = { x: 44, z: 36 };
export const LAKE = { x: 28, z: 88, radius: 36, level: 0 };
export const TARN = { x: -45, z: -100, radius: 19, level: 40.5 };
/** The waterfall goes over the cliff here. */
export const FALLS = { x: -40, top: -57, bottom: -53, width: 7 };
export const LIFT_BOTTOM = { x: 80, z: 12 };
export const LIFT_TOP = { x: 84, z: -84 };
export const LOOKOUT = { x: -96, z: 6 };

export const CAVE = { x: -4, z: -50 };
export const TOTEM = { x: 14, z: -17 };
export const BOATHOUSE = { x: 64, z: 80 };
export const HOMESTEAD = { x: 104, z: 82 };
export const WEATHER_STATION = { x: 52, z: -104 };
export const STONES = { x: 6, z: -108 };
export const SEARCH_CAMP = { x: -84, z: 52 };
/** Places without trees, with the radius of each. */
export const CLEARINGS: [Point, number][] = [
  [CAMP, 9], [LOOKOUT, 7], [CAVE, 8], [{ x: CAVE.x, z: CAVE.z + 9 }, 4], [TOTEM, 7], [BOATHOUSE, 6], [HOMESTEAD, 8], [WEATHER_STATION, 5], [STONES, 8], [SEARCH_CAMP, 7],
];

const UPPER_CREEK: Point[] = [{ x: -45, z: -86 }, { x: -41, z: -72 }, { x: -40, z: -57 }];
const LOWER_CREEK: Point[] = [
  { x: -40, z: -53 }, { x: -40, z: -46 }, { x: -30, z: -32 }, { x: -36, z: -14 }, { x: -28, z: 4 },
  { x: -34, z: 22 }, { x: -18, z: 42 }, { x: 3, z: 64 }, { x: 15, z: 77 },
];
const OUTFLOW: Point[] = [{ x: 23, z: 106 }, { x: 18, z: 119 }, { x: 8, z: 132 }, { x: 4, z: 150 }, { x: 0, z: 180 }];

export const TRAILS: Point[][] = [
  [CAMP, { x: 58, z: 30 }, { x: 66, z: 18 }, LIFT_BOTTOM],
  [CAMP, { x: 38, z: 44 }, { x: 34, z: 53 }],
  [CAMP, { x: 26, z: 26 }, { x: 4, z: 18 }, { x: -20, z: 10 }],
  [{ x: 4, z: 18 }, { x: -4, z: -8 }, { x: -14, z: -28 }, { x: -26, z: -42 }],
  [LIFT_TOP, { x: 60, z: -92 }, { x: 24, z: -84 }, { x: -6, z: -94 }, { x: -24, z: -98 }],
  [{ x: 24, z: -84 }, { x: 14, z: -70 }, { x: -20, z: -66 }],
  [{ x: -40, z: 8 }, { x: -62, z: 14 }, LOOKOUT],
  [{ x: -62, z: 14 }, { x: -70, z: 34 }, SEARCH_CAMP],
  [{ x: -4, z: -8 }, { x: 5, z: -14 }, TOTEM],
  // around through the east, and back along the lake. It's flat, for the bike
  [LIFT_BOTTOM, { x: 93, z: 34 }, { x: 100, z: 60 }, { x: 95, z: 82 }, { x: 82, z: 92 }, { x: 69, z: 81 }, { x: 61, z: 62 }, { x: 53, z: 48 }, CAMP],
  [{ x: 60, z: -92 }, WEATHER_STATION],
  [{ x: 24, z: -84 }, { x: 16, z: -98 }, { x: 9, z: -103 }],
];

export interface CreekPoint extends Point { level: number, halfWidth: number }
export const creeks: { upper: CreekPoint[], lower: CreekPoint[], outflow: CreekPoint[] } = { upper: [], lower: [], outflow: [] };

/** The land before water and paths are cut into it. */
function wildHeight(x: number, z: number): number {
  const nearFalls = 1 - smoothstep(10, 26, Math.abs(x - FALLS.x));
  const north = -z + noise(x * 0.03, z * 0.01) * 9 * (1 - nearFalls);
  let h = 4.5 + fbm(x * 0.022, z * 0.022) * 5;
  h += 14 * smoothstep(0, 50, north);
  h += 22 * smoothstep(mix(49, 54.5, nearFalls), mix(58, 57, nearFalls), north);
  const peaks = smoothstep(128, 190, north);
  h += peaks * (70 + 45 * fbm(x * 0.02 + 40, z * 0.02));
  // the lake runs out to the south through a gap between the hills
  h += 48 * smoothstep(132, 185, Math.abs(x)) + 32 * smoothstep(138, 185, z) * smoothstep(12, 45, Math.abs(x - 5));
  return h + fbm(x * 0.11, z * 0.11, 2) * 0.7;
}

function toSegment(x: number, z: number, a: Point, b: Point): { distance: number, along: number } {
  const dx = b.x - a.x, dz = b.z - a.z;
  const along = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return { distance: Math.hypot(x - a.x - dx * along, z - a.z - dz * along), along };
}

export function distanceToPath(x: number, z: number, path: Point[]): number {
  let nearest = Infinity;
  for (let i = 1; i < path.length; i++) {
    nearest = Math.min(nearest, toSegment(x, z, path[i - 1], path[i]).distance);
  }
  return nearest;
}

export const distanceToTrail = (x: number, z: number) => Math.min(...TRAILS.map(trail => distanceToPath(x, z, trail)));

/** Turns a few points into a smooth creek, which only ever runs downhill, and gets to its end level gently. */
function traceCreek(points: Point[], startLevel: number, endLevel: number): CreekPoint[] {
  const creek: CreekPoint[] = [];
  let level = startLevel;
  const last = points[points.length - 1];
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const steps = Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / 2.5);
    for (let s = i == 0 ? 0 : 1; s <= steps; s++) {
      const t = s / steps;
      const curve = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      const x = curve(p0.x, p1.x, p2.x, p3.x), z = curve(p0.z, p1.z, p2.z, p3.z);
      const toEnd = Math.max(0, Math.hypot(last.x - x, last.z - z) - 16);
      level = Math.max(endLevel, Math.min(level - 0.02, wildHeight(x, z) - 0.7, endLevel + toEnd * 0.13));
      creek.push({ x, z, level, halfWidth: 2.7 + noise(x * 0.1, z * 0.1) * 0.5 });
    }
  }
  return creek;
}

const heights = new Float32Array(COUNT * COUNT);

function lakeHeight(h: number, x: number, z: number, lake: typeof LAKE): number {
  const edge = Math.hypot(x - lake.x, z - lake.z) / (lake.radius * (1 + noise(x * 0.05, z * 0.05) * 0.14));
  if (edge > 1.9) {
    return h;
  }
  const bank = Math.max(h, lake.level + 0.5);
  return mix(mix(lake.level - 3, lake.level + 0.35, smoothstep(0.55, 1.04, edge)), mix(h, bank, 1 - smoothstep(1.5, 1.9, edge)), smoothstep(1.0, 1.35, edge));
}

function build() {
  creeks.upper = traceCreek(UPPER_CREEK, TARN.level, 38);
  creeks.lower = traceCreek(LOWER_CREEK, 19, LAKE.level - 0.08);
  creeks.outflow = traceCreek(OUTFLOW, LAKE.level - 0.05, -1.5);
  // the pool under the waterfall
  for (const point of creeks.lower) {
    point.halfWidth += 4 * (1 - smoothstep(2, 9, Math.abs(point.z + 48.5)));
  }
  const pads = [
    { ...CAMP, radius: 9 }, { ...LIFT_BOTTOM, radius: 7 }, { ...LIFT_TOP, radius: 7 }, { ...LOOKOUT, radius: 6 },
    { ...CAVE, radius: 5, level: 16.7 }, { ...BOATHOUSE, radius: 5, level: 0.95 }, { ...TOTEM, radius: 4 }, { ...HOMESTEAD, radius: 6 }, { ...STONES, radius: 6 }, { ...SEARCH_CAMP, radius: 5 },
  ].map(pad => ({ level: Math.max(1.5, wildHeight(pad.x, pad.z)), ...pad }));
  const allCreeks = [creeks.upper, creeks.lower, creeks.outflow];

  for (let row = 0; row < COUNT; row++) {
    for (let column = 0; column < COUNT; column++) {
      const x = column * STEP - HALF_SIZE, z = row * STEP - HALF_SIZE;
      let h = wildHeight(x, z);
      for (const pad of pads) {
        h = mix(pad.level, h, smoothstep(pad.radius, pad.radius * 2, Math.hypot(x - pad.x, z - pad.z)));
      }
      h = lakeHeight(lakeHeight(h, x, z, LAKE), x, z, TARN);
      for (const creek of allCreeks) {
        let nearest: CreekPoint | undefined, distance = Infinity;
        for (const point of creek) {
          const d = Math.hypot(point.x - x, point.z - z);
          if (d < distance) {
            [nearest, distance] = [point, d];
          }
        }
        // the falls are a cliff, not a valley: each creek only shapes the land on its own side of the edge
        const otherSide = (creek == creeks.upper && z > -56) || (creek == creeks.lower && z < -55);
        if (nearest && distance < 12 && !otherSide) {
          // in the lake, it's only a deeper channel, or there would be a dam on both sides of it
          const inLake = h < LAKE.level && nearest.level < LAKE.level + 1;
          const bank = inLake ? h : Math.max(h, nearest.level + 0.5);
          const outside = mix(bank, h, smoothstep(7, 12, distance));
          h = mix(nearest.level - 1.5, outside, smoothstep(nearest.halfWidth * 0.55, nearest.halfWidth + 2.4, distance));
        }
      }
      heights[row * COUNT + column] = h;
    }
  }
}
build();

/** The height of the ground, on the same triangles that are drawn. */
export function groundHeight(x: number, z: number): number {
  const gx = clamp((x + HALF_SIZE) / STEP, 0, COUNT - 1.001), gz = clamp((z + HALF_SIZE) / STEP, 0, COUNT - 1.001);
  const column = Math.floor(gx), row = Math.floor(gz);
  const u = gx - column, v = gz - row;
  const i = row * COUNT + column;
  const a = heights[i], b = heights[i + 1], c = heights[i + COUNT], d = heights[i + COUNT + 1];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

/** How steep the ground is: 1 is 45 degrees. */
export function slopeAt(x: number, z: number, reach = 1): number {
  return Math.hypot(groundHeight(x + reach, z) - groundHeight(x - reach, z), groundHeight(x, z + reach) - groundHeight(x, z - reach)) / (2 * reach);
}

/** The level of the water at a place, or -Infinity where it's dry. */
export function waterLevel(x: number, z: number): number {
  const ground = groundHeight(x, z);
  let level = -Infinity;
  for (const lake of [LAKE, TARN]) {
    if (ground < lake.level && Math.hypot(x - lake.x, z - lake.z) < lake.radius * 1.35) {
      level = Math.max(level, lake.level);
    }
  }
  for (const creek of [creeks.upper, creeks.lower, creeks.outflow]) {
    for (const point of creek) {
      if (point.level > ground && Math.hypot(point.x - x, point.z - z) < point.halfWidth + 1.5) {
        level = Math.max(level, point.level);
      }
    }
  }
  return level;
}

/** Whether something in the terrain stands between two points. */
export function terrainBlocks(from: { x: number, y: number, z: number }, to: { x: number, y: number, z: number }): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 2);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (groundHeight(mix(from.x, to.x, t), mix(from.z, to.z, t)) > mix(from.y, to.y, t) + 0.1) {
      return true;
    }
  }
  return false;
}
