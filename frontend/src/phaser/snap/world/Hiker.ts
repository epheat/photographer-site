import Phaser from "phaser";
import { addModel, Model } from "./Model";
import { mix } from "./random";
import { Subject } from "./Subject";

type Mesh3D = Phaser.GameObjects.Mesh3D;

/** Where the player's body is, and what it's doing. */
export interface Stance {
  x: number, y: number, z: number, yaw: number, pitch: number,
  /** How far it walked, in metres, and how fast. */
  walked: number, speed: number,
  /** From 0, standing up, to 1. */
  crouch: number,
  seat?: "chair" | "bike",
}

export function mixStance(a: Stance, b: Stance, t: number): Stance {
  // getting on or off something isn't a movement
  return a.seat != b.seat ? b : {
    x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), yaw: mix(a.yaw, b.yaw, t), pitch: mix(a.pitch, b.pitch, t),
    walked: mix(a.walked, b.walked, t), speed: mix(a.speed, b.speed, t), crouch: mix(a.crouch, b.crouch, t), seat: b.seat,
  };
}

/** The player, as others would see them. It only shows in photos from the tripod. */
export class Hiker implements Subject {
  readonly name = "You";
  readonly radius = 0.92;
  present = false;
  x = 0;
  y = 0;
  z = 0;
  private readonly root: Mesh3D;
  private readonly torso: Mesh3D;
  private readonly head: Mesh3D;
  private readonly arms: Mesh3D[];
  private readonly thighs: Mesh3D[];
  private readonly shins: Mesh3D[];

  constructor(world: Phaser.GameObjects.World3D) {
    const JACKET = 0xc4562f, PANTS = 0x4d5648, PACK = 0x3c5f6b, SKIN = 0xd2a27e, HAT = 0x7a3b4a, BOOT = 0x4a3626;
    new Model().box([0, 0.29, 0], [0.4, 0.6, 0.25], JACKET, "canvas", 1.06).box([0, 0.32, 0.23], [0.34, 0.52, 0.22], PACK, "canvas", 0.86).tube([-0.22, 0.62, 0.24], [0.22, 0.62, 0.24], 0.08, 0.08, 0xb59a5c, "canvas", 7)
      .box([-0.13, 0.33, -0.135], [0.06, 0.5, 0.02], PACK).box([0.13, 0.33, -0.135], [0.06, 0.5, 0.02], PACK).create(world, "hiker-torso");
    new Model().tube([0, -0.06, 0], [0, 0.05, 0], 0.06, 0.06, SKIN, "plain", 6).box([0, 0.14, 0], [0.19, 0.23, 0.21], SKIN, "plain", 0.95).box([0, 0.27, 0.005], [0.22, 0.12, 0.24], HAT, "fur", 0.8)
      .box([0, 0.35, 0.01], [0.07, 0.07, 0.07], 0xe6dfcd, "fur").box([-0.045, 0.16, -0.105], [0.028, 0.03, 0.01], BOOT).box([0.045, 0.16, -0.105], [0.028, 0.03, 0.01], BOOT).box([0, 0.12, -0.115], [0.03, 0.05, 0.03], SKIN)
      .create(world, "hiker-head");
    new Model().tube([0, 0, 0], [0, -0.52, -0.03], 0.075, 0.055, JACKET, "canvas", 6).box([0, -0.57, -0.035], [0.07, 0.11, 0.08], SKIN).create(world, "hiker-arm");
    new Model().tube([0, 0.02, 0], [0, -0.42, 0], 0.095, 0.075, PANTS, "canvas", 6).create(world, "hiker-thigh");
    new Model().tube([0, 0, 0], [0, -0.36, 0], 0.075, 0.06, PANTS, "canvas", 6).box([0, -0.4, -0.035], [0.11, 0.11, 0.26], BOOT).create(world, "hiker-shin");
    this.torso = addModel(world, "hiker-torso");
    this.head = addModel(world, "hiker-head");
    this.arms = [-1, 1].map(() => addModel(world, "hiker-arm"));
    this.thighs = [-1, 1].map(() => addModel(world, "hiker-thigh"));
    this.shins = [-1, 1].map(() => addModel(world, "hiker-shin", 0, -0.42, 0));
    this.thighs.forEach((thigh, i) => thigh.add(this.shins[i]));
    this.root = world.addContainer(0, 0, 0, [this.torso, this.head, ...this.arms, ...this.thighs]);
    this.root.setVisible(false);
  }

  show(visible: boolean) {
    this.present = visible;
    this.root.setVisible(visible);
  }

  place({ x, y, z, yaw, pitch, walked, speed, crouch, seat }: Stance) {
    const sitting = seat == "chair", riding = seat == "bike";
    const hips = sitting ? 0.12 : riding ? 0.98 : mix(0.88, 0.5, crouch);
    // bent forward over the handlebars, or down to the ground
    const lean = riding ? -0.42 : sitting ? 0.05 : -0.35 * crouch;
    this.root.setPosition(x, y, z).setRotation(0, yaw, 0);
    this.torso.setPosition(0, hips, riding ? 0.28 : 0).setRotation(lean, 0, 0);
    const shoulders = { y: hips + 0.55 * Math.cos(lean), z: (riding ? 0.28 : 0) + 0.55 * Math.sin(lean) };
    this.head.setPosition(0, shoulders.y + 0.1, shoulders.z).setRotation(pitch * 0.6, 0, 0);
    const swing = Math.sin(walked / 0.8 * Math.PI) * Math.min(0.75, speed * 0.22);
    [-1, 1].forEach((side, i) => {
      this.arms[i].setPosition(side * 0.25, shoulders.y - 0.03, shoulders.z).setRotation(riding ? 1.15 : sitting ? 0.55 : -swing * side * 0.8 + 0.08, 0, side * 0.08);
      let thigh = swing * side + crouch * 1.35, shin = -Math.max(0, -swing * side) * 0.9 - crouch * 1.9;
      if (sitting) {
        [thigh, shin] = [1.45, -1.3];
      } else if (riding) {
        const pedal = walked * 0.9 + (i ? Math.PI : 0);
        [thigh, shin] = [0.85 + Math.sin(pedal) * 0.42, -1.15 - Math.cos(pedal) * 0.35];
      }
      this.thighs[i].setPosition(side * 0.11, hips, riding ? 0.28 : 0).setRotation(thigh, 0, 0);
      this.shins[i].setRotation(shin, 0, 0);
    });
    [this.x, this.y, this.z] = [x, y + (sitting ? 0.5 : 0.92 - crouch * 0.3), z];
  }
}
