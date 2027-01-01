import Phaser from "phaser";
import { addModel, Model } from "./Model";
import { Obstacle } from "./landscape";
import { mix } from "./random";
import { groundHeight, LIFT_BOTTOM, LIFT_TOP } from "./terrain";
import { ATLAS } from "./textures";

type World3D = Phaser.GameObjects.World3D;

const SPEED = 2.4;
const HALF_GAUGE = 1.7;
/** From the cable down to the seat. */
const HANGER = 2.5;
const SPACING = 13;

export type LiftEnd = "bottom" | "top";

/** Chairs go up on one side, around the wheel at the top, and down on the other side. Their place only depends on the time. */
export class Chairlift {
  readonly length = Math.hypot(LIFT_TOP.x - LIFT_BOTTOM.x, LIFT_TOP.z - LIFT_BOTTOM.z);
  private readonly turn = Math.PI * HALF_GAUGE;
  private readonly loop = 2 * (this.length + this.turn);
  private readonly along = { x: (LIFT_TOP.x - LIFT_BOTTOM.x) / this.length, z: (LIFT_TOP.z - LIFT_BOTTOM.z) / this.length };
  private readonly supports: { at: number, y: number }[];
  private readonly chairs: Phaser.GameObjects.Mesh3D[] = [];
  private readonly wheels: Phaser.GameObjects.Mesh3D[] = [];
  private travelled = 0;

