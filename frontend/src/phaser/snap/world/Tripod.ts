import Phaser from "phaser";
import type { Pose } from "../camera/WorldView";
import { addModel, Model } from "./Model";
import { clamp } from "./random";
import { groundHeight } from "./terrain";

/** The tripod with the camera on it. The player can walk away from it, and release the shutter from anywhere. */
export class Tripod {
  placed = false;
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  pitch = 0;
  private readonly legs: Phaser.GameObjects.Mesh3D;
  private readonly camera: Phaser.GameObjects.Mesh3D;

  constructor(world: Phaser.GameObjects.World3D) {
    const BLACK = 0x2a2a2c, METAL = 0xa9adb0;
    // made for a height of 1, and stretched to the height it's put up at
    const legs = new Model().tube([0, 0.62, 0], [0, 0.96, 0], 0.02, 0.02, METAL, "plain", 5).box([0, 0.88, 0], [0.11, 0.05, 0.11], BLACK);
    for (let i = 0; i < 3; i++) {
      const angle = i / 3 * Math.PI * 2;
      legs.tube([Math.sin(angle) * 0.36, 0, Math.cos(angle) * 0.36], [Math.sin(angle) * 0.03, 0.88, Math.cos(angle) * 0.03], 0.012, 0.02, i ? METAL : BLACK, "plain", 5);
    }
    legs.create(world, "tripod");
    new Model().box([0, 0, 0], [0.24, 0.13, 0.08], BLACK).box([0, 0.075, 0], [0.24, 0.035, 0.08], METAL).box([0, 0.105, 0], [0.09, 0.05, 0.08], METAL)
      .tube([0, -0.005, -0.03], [0, -0.005, -0.15], 0.055, 0.06, BLACK, "plain", 8).box([0, -0.09, 0], [0.09, 0.05, 0.09], BLACK).create(world, "camera");
    this.legs = addModel(world, "tripod");
    this.camera = addModel(world, "camera");
    this.show(true);
  }

  put({ x, y, z, yaw, pitch }: Pose) {
    [this.placed, this.x, this.y, this.z, this.yaw, this.pitch] = [true, x, y, z, yaw, pitch];
    const ground = groundHeight(x, z);
    this.legs.setPosition(x, Math.min(ground, y - 0.3), z).setScale(1, Math.max(0.3, y - ground - 0.08), 1).setRotation(0, yaw, 0);
    this.show(true);
  }

  pickUp() {
    this.placed = false;
    this.show(true);
  }

  look(dx: number, dy: number) {
    this.yaw -= dx;
    this.pitch = clamp(this.pitch - dy, -1.45, 1.45);
  }

  /** It isn't in its own pictures. */
  show(visible: boolean) {
    this.legs.setVisible(this.placed && visible);
    this.camera.setVisible(this.placed && visible).setPosition(this.x, this.y, this.z).setRotation(this.pitch, this.yaw, 0);
  }

  get pose(): Pose {
    return { x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch, roll: 0 };
  }
}
