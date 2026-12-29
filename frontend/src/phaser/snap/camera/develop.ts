import { clamp } from "../world/random";

/** The colors on screen, and in photos, are limited to this many shades of red, green and blue, with a pattern of dots in between. */
export const SHADES = 24;
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** What's blurred is made of pixels twice as large, in fewer shades. Otherwise blur would hide the pixels, and with them the retro look. */
export const BLURRED_SHADES = 14;
const CELL = 4;
/** A part of the photo counts as blurred if no two neighbors in it differ by more than this. */
const SHARP_EDGE = 0.1;

export function develop(light: Float32Array, width: number, height: number, gain: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(width, height);
  // from the top row to the bottom, while the light comes the other way around
  const values = new Float32Array(light.length);
  for (let y = 0; y < height; y++) {
    for (let i = 0; i < width * 3; i++) {
      values[y * width * 3 + i] = Math.pow(Math.min(1, light[(height - 1 - y) * width * 3 + i] * gain), 1 / 2.2);
    }
  }
  const isBlurred = (left: number, top: number): boolean => {
    for (let y = top; y < Math.min(top + CELL, height - 1); y++) {
      for (let x = left; x < Math.min(left + CELL, width - 1); x++) {
        for (let at = (y * width + x) * 3, end = at + 3; at < end; at++) {
          if (Math.abs(values[at] - values[at + 3]) > SHARP_EDGE || Math.abs(values[at] - values[at + width * 3]) > SHARP_EDGE) {
            return false;
          }
        }
      }
    }
    return true;
  };
  const paint = (x: number, y: number, size: number, shades: number) => {
    const dither = ((BAYER[(y / size % 4) * 4 + x / size % 4] + 0.5) / 16 - 0.5) * 0.9;
    for (let channel = 0; channel < 3; channel++) {
      let sum = 0;
      for (let i = 0; i < size * size; i++) {
        sum += values[((y + Math.floor(i / size)) * width + x + i % size) * 3 + channel];
      }
      const value = clamp(Math.round(sum / (size * size) * (shades - 1) + dither), 0, shades - 1) / (shades - 1) * 255;
      for (let i = 0; i < size * size; i++) {
        image.data[((y + Math.floor(i / size)) * width + x + i % size) * 4 + channel] = value;
      }
    }
  };
  for (let top = 0; top < height; top += CELL) {
    for (let left = 0; left < width; left += CELL) {
      const size = isBlurred(left, top) ? 2 : 1;
      for (let i = 0; i < CELL * CELL / (size * size); i++) {
        paint(left + i % (CELL / size) * size, top + Math.floor(i / (CELL / size)) * size, size, size == 2 ? BLURRED_SHADES : SHADES);
      }
    }
  }
  for (let i = 3; i < image.data.length; i += 4) {
    image.data[i] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}
