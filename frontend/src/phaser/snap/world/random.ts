/** Deterministic noise and random numbers, so that the forest is the same one in every loop. */

export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise from -1 to 1, with a bump about every 1 unit. */
export function noise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = fade(x - xi), v = fade(y - yi);
  const top = mix(hash(xi, yi), hash(xi + 1, yi), u);
  const bottom = mix(hash(xi, yi + 1), hash(xi + 1, yi + 1), u);
  return mix(top, bottom, v) * 2 - 1;
}

export function fbm(x: number, y: number, octaves = 4): number {
  let sum = 0, amplitude = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, y) * amplitude;
    x = x * 2.03 + 17.1;
    y = y * 2.03 - 9.7;
    amplitude *= 0.5;
  }
  return sum;
}

const fade = (t: number) => t * t * (3 - 2 * t);

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export function smoothstep(from: number, to: number, value: number): number {
  return fade(clamp((value - from) / (to - from), 0, 1));
}

/** Mixes two 0xRRGGBB colors. */
export function mixColor(a: number, b: number, t: number): number {
  const channel = (shift: number) => Math.round(mix((a >> shift) & 255, (b >> shift) & 255, t)) << shift;
  return channel(16) | channel(8) | channel(0);
}
