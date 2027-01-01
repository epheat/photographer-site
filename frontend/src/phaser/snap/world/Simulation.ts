import Phaser from "phaser";
import { Chairlift } from "./Chairlift";
import { FallingTree } from "./FallingTree";
import { Bike } from "./Bike";
import { Lamps } from "./lamps";
import { createLandscape, Landscape, Obstacles } from "./landscape";
import { Plane } from "./Plane";
import { random } from "./random";
import { Sky } from "./Sky";
import { Subject, Visitor } from "./Subject";
import { CAMP, groundHeight } from "./terrain";
import { ATLAS } from "./textures";
import { Totem } from "./Totem";
import { Tripod } from "./Tripod";
import { createUnseen, Unseen } from "./unseen";
import { Wildlife } from "./wildlife";

export const WAKE_HOUR = 6.2;
/** Half past three in the night. The hours go on past 24, as it still is the same day for the player. */
export const SLEEP_HOUR = 27.5;
/** The old tree falls by itself at this time. */
const TREE_HOUR = 9;
/** It's light for 12 minutes, and then dark for almost 6. */
export const HOURS_PER_SECOND = 1 / 50;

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
  readonly lamps: Lamps;
  readonly plane: Plane;
  readonly totem: Totem;
  readonly tripod: Tripod;
  readonly bike: Bike;
  readonly unseen: Unseen[];
  readonly visitor: Visitor = { ...CAMP, disturbance: 8 };
  /** Where the camera is, which isn't always with the player. */
  readonly lens = { x: CAMP.x, z: CAMP.z };
  onTreeFalling = () => {};
  onTreeDown = () => {};
  private readonly flames: Phaser.GameObjects.Billboard3D[];
  private throughCamera = false;
  private readonly fire: Phaser.GameObjects.Light3D;

  constructor(scene: Phaser.Scene, world: Phaser.GameObjects.World3D) {
    this.landscape = createLandscape(world);
    this.lift = new Chairlift(world, this.landscape.obstacles);
    this.tree = new FallingTree(world);
    this.landscape.obstacles.push(this.tree.trunk);
    this.totem = new Totem(world, this.landscape.obstacles);
    this.wildlife = new Wildlife(world, new Obstacles(this.landscape.obstacles));
    this.sky = new Sky(scene, world);
    this.plane = new Plane(world, this.sky);
    this.lamps = new Lamps(world);
    this.tripod = new Tripod(world);
    this.bike = new Bike(world);
    this.unseen = createUnseen(world);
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
    this.bike.update(this.lift);
    this.lamps.update(this.time, this.hour);
    this.totem.update(dt, this.lens);
    this.plane.update(this.hour, HOURS_PER_SECOND);
    for (const thing of this.unseen) {
      const present = this.hour >= thing.from && this.hour < thing.to;
      if (present != thing.present) {
        thing.present = present;
        thing.show(present && this.throughCamera);
      }
      if (present) {
        thing.update(this.time, this.visitor);
      }
    }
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

  /** Everything that a photo can be about. */
  get subjects(): Subject[] {
    return [...this.wildlife.animals, ...this.unseen, this.plane, this.totem];
  }

  /** Some things only show through the camera, and others show better. */
  showThroughCamera(throughCamera: boolean) {
    if (throughCamera != this.throughCamera) {
      this.throughCamera = throughCamera;
      this.wildlife.showThroughCamera(throughCamera);
      this.unseen.forEach(thing => thing.show(thing.present && throughCamera));
      this.lamps.showThroughCamera(throughCamera);
      this.sky.throughCamera = throughCamera;
      this.updateSky();
    }
  }

  /** The light changes slowly, so only long exposures need this while they go on. */
  updateSky() {
    this.sky.update(this.hour, this.hour / HOURS_PER_SECOND);
  }

  dropTree() {
    this.tree.fall(this.time);
    this.onTreeFalling();
  }

  startDay() {
    this.hour = WAKE_HOUR;
    this.tree.reset();
    this.tripod.pickUp();
    this.bike.reset();
    this.wildlife.reset();
    this.updateSky();
  }
}
