import Phaser from "phaser";
import { Chairlift } from "./Chairlift";
import { FallingTree } from "./FallingTree";
import { createLandscape, Landscape } from "./landscape";
import { random } from "./random";
import { Sky } from "./Sky";
import { Visitor } from "./Subject";
import { CAMP, groundHeight } from "./terrain";
import { ATLAS } from "./textures";
import { Wildlife } from "./wildlife";

export const WAKE_HOUR = 6.2;
export const SLEEP_HOUR = 23;
/** The old tree falls by itself at this time. */
const TREE_HOUR = 9;
/** A second is a minute, so a day takes about 17 minutes. */
const HOURS_PER_SECOND = 1 / 60;

/**
 * Everything that happens in the world. It only moves on in `step`, by any amount of time, so that the camera can go through
 * an exposure in slices as thin as it needs, and see everything move in them just as it does in between photos.
 */
export class Simulation {
  /** Seconds since the start of the game, which go on from day to day. */
  time = 0;
  hour = WAKE_HOUR;
  readonly landscape: Landscape;
  readonly lift: Chairlift;
  readonly tree: FallingTree;
  readonly wildlife: Wildlife;
  readonly sky: Sky;
  readonly visitor: Visitor = { ...CAMP, disturbance: 8 };
  onTreeFalling = () => {};
  onTreeDown = () => {};
  private readonly flames: Phaser.GameObjects.Billboard3D[];
  private readonly fire: Phaser.GameObjects.Light3D;

  constructor(scene: Phaser.Scene, world: Phaser.GameObjects.World3D) {
    this.landscape = createLandscape(world);
    this.lift = new Chairlift(world, this.landscape.obstacles);
    this.tree = new FallingTree(world);
    this.landscape.obstacles.push(this.tree.trunk);
    this.wildlife = new Wildlife(world);
    this.sky = new Sky(scene, world);
    const y = groundHeight(CAMP.x, CAMP.z);
    const r = random(3);
    this.flames = Array.from({ length: 5 }, () => world.addBillboard(CAMP.x + (r() - 0.5) * 0.5, y + 0.1, CAMP.z + (r() - 0.5) * 0.5, ATLAS, "flame")
      .setLighting(false).setCastShadow(false));
    this.fire = world.addLight(CAMP.x, y + 0.9, CAMP.z, 11, 0xff9a4d, 1.5);
  }

  /** `clock` makes the time of day go faster than everything else, to sit by the fire until the evening. */
  step(dt: number, clock = 1) {
    this.time += dt;
    this.hour += dt * HOURS_PER_SECOND * clock;
    if (this.hour >= TREE_HOUR && this.tree.standing) {
      this.dropTree();
    }
    this.landscape.update(this.time);
    this.lift.update(this.time);
    this.wildlife.update(dt, this.time, this.hour, this.visitor);
    if (this.tree.update(this.time)) {
      this.onTreeDown();
    }
    this.flames.forEach((flame, i) => {
      const flicker = Math.sin(this.time * (9 + i * 2.3) + i * 2) * 0.5 + Math.sin(this.time * (17 + i) + i) * 0.5;
      flame.setSize(0.42 + flicker * 0.06, 0.62 + i * 0.05 + flicker * 0.2);
    });
    this.fire.setIntensity(1.5 + Math.sin(this.time * 11) * 0.12 + Math.sin(this.time * 7.3) * 0.12);
  }

  /** The light changes too slowly to do this within an exposure. */
  updateSky() {
    this.sky.update(this.hour);
  }

  dropTree() {
    this.tree.fall(this.time);
    this.onTreeFalling();
  }

  startDay() {
    this.hour = WAKE_HOUR;
    this.tree.reset();
    this.wildlife.reset();
    this.updateSky();
  }
}
