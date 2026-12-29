import { clamp } from "../world/random";

/** The colors on screen, and in photos, are limited to this many shades of red, green and blue, with a pattern of dots in between. */
export const SHADES = 24;
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function develop(light: Float32Array, width: number, height: number, gain: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = ((height - 1 - y) * width + x) * 3, to = (y * width + x) * 4;
      const dither = (BAYER[(y % 4) * 4 + x % 4] + 0.5) / 16 - 0.5;
      for (let channel = 0; channel < 3; channel++) {
        const value = Math.pow(Math.min(1, light[from + channel] * gain), 1 / 2.2);
        image.data[to + channel] = clamp(Math.round(value * (SHADES - 1) + dither * 0.9), 0, SHADES - 1) / (SHADES - 1) * 255;
      }
      image.data[to + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}
