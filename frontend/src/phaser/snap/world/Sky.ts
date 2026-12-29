import Phaser from "phaser";
import { clamp, fbm, mix, mixColor, random, smoothstep } from "./random";

interface Light {
  hour: number,
  top: number,
  horizon: number,
  sun: number,
  sunlight: number,
  ambient: number,
  /** The exposure value at ISO 100 that is right for this light. */
  ev: number,
}

const LIGHTS: Light[] = [
  { hour: 0, top: 0x0a1022, horizon: 0x1b2740, sun: 0x8fa6d8, sunlight: 0.3, ambient: 0x2c3550, ev: 1 },
  { hour: 5, top: 0x1b2748, horizon: 0x53506e, sun: 0x8fa6d8, sunlight: 0.25, ambient: 0x3a4260, ev: 4 },
  { hour: 6.2, top: 0x4a6b9c, horizon: 0xe3a583, sun: 0xffb27c, sunlight: 0.75, ambient: 0x65698a, ev: 9 },
  { hour: 8, top: 0x4f86bf, horizon: 0xc3d3d6, sun: 0xffe2b8, sunlight: 0.95, ambient: 0x7d8698, ev: 12 },
  { hour: 12, top: 0x4583c4, horizon: 0xb4cfdb, sun: 0xfff3dd, sunlight: 1, ambient: 0x858d9b, ev: 13 },
  { hour: 17, top: 0x4c80b8, horizon: 0xd2cdb8, sun: 0xffdca4, sunlight: 0.95, ambient: 0x7d8291, ev: 12 },
  { hour: 19.3, top: 0x4b5c8e, horizon: 0xe99b69, sun: 0xff9a5a, sunlight: 0.85, ambient: 0x64607c, ev: 9 },
  { hour: 20.6, top: 0x232c54, horizon: 0x7c5a70, sun: 0xb58aa8, sunlight: 0.35, ambient: 0x424564, ev: 5 },
  { hour: 21.6, top: 0x0c1328, horizon: 0x202c48, sun: 0x8fa6d8, sunlight: 0.3, ambient: 0x2f3854, ev: 2 },
  { hour: 24, top: 0x0a1022, horizon: 0x1b2740, sun: 0x8fa6d8, sunlight: 0.3, ambient: 0x2c3550, ev: 1 },
];

function lightAt(hour: number): Light {
  const next = Math.max(1, LIGHTS.findIndex(light => light.hour >= hour));
  const [a, b] = [LIGHTS[next - 1], LIGHTS[next]];
  const t = clamp((hour - a.hour) / (b.hour - a.hour), 0, 1);
  return {
    hour,
    top: mixColor(a.top, b.top, t),
    horizon: mixColor(a.horizon, b.horizon, t),
    sun: mixColor(a.sun, b.sun, t),
    sunlight: mix(a.sunlight, b.sunlight, t),
    ambient: mixColor(a.ambient, b.ambient, t),
    ev: mix(a.ev, b.ev, t),
  };
}

const WIDTH = 512, HEIGHT = 256;
const css = (color: number) => `#${color.toString(16).padStart(6, "0")}`;

/** The sky, and all of the light that comes from it. */
export class Sky {
  /** The exposure value that suits the light outside right now. */
  ev = 12;
  private texture: Phaser.Textures.CanvasTexture;
  private paintedAt = -1;
  private stars: [number, number, number][];

  constructor(scene: Phaser.Scene, private world: Phaser.GameObjects.World3D) {
    if (scene.textures.exists("snap-sky")) {
      scene.textures.remove("snap-sky");
    }
    this.texture = scene.textures.createCanvas("snap-sky", WIDTH, HEIGHT)!;
    const r = random(5);
    this.stars = Array.from({ length: 420 }, () => [r() * WIDTH, Math.acos(r()) / Math.PI * HEIGHT, r()]);
    this.update(6);
    world.setSky("snap-sky");
  }

