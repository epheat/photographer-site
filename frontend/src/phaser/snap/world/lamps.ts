import Phaser from "phaser";
import { addModel, Model } from "./Model";
import { MAST_HEIGHT } from "./structures";
import { BOATHOUSE, CAMP, groundHeight, LIFT_BOTTOM, LIFT_TOP, LOOKOUT, SEARCH_CAMP, WEATHER_STATION } from "./terrain";
import { ATLAS } from "./textures";

type World3D = Phaser.GameObjects.World3D;

interface Lamp {
  light: Phaser.GameObjects.Light3D,
  bulb: Phaser.GameObjects.Mesh3D,
  intensity: number,
  /** How it changes over time, from 0 to 1. */
  flicker: (time: number) => number,
  unseen: boolean,
}

const steady = (time: number) => 0.94 + 0.06 * Math.sin(time * 9) * Math.sin(time * 5.3);
/** Somebody should have a look at the wiring. */
const broken = (time: number) => Math.sin(time * 1.7) + Math.sin(time * 2.9) > 1.55 ? (Math.sin(time * 47) > 0 ? 1 : 0.15) : steady(time);
const blinking = (time: number) => time % 2.4 < 0.35 ? 1 : 0;

/** Every light that isn't the sun, the moon or the camp fire. They come on at dusk. */
export class Lamps {
  private readonly lamps: Lamp[] = [];
  private throughCamera = false;
  private dark = false;

  constructor(private world: World3D) {
    const IRON = 0x33383a;
    new Model().tube([0, -0.4, 0], [0, 2.9, 0], 0.07, 0.05, 0x7d6a50).tube([0, 2.8, 0], [0.55, 2.8, 0], 0.03, 0.03, IRON, "plain", 4).tube([0.5, 2.8, 0], [0.5, 2.6, 0], 0.01, 0.01, IRON, "plain", 4)
      .box([0.5, 2.58, 0], [0.24, 0.05, 0.24], IRON).box([0.5, 2.26, 0], [0.22, 0.04, 0.22], IRON).box([0.4, 2.42, 0.1], [0.02, 0.3, 0.02], IRON).box([0.6, 2.42, 0.1], [0.02, 0.3, 0.02], IRON)
      .box([0.4, 2.42, -0.1], [0.02, 0.3, 0.02], IRON).box([0.6, 2.42, -0.1], [0.02, 0.3, 0.02], IRON).create(world, "lamp-post");
    new Model().box([0, 0.17, 0], [0.22, 0.05, 0.22], IRON).box([0, -0.15, 0], [0.22, 0.05, 0.22], IRON).tube([0, 0.17, 0], [0, 0.32, 0], 0.012, 0.012, IRON, "plain", 4).create(world, "lantern");

    const WARM = 0xffb562;
    this.post(LIFT_BOTTOM.x + 5.4, LIFT_BOTTOM.z + 1.2, 2.6, WARM);
    this.post(LIFT_BOTTOM.x - 3.6, LIFT_BOTTOM.z + 3.4, 0.4, WARM);
    this.post(LIFT_TOP.x - 4.4, LIFT_TOP.z - 1.6, 0.5, WARM, broken);
    this.post(CAMP.x - 5.6, CAMP.z + 0.9, -0.6, WARM);
    this.post(34.95, 53.6, 1.2, WARM);
    this.post(BOATHOUSE.x + 3.4, BOATHOUSE.z - 3, 2.2, WARM, broken);
    this.lantern(BOATHOUSE.x, groundHeight(BOATHOUSE.x, BOATHOUSE.z) + 2.3, BOATHOUSE.z, WARM, 7);
    this.lantern(SEARCH_CAMP.x + 1.1, groundHeight(SEARCH_CAMP.x, SEARCH_CAMP.z) + 0.95, SEARCH_CAMP.z + 1.7, 0xcfe0a8, 6);
    this.add(WEATHER_STATION.x, groundHeight(WEATHER_STATION.x, WEATHER_STATION.z) + MAST_HEIGHT + 0.1, WEATHER_STATION.z, 0xff3a2a, 14, 1.4, 0.4, blinking);
    // nobody has been up there for years. The eye sees a dark window, and the camera doesn't
    const lookout = groundHeight(LOOKOUT.x, LOOKOUT.z) + 6.7;
    this.add(LOOKOUT.x + 0.78, lookout, LOOKOUT.z + 1.82, 0xffd9a0, 13, 1.7, 0.75, steady, true);
  }

  private post(x: number, z: number, turn: number, color: number, flicker = steady) {
    const y = groundHeight(x, z);
    addModel(this.world, "lamp-post", x, y, z).setRotation(0, turn, 0);
    this.add(x + Math.cos(turn) * 0.5, y + 2.42, z - Math.sin(turn) * 0.5, color, 14, 1.5, 0.2, flicker);
  }

  private lantern(x: number, y: number, z: number, color: number, radius: number) {
    addModel(this.world, "lantern", x, y, z);
    this.add(x, y, z, color, radius, 1.2, 0.2, steady);
  }

  private add(x: number, y: number, z: number, color: number, radius: number, intensity: number, size: number, flicker: Lamp["flicker"], unseen = false) {
    const bulb = this.world.addBillboard(x, y, z, ATLAS, "glow").setUpright(false).setOrigin(0.5, 0.5).setSize(size, size).setTint(color).setLighting(false).setCastShadow(false);
    this.lamps.push({ light: this.world.addLight(x, y, z, radius, color, 0).setVisible(false), bulb: bulb.setVisible(false), intensity, flicker, unseen });
  }

  update(time: number, hour: number) {
    const dark = hour > 19.4 || hour < 6.5;
    if (dark != this.dark) {
      this.dark = dark;
      this.showThroughCamera(this.throughCamera);
    }
    if (dark) {
      for (const { light, bulb, intensity, flicker } of this.lamps) {
        const strength = flicker(time);
        light.setIntensity(intensity * strength);
        // a bulb that is off is as dark as the glass around it, as it can't be half transparent
        bulb.setScale(strength < 0.05 ? 0.001 : 1);
      }
    }
  }

  showThroughCamera(throughCamera: boolean) {
    this.throughCamera = throughCamera;
    for (const { light, bulb, unseen } of this.lamps) {
      const on = this.dark && (!unseen || throughCamera);
      light.setVisible(on);
      bulb.setVisible(on);
    }
  }
}
