/**
 * Paints the whole sky as a panorama: the sun or the moon, stars, clouds, the aurora, the trail of a plane, and far mountains.
 * It's drawn in the same layout that World3D uses for a sky, so it also shows in the reflections on the water.
 */
export const skyShader = `
precision highp float;
uniform float uTime;        // seconds since midnight, at the speed of the game's clock
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform vec3 uToSun;
uniform float uSunlight;
uniform float uMoon;        // 1 if it's the moon
uniform float uStars;
uniform float uAurora;
uniform float uClear;       // 1 when the clouds make room for the aurora
uniform vec4 uTrail;        // where the plane came from, and which way it flies, as seen from above
uniform vec2 uTrailHead;    // how far it got, and its speed
varying vec2 outTexCoord;

const float PI = 3.14159265;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 cell = floor(p), f = p - cell;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), f.x), f.y) * 2.0 - 1.0;
}

const mat2 TURN = mat2(1.6, 1.2, -1.2, 1.6);

float fbm3(vec2 p) {
  return noise(p) * 0.5 + noise(TURN * p + 7.3) * 0.25 + noise(TURN * TURN * p + 3.1) * 0.125;
}

float fbm5(vec2 p) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += noise(p) * size;
    p = TURN * p + 7.3;
    size *= 0.5;
  }
  return sum;
}

// round lumps with creases in between
float lumps(vec2 p) {
  return abs(noise(p)) * 0.52 + abs(noise(TURN * p + 7.3)) * 0.27 + abs(noise(TURN * TURN * p + 3.1)) * 0.14 + abs(noise(TURN * TURN * TURN * p)) * 0.08;
}

// how thick the clouds are over a place. Below 0 there are none
float cloud(vec2 p, float cover) {
  vec2 q = p * 1.15 + vec2(uTime * 0.013, uTime * 0.005);
  // bends the noise by other noise that moves on its own, so that the clouds keep changing shape
  vec2 bend = vec2(noise(q * 1.3 + uTime * 0.0031), noise(q * 1.3 + 19.0 - uTime * 0.0027)) * 0.22;
  return fbm3(q + bend) * 0.95 + (lumps(q * 2.3 + bend + uTime * 0.004) - 0.3) * 0.62 + 0.2 * noise(q * 0.4 + 4.0) - cover;
}

vec3 stars(vec3 d) {
  // they all turn around the pole, which is as high in the north as the forest is
  vec3 pole = vec3(0.0, 0.731, -0.682), east = vec3(1.0, 0.0, 0.0), other = cross(pole, east);
  float angle = atan(dot(d, other), dot(d, east)) + uTime * 0.0048;
  float down = acos(clamp(dot(d, pole), -1.0, 1.0));
  float rows = 58.0;
  float row = floor(down / PI * rows);
  float columns = max(3.0, floor(2.0 * rows * sin((row + 0.5) / rows * PI)));
  float across = fract(angle / (2.0 * PI)) * columns;
  vec2 cell = vec2(floor(across), row);
  float size = hash(cell + 5.1);
  if (size < 0.72) {
    return vec3(0.0);
  }
  vec2 place = vec2(hash(cell + 1.7), hash(cell + 9.2)) * 0.7 + 0.15;
  vec2 off = (vec2(fract(across), fract(down / PI * rows)) - place) * (PI / rows);
  float bright = pow((size - 0.72) / 0.28, 3.0);
  float light = step(length(off), 0.0021 + 0.0026 * bright) * (0.35 + 0.65 * bright);
  return light * mix(vec3(1.0, 0.86, 0.72), vec3(0.78, 0.87, 1.0), hash(cell + 3.3));
}

// curtains of light, which hang over the mountains in the north
vec3 aurora(vec3 d) {
  float t = uTime * 0.02;
  vec3 sum = vec3(0.0);
  for (float i = 0.0; i < 3.0; i++) {
    float angle = atan(d.x, -d.z);
    float fold = fbm3(vec2(angle * 2.2 + i * 5.0 + t * 0.7, t * 0.5 + i * 3.0));
    float bottom = 0.16 + i * 0.13 + fold * 0.2 + 0.03 * sin(angle * 9.0 + t * 3.0);
    float up = (d.y - bottom) / (0.32 + 0.12 * i);
    // sharp at the bottom, and fading out towards the top
    float curtain = smoothstep(-0.05, 0.03, up) * pow(max(0.0, 1.0 - up), 2.2) * step(up, 1.0);
    float rays = 0.55 + 0.45 * noise(vec2(angle * 34.0 + fold * 16.0, t * 2.0 + i * 7.0));
    float patches = 0.3 + 0.7 * smoothstep(-0.4, 0.3, noise(vec2(angle * 1.7 - t * 0.6 + i * 11.0, t * 0.35)));
    vec3 color = mix(vec3(0.16, 1.0, 0.5), vec3(0.62, 0.22, 0.95), smoothstep(0.1, 0.75, up));
    sum += color * curtain * rays * patches * (1.0 - i * 0.22);
  }
  return sum * smoothstep(0.75, 0.0, d.z);
}

float ridge(float angle, float seed) {
  vec2 p = vec2(cos(angle), sin(angle)) * 4.0 + seed;
  return 1.0 - abs(noise(p) * 0.62 + noise(p * 2.1 + 3.0) * 0.3 + noise(p * 4.3) * 0.16 + noise(p * 9.0) * 0.08 + noise(p * 19.0) * 0.04);
}

void main() {
  float angle = (outTexCoord.x - 0.5) * 2.0 * PI, down = (1.0 - outTexCoord.y) * PI;
  vec3 d = vec3(sin(angle) * sin(down), cos(down), -cos(angle) * sin(down));
  // what's below the horizon only shows in reflections
  vec3 below = mix(uHorizon, vec3(0.19, 0.26, 0.18), 0.6);
  if (d.y < -0.03) {
    gl_FragColor = vec4(below, 1.0);
    return;
  }
  vec3 color = mix(uHorizon, uTop, smoothstep(0.0, 0.75, sqrt(max(d.y, 0.0))));
  float toSun = dot(d, uToSun);
  float glow = pow(max(toSun, 0.0), uMoon > 0.5 ? 60.0 : 14.0) * 0.55 + pow(max(toSun, 0.0), 220.0) * 0.4;
  vec3 light = mix(uSunColor, vec3(1.0), 0.25);

  color += stars(d) * uStars * (1.0 - glow) * smoothstep(0.02, 0.2, d.y);
  color += aurora(d) * uAurora * 1.7;
  color = mix(color, uSunColor, min(1.0, glow * uSunlight * 1.1));
  float off = acos(clamp(toSun, -1.0, 1.0));
  if (off < 0.031) {
    vec3 across = d - uToSun * toSun;
    float spots = uMoon * step(0.1, noise(across.xy * 95.0 + 2.0)) * 0.14;
    color = mix(vec3(1.0, 0.985, 0.91), vec3(0.91, 0.93, 0.98), uMoon) - spots;
  }

  if (d.y > 0.0) {
    // high up, thin and stretched by the wind
    vec2 high = d.xz / (d.y + 0.12);
    float streaks = fbm5(vec2(high.x * 0.5 + high.y * 0.35, high.y * 2.0 - high.x * 0.9) + uTime * 0.0022 + 0.7 * fbm3(high * 0.6));
    float thin = smoothstep(0.12, 0.5, streaks) * 0.5 * smoothstep(0.03, 0.2, d.y);
    color = mix(color, mix(uHorizon, light, 0.35 + 0.5 * uSunlight), thin * (1.0 - 0.72 * uStars));

    if (uTrailHead.x > 0.0 && d.y > 0.05) {
      vec2 p = d.xz / d.y - uTrail.xy;
      float along = dot(p, uTrail.zw), side = dot(p, vec2(-uTrail.w, uTrail.z));
      float age = (uTrailHead.x - along) / uTrailHead.y;
      if (along > 0.0 && age > 0.3) {
        float width = 0.007 + 0.00042 * age;
        side += noise(vec2(along * 3.0, age * 0.02)) * 0.0011 * age;
        // it leaves the engines as two lines, which grow into one
        float two = abs(abs(side) - 0.0065) / 0.004;
        float shape = age < 7.0 ? 1.0 - smoothstep(0.7, 1.0, two) : 1.0 - smoothstep(0.55, 1.0, abs(side) / width);
        float torn = smoothstep(-0.7, 0.3, noise(vec2(along * 13.0, side * 60.0)) + 1.0 - age / 60.0);
        color = mix(color, mix(light, vec3(1.0), 0.3) * (0.35 + 0.65 * uSunlight), shape * torn * (1.0 - smoothstep(60.0, 150.0, age)) * 0.92);
      }
    }

    // some hours are clearer than others, and the nights are clear enough for the stars
    float cover = 0.12 + 0.08 * sin(uTime * 0.021 + 1.0) + 0.14 * uStars + 0.17 * uClear;
    vec2 p = d.xz / (d.y + 0.09);
    float thick = cloud(p, cover);
    if (thick > 0.0) {
      vec2 sideways = normalize(uToSun.xz + 0.0001) * 0.09;
      float lit = clamp(0.5 + (thick - cloud(p + sideways, cover)) * 2.4, 0.0, 1.0);
      // in a few steps, as if they were painted
      lit = floor(lit * 5.0 + 0.5) / 5.0;
      // dark where they're thick, with a bright rim against the sun
      vec3 shade = mix(uAmbient * 1.12, uHorizon, 0.38);
      vec3 bright = mix(light, vec3(1.0), 0.35 * uSunlight) * (0.3 + 0.75 * uSunlight);
      vec3 puff = mix(shade, bright, lit * (1.0 - 0.45 * smoothstep(0.12, 0.5, thick)));
      puff += uSunColor * pow(max(toSun, 0.0), 9.0) * (1.0 - smoothstep(0.0, 0.16, thick)) * 0.6 * uSunlight;
      puff = mix(uHorizon, puff, smoothstep(0.02, 0.2, d.y));
      color = mix(color, min(puff, 1.0), smoothstep(0.0, 0.035, thick) * smoothstep(0.015, 0.07, d.y));
    }
  }

  // mountain ranges in the distance, the furthest the palest
  for (float i = 0.0; i < 2.0; i++) {
    float height = i < 0.5 ? 0.2 : 0.105, seed = i * 7.0 + 2.0;
    float top = pow(ridge(angle, seed), 2.0) * height;
    if (d.y < top) {
      float facing = (ridge(angle + 0.012, seed) - ridge(angle - 0.012, seed)) * 9.0 * sign(cos(angle) * uToSun.x + sin(angle) * uToSun.z);
      vec3 rock = mix(vec3(0.2, 0.26, 0.36), uAmbient, 0.4) + clamp(facing, -0.5, 1.0) * uSunColor * uSunlight * 0.16;
      float snow = smoothstep(0.55, 0.75, (d.y + noise(vec2(angle * 60.0, d.y * 90.0)) * 0.018) / height);
      rock = mix(rock, (uAmbient + uSunColor * uSunlight * 0.5) * 0.95, snow * 0.8);
      color = mix(rock, uHorizon, i < 0.5 ? 0.62 : 0.36);
    }
  }
  gl_FragColor = vec4(min(color, 1.0), 1.0);
}
`;