  update(hour: number) {
    if (Math.abs(hour - this.paintedAt) < 0.05) {
      return;
    }
    this.paintedAt = hour;
    const light = lightAt(hour);
    this.ev = light.ev;

    // the sun goes from east to west by way of the south, and the moon takes over at night
    const night = hour < 5.6 || hour > 20.7;
    const t = night ? ((hour + 24 - 20.7) % 24) / 8.9 : (hour - 5.6) / 15.1;
    const azimuth = mix(0.05, 0.95, t) * Math.PI;
    const altitude = Math.max(0.09, Math.sin(clamp(t, 0, 1) * Math.PI) * (night ? 0.6 : 1));
    const toSun = { x: Math.cos(azimuth) * Math.cos(altitude), y: Math.sin(altitude), z: Math.sin(azimuth) * Math.cos(altitude) };
    this.world.setDirectionalLight(-toSun.x, -Math.max(0.22, toSun.y), -toSun.z, light.sun, light.sunlight);
    this.world.setAmbientColor(light.ambient);
    this.world.setFog(light.horizon, 60, 400);
    this.world.setBackgroundColor(light.horizon, 0);

    const c = this.texture.context;
    const gradient = c.createLinearGradient(0, 0, 0, HEIGHT / 2);
    gradient.addColorStop(0, css(light.top));
    gradient.addColorStop(0.55, css(mixColor(light.top, light.horizon, 0.45)));
    gradient.addColorStop(0.95, css(light.horizon));
    c.fillStyle = gradient;
    c.fillRect(0, 0, WIDTH, HEIGHT);

    const starlight = 1 - smoothstep(2, 6, light.ev);
    if (starlight > 0) {
      for (const [x, y, size] of this.stars) {
        c.fillStyle = `rgba(230, 236, 255, ${starlight * (0.35 + size * 0.65)})`;
        c.fillRect(Math.floor(x), Math.floor(y), size > 0.93 ? 2 : 1, 1);
      }
    }

    const sunX = (Math.atan2(toSun.x, -toSun.z) / (Math.PI * 2) + 0.5) * WIDTH;
    const sunY = Math.acos(toSun.y) / Math.PI * HEIGHT;
    const [red, green, blue] = [light.sun >> 16, (light.sun >> 8) & 255, light.sun & 255];
    // the picture wraps around, so what goes off one side comes back in on the other
    for (const x of [sunX - WIDTH, sunX, sunX + WIDTH]) {
      const glow = c.createRadialGradient(x, sunY, 0, x, sunY, night ? 18 : 60);
      glow.addColorStop(0, `rgba(${red}, ${green}, ${blue}, 0.75)`);
      glow.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
      c.fillStyle = glow;
      c.fillRect(0, 0, WIDTH, HEIGHT);
      c.fillStyle = night ? "#e8ecf8" : "#fffbe8";
      c.beginPath();
      c.arc(x, sunY, night ? 4 : 5, 0, Math.PI * 2);
      c.fill();
    }

    // clouds are flat patches with hard edges
    const cloud = mixColor(light.horizon, 0xffffff, 0.45 * light.sunlight);
    c.fillStyle = css(cloud);
    // they stay low, as the picture gets squeezed together towards its top
    for (let y = 72; y < 120; y += 2) {
      for (let x = 0; x < WIDTH; x += 2) {
        const angle = x / WIDTH * Math.PI * 2;
        // sampled around a circle, so that it has no seam
        const density = fbm(Math.cos(angle) * 4 + hour * 0.12 + 20 + y * 0.08, Math.sin(angle) * 4 + 7 - y * 0.08, 4);
        if (density > 0.2 && (density > 0.25 || (x + y) % 4 == 0)) {
          c.fillRect(x, y, 2, 2);
        }
      }
    }

    // mountain ranges in the distance, the furthest the palest
    for (const [i, range] of [{ height: 17, color: 0.72 }, { height: 9, color: 0.45 }].entries()) {
      c.fillStyle = css(mixColor(mixColor(0x33425c, light.ambient, 0.4), light.horizon, range.color));
      for (let x = 0; x < WIDTH; x++) {
        const angle = x / WIDTH * Math.PI * 2;
        const peak = Math.abs(fbm(Math.cos(angle) * 4 + i * 7, Math.sin(angle) * 4, 5)) * 1.9 + 0.35;
        const top = HEIGHT / 2 - peak * range.height;
        c.fillRect(x, top, 1, HEIGHT / 2 - top + 2);
      }
    }
    // what's below the horizon only shows in reflections
    c.fillStyle = css(mixColor(light.horizon, 0x31422f, 0.6));
    c.fillRect(0, HEIGHT / 2 + 2, WIDTH, HEIGHT / 2);
    this.texture.refresh();
  }
}
