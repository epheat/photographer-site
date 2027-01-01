import Phaser from "phaser";
import { addModel, Model } from "./Model";
import type { Obstacle } from "./landscape";
import { clamp } from "./random";
import { Subject } from "./Subject";
import { groundHeight, Point, TOTEM } from "./terrain";

const HEIGHT = 4.9;

/**
 * A carved pole which always turns its faces to the camera. So the only way to see its back is to leave the camera behind on the
 * tripod, and walk around it. No photo can ever show what's there.
 */
export class Totem implements Subject {
  readonly name = "The carved pole";
  readonly radius = HEIGHT / 2;
  readonly present = true;
  readonly x = TOTEM.x;
  readonly z = TOTEM.z;
  readonly y = groundHeight(TOTEM.x, TOTEM.z) + HEIGHT / 2;
  readonly note = [
    "It watches the camera, not me. It took me days to work that out. I left mine by the trail and walked around, and it let me. So I'll put this here, where no picture will ever show it.",
    "I can't hold the pen well anymore. My hands don't close the way they did.",
    "If you find tracks that lead out of my tent, don't follow them to catch me. Just say my name. I might still look up.",
    "Wren",
  ].join("\n\n");
  private heading = 0;
  private readonly mesh: Phaser.GameObjects.Mesh3D;

  constructor(world: Phaser.GameObjects.World3D, obstacles: Obstacle[]) {
    const WOOD = 0x9a7d5c, RED = 0xa3402f, BLACK = 0x26221f, WHITE = 0xe6dfcd, TEAL = 0x3f7a74;
    const model = new Model().tube([0, -0.5, 0], [0, HEIGHT, 0], 0.47, 0.38, WOOD, "bark", 9);
    // the faces of four animals on top of each other, made up for this game. Each has the eyes of a person
    const face = (y: number, color: number, width: number) => {
      model.box([0, y, -0.4], [width, 0.86, 0.3], color, "bark", 0.92).box([0, y + 0.4, -0.5], [width * 0.96, 0.12, 0.22], BLACK);
      for (const side of [-1, 1]) {
        model.box([side * width * 0.25, y + 0.17, -0.57], [width * 0.3, 0.2, 0.05], WHITE).box([side * width * 0.23, y + 0.16, -0.6], [0.1, 0.12, 0.04], BLACK);
      }
    };
    face(0.75, RED, 0.94);
    model.box([0, 0.62, -0.66], [0.4, 0.26, 0.3], WOOD, "bark").box([0, 0.72, -0.82], [0.2, 0.1, 0.06], BLACK).box([0, 0.4, -0.57], [0.6, 0.1, 0.06], WHITE)
      .box([-0.42, 1.28, -0.3], [0.24, 0.24, 0.14], RED, "bark").box([0.42, 1.28, -0.3], [0.24, 0.24, 0.14], RED, "bark");
    face(1.85, TEAL, 0.86);
    model.box([0, 1.7, -0.68], [0.24, 0.34, 0.34], WOOD, "bark", 0.7).box([0, 1.55, -0.87], [0.14, 0.12, 0.06], BLACK)
      .box([-0.3, 2.5, -0.32], [0.16, 0.5, 0.1], TEAL, "bark", 0.4).box([0.3, 2.5, -0.32], [0.16, 0.5, 0.1], TEAL, "bark", 0.4);
    face(3.0, WOOD, 0.82);
    model.box([0, 2.87, -0.6], [0.3, 0.42, 0.16], RED, "bark").box([0, 2.72, -0.69], [0.16, 0.1, 0.04], BLACK);
    for (const side of [-1, 1]) {
      model.tube([side * 0.3, 3.4, -0.3], [side * 0.85, 3.95, -0.3], 0.06, 0.04, WHITE, "plain", 4).tube([side * 0.6, 3.7, -0.3], [side * 0.55, 4.15, -0.3], 0.045, 0.02, WHITE, "plain", 4)
        .tube([side * 0.85, 3.95, -0.3], [side * 0.8, 4.35, -0.3], 0.04, 0.02, WHITE, "plain", 4);
    }
    face(4.25, BLACK, 0.76);
    model.box([0, 4.12, -0.75], [0.2, 0.2, 0.5], 0xd9a33a, "plain", 0.8).box([0, 4.0, -0.97], [0.14, 0.2, 0.1], 0xd9a33a)
      .box([-0.95, 4.2, -0.12], [1.15, 0.62, 0.1], TEAL, "planks", 0.8, [-0.15, 0]).box([0.95, 4.2, -0.12], [1.15, 0.62, 0.1], TEAL, "planks", 0.8, [0.15, 0])
      .box([-1.35, 4.05, -0.18], [0.3, 0.3, 0.04], WHITE).box([1.35, 4.05, -0.18], [0.3, 0.3, 0.04], WHITE);
    // the back is bare, with a paper pinned to it, and lines like the ones on a wall of a cell
    model.box([0, 1.45, 0.45], [0.34, 0.44, 0.03], 0xf2ecd9).box([0, 1.64, 0.47], [0.04, 0.04, 0.03], RED);
    for (let i = 0; i < 14; i++) {
      model.box([-0.22 + (i % 7) * 0.07, i < 7 ? 2.15 : 1.95, 0.43], [0.018, 0.13, 0.04], 0x3c2f25);
    }
    model.create(world, "totem");
    this.mesh = addModel(world, "totem", this.x, groundHeight(this.x, this.z), this.z);
    obstacles.push({ x: this.x, z: this.z, radius: 0.5 });
  }

  /** `camera` is where the camera is, whoever holds it. */
  update(dt: number, camera: Point) {
    const wanted = Math.atan2(this.x - camera.x, this.z - camera.z);
    const turn = Math.atan2(Math.sin(wanted - this.heading), Math.cos(wanted - this.heading));
    // slow enough to be seen moving, and never so far behind that its back shows
    this.heading = wanted - clamp(turn * (1 - Math.min(1, dt * 2.5)), -0.7, 0.7);
    this.mesh.setRotation(0, this.heading, 0);
  }

  /** Whether someone stands close behind it. */
  isBehind({ x, z }: Point): boolean {
    const dx = x - this.x, dz = z - this.z;
    return Math.hypot(dx, dz) < 2.3 && Math.sin(this.heading) * dx + Math.cos(this.heading) * dz > 0.5;
  }
}
