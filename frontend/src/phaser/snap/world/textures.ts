import Phaser from "phaser";
import { clamp, fbm, random } from "./random";

/** Everything is painted in code, at a few pixels a metre. */

export const ATLAS = "snap-atlas";
const ATLAS_SIZE = 256;

/** Where each picture is in the atlas: x, y, width, height. */
export const regions = {
  plain: [0, 0, 32, 32],
  bark: [32, 0, 32, 64],
  needles: [64, 0, 64, 32],
  planks: [128, 0, 32, 32],
  rock: [160, 0, 32, 32],
  fur: [192, 0, 32, 32],
  canvas: [224, 0, 32, 32],
  fern: [0, 64, 32, 24],
  grass: [32, 64, 32, 24],
  flowers: [64, 64, 32, 24],
  foam: [96, 64, 16, 16],
  flame: [112, 64, 16, 24],
  glow: [128, 64, 16, 16],
  leaves: [144, 64, 32, 32],
} as const;
export type Region = keyof typeof regions;

type Paint = (x: number, y: number, r: () => number) => [number, number, number, number?] | undefined;

function paint(context: CanvasRenderingContext2D, [left, top, width, height]: readonly number[], color: Paint, seed = 1) {
  const image = context.createImageData(width, height);
  const r = random(seed);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = color(x, y, r);
      if (pixel) {
        image.data.set([pixel[0], pixel[1], pixel[2], pixel[3] ?? 255], (y * width + x) * 4);
      }
    }
  }
  context.putImageData(image, left, top);
}

const gray = (value: number): [number, number, number] => {
  const v = clamp(Math.round(value), 0, 255);
  return [v, v, v];
};

function canvasTexture(scene: Phaser.Scene, key: string, width: number, height: number): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) {
    scene.textures.remove(key);
  }
  return scene.textures.createCanvas(key, width, height)!;
}

/** Blades which start at the bottom of the picture and lean outwards. */
function blades(context: CanvasRenderingContext2D, [left, top, width, height]: readonly number[], colors: string[], count: number, seed: number, tips?: string[]) {
  const r = random(seed);
  for (let i = 0; i < count; i++) {
    const from = width * (0.35 + r() * 0.3), to = r() * width, tall = height * (0.45 + r() * 0.5);
    context.fillStyle = colors[i % colors.length];
    for (let y = 0; y < tall; y++) {
      const t = y / tall;
      const x = Math.round(from + (to - from) * t * t);
      context.fillRect(left + clamp(x, 0, width - 2), top + height - 1 - y, t < 0.6 ? 2 : 1, 1);
    }
    if (tips) {
      context.fillStyle = tips[i % tips.length];
      context.fillRect(left + clamp(Math.round(to) - 1, 0, width - 3), Math.round(top + height - tall - 1), 3, 3);
    }
  }
}

export function createTextures(scene: Phaser.Scene) {
  const atlas = canvasTexture(scene, ATLAS, ATLAS_SIZE, ATLAS_SIZE);
  const c = atlas.context;
  c.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  paint(c, regions.plain, (_x, _y, r) => gray(236 + r() * 19));
  paint(c, regions.bark, (x, y, r) => {
    const groove = Math.sin(x * 1.4 + Math.sin(y * 0.23 + x) * 1.6);
    return gray(165 + groove * 50 + r() * 40);
  });
  // the bottom edge of the needles is ragged, and seen from afar it makes the outline of the tree
  paint(c, regions.needles, (x, y, r) => {
    const tooth = Math.abs(((x * 1.0) % 8) - 4) / 4;
    if (y > 14 + tooth * 17 || (y > 6 && r() < 0.09)) {
      return undefined;
    }
    return gray(110 + tooth * 45 + ((x * 3 + y) % 5) * 13 + r() * 50);
  }, 3);
  paint(c, regions.planks, (x, y, r) => gray(y % 8 == 0 ? 105 : 185 + Math.sin(x * 0.7 + Math.floor(y / 8) * 9) * 18 + r() * 35));
  paint(c, regions.rock, (x, y, r) => gray(190 + fbm(x * 0.2, y * 0.2) * 110 + r() * 28));
  paint(c, regions.fur, (_x, y, r) => gray(195 + (y % 3) * 8 + r() * 45));
  paint(c, regions.canvas, (x, y, r) => gray((x + y) % 2 ? 230 : 214 + r() * 25));
  blades(c, regions.fern, ["#3f6b33", "#54843c", "#2f5530"], 26, 5);
  blades(c, regions.grass, ["#6f8444", "#8a9650", "#566f3a"], 22, 6);
  blades(c, regions.flowers, ["#5d7a3e", "#6f8c48"], 16, 7, ["#e8e4f0", "#c667a8", "#e9c94f", "#7a7fd6"]);
  const dot = (size: number, color: Paint): Paint => (x, y, r) =>
    Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) < size / 2 - r() * 2 ? color(x, y, r) : undefined;
  paint(c, regions.foam, dot(16, (_x, _y, r) => gray(222 + r() * 33)));
  paint(c, regions.glow, dot(16, () => [255, 255, 255]));
  paint(c, regions.flame, (x, y, r) => {
    const half = 7.5 * Math.pow(y / 24, 0.7) * (y > 19 ? 1 - (y - 19) / 8 : 1);
    const off = Math.abs(x - 7.5) + r() * 1.5;
    return off > half ? undefined : off < half * 0.45 ? [255, 236, 150] : [255, 150, 50];
  });
  paint(c, regions.leaves, (x, y, r) => Math.hypot(x - 16, y - 16) > 15 - r() * 6 || r() < 0.16 ? undefined : gray(150 + r() * 90), 4);
  for (const [name, [x, y, w, h]] of Object.entries(regions)) {
    atlas.add(name, 0, x, y, w, h);
  }
  atlas.refresh();

  const ground = canvasTexture(scene, "snap-ground", 64, 64);
  paint(ground.context, [0, 0, 64, 64], (x, y, r) => {
    // wraps around, so that the tiles don't show
    const a = x / 64 * Math.PI * 2, b = y / 64 * Math.PI * 2;
    return gray(205 + (Math.sin(a * 3 + Math.sin(b * 2) * 2) + Math.sin(b * 4 + Math.cos(a * 3))) * 9 + r() * 52 - (r() < 0.05 ? 50 : 0));
  });
  ground.refresh();

  const water = canvasTexture(scene, "snap-water", 64, 64);
  paint(water.context, [0, 0, 64, 64], (x, y, r) => {
    const a = x / 64 * Math.PI * 2, b = y / 64 * Math.PI * 2;
    const wave = Math.sin(b * 5 + Math.sin(a * 2) * 1.6) + Math.sin(b * 3 - a * 2 + Math.cos(a * 4));
    return r() < 0.004 ? gray(255) : gray(150 + wave * 22 + (wave > 1.55 ? 45 : 0) + r() * 10);
  });
  water.refresh();

  const falls = canvasTexture(scene, "snap-falls", 64, 64);
  const strands = random(12);
  // two pixels wide, or it would flicker from a distance
  const strand = Array.from({ length: 32 }, () => ({ light: strands(), gap: strands() * 64, long: 8 + strands() * 26 }));
  paint(falls.context, [0, 0, 64, 64], (x, y, r) => {
    const { light, gap, long } = strand[x >> 1];
    const inGap = (y - gap + 64) % 64 < long;
    if (inGap && light < 0.28) {
      return undefined;
    }
    const v = inGap ? 112 + light * 45 : 158 + light * 42 + r() * 14;
    return [v * 0.93, v * 0.98, v * 1.02];
  });
  falls.refresh();
}
