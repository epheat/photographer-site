import Phaser from "phaser";
import { clamp, mix, mixColor, smoothstep } from "./random";
import { skyShader } from "./skyShader";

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

/** How wide the picture of the sky is. World3D needs a power of two for it. */
const SIZE = 2048;
const DUSK = 20.7, DAWN = 5.6;
const channels = (color: number) => [(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];

/** The sky, and all of the light that comes from it. */
export class Sky {
  /** The exposure value that suits the light outside right now. */
  ev = 12;
  /** The aurora is faint to the eye, and film catches a lot more of it. */
  throughCamera = false;
  /** Where a plane is, for the trail behind it. */
  readonly trail = { from: [0, 0], direction: [1, 0], head: 0, speed: 1 };
  private readonly picture: Phaser.GameObjects.Shader;
  private seconds = 0;
  private toSun = { x: 0, y: 1, z: 0 };
  private night = false;
  private light = lightAt(6);
  private painted = "";

  constructor(scene: Phaser.Scene, private world: Phaser.GameObjects.World3D) {
    if (scene.textures.exists("snap-sky")) {
      scene.textures.remove("snap-sky");
    }
    this.picture = scene.add.shader({
      name: "SnapSky",
      fragmentSource: skyShader,
      setupUniforms: (setUniform: (name: string, value: unknown) => void) => {
        const { light, toSun, trail } = this;
        setUniform("uTime", this.seconds);
        setUniform("uTop", channels(light.top));
        setUniform("uHorizon", channels(light.horizon));
        setUniform("uSunColor", channels(light.sun));
        setUniform("uAmbient", channels(light.ambient));
        setUniform("uToSun", [toSun.x, toSun.y, toSun.z]);
        setUniform("uSunlight", light.sunlight);
        setUniform("uMoon", this.night ? 1 : 0);
        setUniform("uStars", 1 - smoothstep(2, 6, light.ev));
        setUniform("uAurora", this.aurora * (this.throughCamera ? 1 : 0.28));
        setUniform("uClear", smoothstep(22, 23.2, light.hour) * (1 - smoothstep(26.6, 27.4, light.hour)));
        setUniform("uTrail", [...trail.from, ...trail.direction]);
        setUniform("uTrailHead", [trail.head, trail.speed]);
      },
    }, 0, 0, SIZE, SIZE / 2);
    this.picture.setRenderToTexture("snap-sky");
    world.setSky("snap-sky");
  }

  /** How strong the aurora is. It comes late, and not all at once. */
  get aurora(): number {
    const hour = this.light.hour;
    return smoothstep(22.2, 23.4, hour) * (1 - smoothstep(26.6, 27.4, hour)) * (0.72 + 0.28 * Math.sin(this.seconds * 0.05));
  }

  /** `hour` can go past 24, as the night does. `seconds` is the same time, counted in seconds of the game. */
  update(hour: number, seconds: number) {
    const light = this.light = { ...lightAt(hour % 24), hour };
    this.seconds = seconds;
    this.ev = light.ev;

    // the sun goes from east to west by way of the south, and the moon takes over at night
    const time = hour % 24;
    const night = this.night = time < DAWN || time > DUSK;
    const t = night ? ((time + 24 - DUSK) % 24) / (24 - DUSK + DAWN) : (time - DAWN) / (DUSK - DAWN);
    // both are weak when they change places, so that the shadows don't jump
    light.sunlight *= smoothstep(0, 0.025, t) * (1 - smoothstep(0.975, 1, t));
    const azimuth = mix(0.05, 0.95, t) * Math.PI;
    const altitude = Math.max(0.09, Math.sin(clamp(t, 0, 1) * Math.PI) * (night ? 0.6 : 1));
    this.toSun = { x: Math.cos(azimuth) * Math.cos(altitude), y: Math.sin(altitude), z: Math.sin(azimuth) * Math.cos(altitude) };
    this.world.setDirectionalLight(-this.toSun.x, -Math.max(0.22, this.toSun.y), -this.toSun.z, light.sun, light.sunlight);
    this.world.setAmbientColor(light.ambient);
    this.world.setFog(light.horizon, 60, 400);
    this.world.setBackgroundColor(light.horizon, 0);

    // the light has to change smoothly, but the picture only needs to be repainted a few times a second
    const wanted = `${Math.floor(seconds * 15)}|${this.throughCamera}`;
    if (this.painted != wanted) {
      this.painted = wanted;
      this.picture.renderImmediate();
    }
  }
}
