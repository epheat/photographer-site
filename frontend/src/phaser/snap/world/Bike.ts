import Phaser from "phaser";
import type { Chairlift } from "./Chairlift";
import { addModel, Model } from "./Model";
import { mix } from "./random";
import { CAMP, groundHeight, Point } from "./terrain";

type Mesh3D = Phaser.GameObjects.Mesh3D;

const WHEEL = 0.35, HALF_BASE = 0.54;
const PARKED = { x: CAMP.x + 3.6, z: CAMP.z + 3.4, heading: 0.9 };

export interface BikePlace { x: number, y: number, z: number, heading: number, rolled: number, steer: number, lean: number }

export function mixBike(a: BikePlace, b: BikePlace, t: number): BikePlace {
  return {
    x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), heading: mix(a.heading, b.heading, t),
    rolled: mix(a.rolled, b.rolled, t), steer: mix(a.steer, b.steer, t), lean: mix(a.lean, b.lean, t),
  };
}

/** It stays where the player leaves it, until the next morning. `Player` does the riding. */
export class Bike implements Point {
  ridden = false;
  /** The chair of the lift it hangs on. */
  chair: number | undefined;
  speed = 0;
  place: BikePlace = { ...PARKED, y: 0, rolled: 0, steer: 0, lean: 0 };
  private readonly root: Mesh3D;
  private readonly front: Mesh3D;
  private readonly wheels: Mesh3D[];

  constructor(world: Phaser.GameObjects.World3D) {
    const PAINT = 0x3d7a5e, BLACK = 0x242424, METAL = 0xb4b8ba;
    const wheel = new Model();
    for (let i = 0; i < 14; i++) {
      const [a, b] = [i / 14 * Math.PI * 2, (i + 1) / 14 * Math.PI * 2];
      wheel.tube([0, Math.sin(a) * WHEEL * 0.95, Math.cos(a) * WHEEL * 0.95], [0, Math.sin(b) * WHEEL * 0.95, Math.cos(b) * WHEEL * 0.95], 0.028, 0.028, BLACK, "plain", 5);
      if (i % 2) {
        wheel.tube([0, 0, 0], [0, Math.sin(a) * WHEEL * 0.92, Math.cos(a) * WHEEL * 0.92], 0.006, 0.006, METAL, "plain", 3);
      }
    }
    wheel.tube([-0.05, 0, 0], [0.05, 0, 0], 0.03, 0.03, METAL, "plain", 6).create(world, "wheel");
    const hub: [number, number, number] = [0, WHEEL, HALF_BASE], pedals: [number, number, number] = [0, 0.31, 0.06], seat: [number, number, number] = [0, 0.84, 0.25], neck: [number, number, number] = [0, 0.86, -0.32];
    new Model().tube(pedals, seat, 0.022, 0.022, PAINT, "plain", 6).tube(seat, neck, 0.022, 0.022, PAINT, "plain", 6).tube(pedals, neck, 0.027, 0.027, PAINT, "plain", 6)
      .tube(pedals, hub, 0.015, 0.015, PAINT, "plain", 5).tube(seat, hub, 0.013, 0.013, PAINT, "plain", 5).tube(seat, [0, 0.95, 0.29], 0.015, 0.015, METAL, "plain", 5)
      .box([0, 0.98, 0.29], [0.15, 0.06, 0.27], 0x6b4630, "plain", 0.8).tube([-0.03, 0.31, 0.06], [0.03, 0.31, 0.06], 0.09, 0.09, METAL, "plain", 9)
      .box([0.12, 0.2, 0.06], [0.1, 0.03, 0.07], BLACK).box([-0.12, 0.42, 0.06], [0.1, 0.03, 0.07], BLACK).box([0, 0.73, 0.55], [0.17, 0.02, 0.4], METAL).create(world, "bike");
    // turns with the front wheel. It's made around the point that it turns on
    new Model().tube([0.055, WHEEL - 0.86, HALF_BASE * -1 + 0.32], [0.05, -0.12, -0.05], 0.015, 0.018, PAINT, "plain", 5).tube([-0.055, WHEEL - 0.86, HALF_BASE * -1 + 0.32], [-0.05, -0.12, -0.05], 0.015, 0.018, PAINT, "plain", 5)
      .tube([0, -0.14, -0.05], [0, 0.17, 0.02], 0.026, 0.022, PAINT, "plain", 6).tube([0, 0.17, 0.02], [0, 0.2, -0.07], 0.018, 0.018, METAL, "plain", 5).tube([-0.31, 0.24, 0.02], [0, 0.2, -0.07], 0.014, 0.014, METAL, "plain", 5)
      .tube([0.31, 0.24, 0.02], [0, 0.2, -0.07], 0.014, 0.014, METAL, "plain", 5).tube([-0.36, 0.245, 0.04], [-0.24, 0.23, 0], 0.021, 0.021, BLACK, "plain", 6).tube([0.36, 0.245, 0.04], [0.24, 0.23, 0], 0.021, 0.021, BLACK, "plain", 6)
      .tube([0, 0.05, -0.1], [0, 0.05, -0.17], 0.045, 0.06, METAL, "plain", 7).create(world, "handlebar");
    this.wheels = [addModel(world, "wheel", 0, WHEEL - 0.86, 0.32 - HALF_BASE), addModel(world, "wheel", 0, WHEEL, HALF_BASE)];
    this.front = addModel(world, "handlebar", ...neck);
    this.front.add(this.wheels[0]);
    this.root = world.addContainer(0, 0, 0, [addModel(world, "bike"), this.front, this.wheels[1]]);
    this.reset();
  }

  get x() { return this.place.x; }
  get z() { return this.place.z; }

  reset() {
    [this.ridden, this.chair, this.speed] = [false, undefined, 0];
    this.park({ ...PARKED, rolled: 0 });
  }

  /** Leaves it on its stand. */
  park({ x, z, heading, rolled }: { x: number, z: number, heading: number, rolled: number }) {
    this.speed = 0;
    this.ridden = false;
    this.draw(this.place = { x, y: groundHeight(x, z), z, heading, rolled, steer: 0.35, lean: 0.13 });
  }

  /** While it hangs on a chair, it moves with that. */
  update(lift: Chairlift) {
    if (this.chair != undefined) {
      const { x, y, z, rotation } = lift.seat(this.chair);
      this.draw(this.place = {
        x: x + Math.cos(rotation) * 0.95, y: y - 0.1, z: z - Math.sin(rotation) * 0.95, heading: rotation, rolled: this.place.rolled, steer: 0, lean: 0,
      }, 0);
    }
  }

  draw({ x, y, z, heading, rolled, steer, lean }: BikePlace, pitch?: number) {
    const [dx, dz] = [Math.sin(heading) * HALF_BASE, Math.cos(heading) * HALF_BASE];
    const slope = pitch ?? Math.atan2(groundHeight(x - dx, z - dz) - groundHeight(x + dx, z + dz), HALF_BASE * 2);
    this.root.setPosition(x, y, z).setRotation(slope, heading, lean);
    this.front.setRotation(0, steer, 0);
    this.wheels.forEach(wheel => wheel.rotationX = -rolled / WHEEL);
  }
}
