import { BAYER, BLURRED_SHADES, SHADES } from "./develop";
import { DEPTH_SCALE, FRAME, HEIGHT, WIDTH } from "./WorldView";

/**
 * Turns the 3D world into what the player sees: out of focus where it should be, with the focusing aids of the A-1 in the middle,
 * and then in few colors, for the retro look.
 *
 * Its blur is a good guess from a single picture. Photos don't use it, they work out the real thing.
 */
export const viewShader = `
precision highp float;
uniform sampler2D uMainSampler;
uniform float uCamera;    // 1 when looking through the viewfinder
uniform float uFocus;     // 1 / the focused distance
uniform float uBlur;      // the radius of the blur in pixels, for each dioptre out of focus
uniform float uPrism;     // how far the focusing aids move the picture, in pixels for each dioptre
varying vec2 outTexCoord;

const vec2 SIZE = vec2(${WIDTH}.0, ${HEIGHT}.0);
const vec2 CENTER = vec2(${(FRAME.x + FRAME.width / 2).toFixed(1)}, ${(HEIGHT - FRAME.y - FRAME.height / 2).toFixed(1)});
const float SPLIT = 17.0;
const float COLLAR = 27.0;
const float TAPS = 64.0;
const float WIDEST = 30.0;

vec3 toLight(vec3 color) {
  vec3 extra = max(vec3(0.0), color - 0.86) / 0.14;
  return pow(color, vec3(2.2)) * (1.0 + 2.5 * extra * extra);
}

vec4 look(vec2 pixel) {
  return texture2D(uMainSampler, clamp(pixel, vec2(0.5), SIZE - 0.5) / SIZE);
}

// how far out of focus a pixel is, in pixels. It's negative behind the focused distance
float defocus(vec4 pixel) {
  return (pixel.a / ${DEPTH_SCALE.toFixed(2)} - uFocus) * uBlur;
}

float misalignment(vec2 pixel) {
  return (look(pixel).a / ${DEPTH_SCALE.toFixed(2)} - uFocus) * uPrism;
}

vec3 throughLens(vec2 pixel) {
  vec4 middle = look(pixel);
  float middleSize = abs(defocus(middle));
  vec3 sum = toLight(middle.rgb);
  float reach = min(middleSize, WIDEST);
  // something close by, and out of focus, can spread over this pixel from a distance
  for (float i = 0.0; i < 18.0; i++) {
    float angle = i * 2.39996;
    float distance = WIDEST * sqrt((i + 0.5) / 18.0);
    vec4 tap = look(pixel + vec2(cos(angle), sin(angle)) * distance);
    float size = min(abs(defocus(tap)), WIDEST);
    if (tap.a > middle.a && size > distance) {
      reach = max(reach, size);
    }
  }
  if (reach < 0.6) {
    return sum;
  }
  float count = 1.0;
  for (float i = 1.0; i < TAPS; i++) {
    float angle = i * 2.39996;
    float distance = sqrt(i / TAPS) * reach;
    vec4 tap = look(pixel + vec2(cos(angle), sin(angle)) * distance);
    float size = min(abs(defocus(tap)), WIDEST);
    // something behind can't spread over what is sharp in front of it
    if (tap.a < middle.a) {
      size = min(size, middleSize * 2.0);
    }
    sum += mix(sum / count, toLight(tap.rgb), smoothstep(distance - 0.6, distance + 0.6, size));
    count += 1.0;
  }
  return sum / count;
}

float bayer(vec2 pixel) {
  vec2 cell = mod(pixel, 4.0);
  float index = floor(cell.y) * 4.0 + floor(cell.x);
  ${BAYER.map((value, i) => `if (index < ${i}.5) return ${((value + 0.5) / 16).toFixed(5)};`).join("\n  ")}
  return 0.5;
}

void main() {
  vec2 pixel = floor(outTexCoord * SIZE) + 0.5;
  vec3 color;
  float size = 1.0;
  float shades = ${(SHADES - 1).toFixed(1)};
  float fromCenter = distance(pixel, CENTER);
  if (uCamera < 0.5) {
    color = toLight(look(pixel).rgb);
  } else if (fromCenter < SPLIT) {
    // the two halves only line up when it's in focus
    float off = clamp(misalignment(pixel), -14.0, 14.0);
    float half_ = pixel.y > CENTER.y ? 1.0 : -1.0;
    color = toLight(look(pixel + vec2(off * half_, 0.0)).rgb);
    color *= abs(pixel.y - CENTER.y) < 0.6 ? 0.55 : 1.0;
  } else if (fromCenter < COLLAR) {
    // tiny prisms, which break up the picture until it's in focus
    vec2 cell = mod(floor(pixel / 2.0), 2.0) * 2.0 - 1.0;
    float off = clamp(misalignment(pixel) * 0.6, -9.0, 9.0);
    color = toLight(look(pixel + cell * off).rgb) * (1.0 - 0.1 * step(0.0, cell.x * cell.y));
  } else {
    // photos have larger pixels where they're blurred, so the viewfinder has too
    vec2 middle = (floor(pixel * 0.5) + 0.5) * 2.0;
    if (abs(defocus(look(middle))) > 1.6) {
      pixel = middle;
      size = 2.0;
      shades = ${(BLURRED_SHADES - 1).toFixed(1)};
    }
    color = throughLens(pixel) * 0.97;
  }
  if (uCamera > 0.5) {
    float ring = min(abs(fromCenter - SPLIT), abs(fromCenter - COLLAR));
    color *= ring < 0.55 ? 0.5 : 1.0;
  }
  color = pow(min(color, vec3(1.0)), vec3(1.0 / 2.2));
  color = floor(clamp(color + (bayer(floor(vec2(pixel.x, SIZE.y - pixel.y) / size)) - 0.5) * 0.9 / shades, 0.0, 1.0) * shades + 0.5) / shades;
  gl_FragColor = vec4(color, 1.0);
}
`;