  constructor(world: World3D, obstacles: Obstacle[]) {
    const ground = (at: number) => groundHeight(...this.ground(at, 0));
    // the towers on both sides of the cliff keep the chairs clear of it
    const towers = [{ at: 13, height: 7 }, { at: 34, height: 9 }, { at: 55, height: 14 }, { at: 76, height: 8.5 }, { at: this.length - 11, height: 6.5 }];
    this.supports = [
      { at: 0, y: ground(0) + HANGER + 0.75 },
      ...towers.map(({ at, height }) => ({ at, y: ground(at) + height })),
      { at: this.length, y: ground(this.length) + HANGER + 0.75 },
    ];

    const STEEL = 0x8f9a9a, PAINT = 0x3f6f66;
    for (const [i, { at, y }] of this.supports.entries()) {
      const [x, z] = this.ground(at, 0);
      const base = groundHeight(x, z);
      const station = i == 0 || i == this.supports.length - 1;
      const key = `lift-tower${i}`;
      const height = y - base;
      const model = new Model().tube([0, -1, 0], [0, height + 0.3, 0], station ? 0.3 : 0.24, 0.17, station ? PAINT : STEEL, "plain", 8);
      if (station) {
        model.box([0, height + 0.5, 0], [2.2, 0.5, 2.6], PAINT);
      } else {
        model.box([0, height + 0.12, 0], [HALF_GAUGE * 2 + 0.5, 0.2, 0.25], STEEL);
      }
      model.create(world, key);
      addModel(world, key, x, base, z).setRotation(0, this.heading, 0);
      obstacles.push({ x, z, radius: 0.4 });
      if (station) {
        this.wheels.push(world.addCylinder(x, y + 0.08, z, HALF_GAUGE, 0.12, ATLAS, "planks", 14).setTint(0x7a7f80));
      }
    }

    const [hutX, hutZ] = this.ground(-3, 5.5);
    new Model().box([0, 1.1, 0], [2.6, 2.6, 2.2], 0x8b6f4f, "planks").box([0, 2.6, 0], [3.3, 0.5, 2.9], 0x4a5d58, "planks", 0.5)
      .box([-1.29, 1.4, 0], [0.08, 0.8, 1.3], 0x27343a).create(world, "lift-hut");
    addModel(world, "lift-hut", hutX, groundHeight(hutX, hutZ), hutZ);
    obstacles.push({ x: hutX, z: hutZ, radius: 1.6 });

    for (const side of [-1, 1]) {
      for (let at = 0; at < this.length - 0.1; at += 3) {
        const next = Math.min(this.length, at + 3);
        const [x1, z1] = this.ground(at, side * HALF_GAUGE), [x2, z2] = this.ground(next, side * HALF_GAUGE);
        const y1 = this.cableHeight(at), y2 = this.cableHeight(next);
        world.addBox((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, 0.05, 0.05, Math.hypot(next - at, y2 - y1), ATLAS, "plain")
          .setTint(0x33383a).lookAt(x2, y2, z2);
      }
    }

    new Model().tube([0, 0, 0], [0, -1.7, 0.35], 0.04, 0.04, STEEL, "plain", 4).box([0, -HANGER - 0.02, 0], [1.25, 0.08, 0.5], 0x9a4a35, "planks")
      .box([0, -HANGER + 0.3, 0.28], [1.25, 0.5, 0.07], 0x9a4a35, "planks").box([0, -1.7, 0.33], [1.25, 0.05, 0.05], STEEL)
      .box([-0.62, -2.1, 0.33], [0.05, 0.85, 0.05], STEEL).box([0.62, -2.1, 0.33], [0.05, 0.85, 0.05], STEEL)
      // the hook on its side is for a bike
      .box([0.82, -1.7, 0.33], [0.42, 0.05, 0.05], STEEL).box([0.95, -1.7, 0.05], [0.05, 0.05, 0.56], STEEL).box([0.95, -1.64, -0.22], [0.05, 0.12, 0.05], STEEL).create(world, "chair");
    for (let i = 0; i < Math.floor(this.loop / SPACING); i++) {
      this.chairs.push(addModel(world, "chair").setDoubleSided());
    }
    this.update(0);
  }

  /** The way up the mountain, as the rotation of a mesh. */
  private get heading(): number {
    return Math.atan2(-this.along.x, -this.along.z);
  }

  /** The place on the ground this far up the line, and this far to its right. */
  private ground(at: number, right: number): [number, number] {
    return [LIFT_BOTTOM.x + this.along.x * at - this.along.z * right, LIFT_BOTTOM.z + this.along.z * at + this.along.x * right];
  }

  private cableHeight(at: number): number {
    const next = Math.max(1, this.supports.findIndex(support => support.at >= at));
    const [a, b] = [this.supports[next - 1], this.supports[next < 1 ? this.supports.length - 1 : next]];
    const t = (at - a.at) / (b.at - a.at);
    return mix(a.y, b.y, t) - t * (1 - t) * (b.at - a.at) * 0.09;
  }

  private place(distance: number): { x: number, y: number, z: number, rotation: number } {
    const d = ((distance % this.loop) + this.loop) % this.loop;
    let at: number, right: number, rotation = this.heading;
    if (d < this.length) {
      [at, right] = [d, HALF_GAUGE];
    } else if (d < this.length + this.turn) {
      const angle = (d - this.length) / HALF_GAUGE;
      [at, right] = [this.length + Math.sin(angle) * HALF_GAUGE, Math.cos(angle) * HALF_GAUGE];
      rotation += angle;
    } else if (d < 2 * this.length + this.turn) {
      [at, right] = [2 * this.length + this.turn - d, -HALF_GAUGE];
      rotation += Math.PI;
    } else {
      const angle = (d - 2 * this.length - this.turn) / HALF_GAUGE;
      [at, right] = [-Math.sin(angle) * HALF_GAUGE, -Math.cos(angle) * HALF_GAUGE];
      rotation += Math.PI + angle;
    }
    const [x, z] = this.ground(at, right);
    return { x, y: this.cableHeight(Math.max(0, Math.min(this.length, at))), z, rotation };
  }

  update(time: number) {
    this.travelled = time * SPEED;
    this.chairs.forEach((chair, i) => {
      const { x, y, z, rotation } = this.place(this.travelled + i * this.loop / this.chairs.length);
      chair.setPosition(x, y, z).setRotation(Math.sin(time * 1.1 + i * 2) * 0.03, rotation, 0);
    });
    this.wheels.forEach(wheel => wheel.setRotation(0, this.travelled / HALF_GAUGE, 0));
  }

  /** Where to stand to get on. */
  boardingPoint(end: LiftEnd): { x: number, z: number } {
    const [x, z] = end == "bottom" ? this.ground(1.5, HALF_GAUGE) : this.ground(this.length - 1.5, -HALF_GAUGE);
    return { x, z };
  }

  private distanceOf(chair: number): number {
    return (this.travelled + chair * this.loop / this.chairs.length) % this.loop;
  }

  /** The chair that is passing the place where people get on. */
  arrivingChair(end: LiftEnd): number | undefined {
    const from = end == "bottom" ? 1 : this.length + this.turn + 1;
    const chair = this.chairs.findIndex((_, i) => Math.abs(this.distanceOf(i) - from) < 0.6);
    return chair < 0 ? undefined : chair;
  }

  /** Where the end is that this chair has just reached, if it has. */
  arrivedAt(chair: number): LiftEnd | undefined {
    const d = this.distanceOf(chair);
    return Math.abs(d - (this.length - 1.2)) < 1 ? "top" : Math.abs(d - (2 * this.length + this.turn - 1.2)) < 1 ? "bottom" : undefined;
  }

  seat(chair: number): { x: number, y: number, z: number, rotation: number } {
    const { x, y, z, rotation } = this.place(this.distanceOf(chair));
    return { x, y: y - HANGER, z, rotation };
  }

  /** Where people walk to when they get off. */
  exitPoint(end: LiftEnd): { x: number, z: number } {
    const [x, z] = end == "bottom" ? this.ground(-3.4, -2) : this.ground(this.length + 1, 4.4);
    return { x, z };
  }
}
