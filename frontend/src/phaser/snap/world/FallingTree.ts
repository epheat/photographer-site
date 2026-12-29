import Phaser from "phaser";
import { addModel, Model } from "./Model";
import { Obstacle } from "./landscape";
import { smoothstep } from "./random";
import { creeks, groundHeight } from "./terrain";

const LENGTH = 16;
const RADIUS = 0.42;
const SECONDS = 3.4;
const crossing = creeks.lower.reduce((best, point) => Math.abs(point.z - 9) < Math.abs(best.z - 9) ? point : best);

/** A dead tree which comes down every morning, across the creek. It's the only way over. */
export class FallingTree {
  readonly x = crossing.x + crossing.halfWidth + 3.2;
  readonly z = crossing.z;
  /** What the player bumps into, until it's down and can be walked on. */
  readonly trunk: Obstacle = { x: this.x, z: this.z, radius: 0.5 };
  private readonly y = groundHeight(this.x, this.z);
  private readonly rise = (groundHeight(this.x - LENGTH * 0.85, this.z) + 0.1 - this.y) / (LENGTH * 0.85);
  private readonly mesh: Phaser.GameObjects.Mesh3D;
  private fellAt: number | undefined;
  private down = false;

  constructor(world: Phaser.GameObjects.World3D) {
    const GRAY = 0xb3a898;
    const model = new Model().tube([0, -0.2, 0], [0, LENGTH, 0], RADIUS, 0.2, GRAY, "bark", 7);
    // its branches are only on the sides, or it would not lie flat
    for (let i = 0; i < 8; i++) {
      const y = 6 + i * 1.2, side = i % 2 ? 1 : -1;
      model.tube([0, y, 0], [-0.5, y + 0.9, side * (2.1 - i * 0.16)], 0.08, 0.02, GRAY, "bark", 4);
    }
    model.create(world, "old-tree");
    this.mesh = addModel(world, "old-tree", this.x, this.y, this.z);
    new Model().tube([0, -0.4, 0], [0.05, 0.5, 0], 0.62, 0.42, GRAY, "bark", 7).create(world, "stump");
    addModel(world, "stump", this.x + 0.1, this.y, this.z);
  }

  get standing(): boolean {
    return this.fellAt == undefined;
  }

  fall(time: number) {
    this.fellAt ??= time;
  }

  reset() {
    this.fellAt = undefined;
    this.down = false;
    this.trunk.radius = 0.5;
    this.mesh.setRotation(0, 0, 0);
  }

  /** Returns true at the moment that it hits the ground. */
  update(time: number): boolean {
    if (this.fellAt == undefined || this.down) {
      return false;
    }
    const t = Math.min(1, (time - this.fellAt) / SECONDS);
    // it leans slowly at first, and then there is no stopping it
    const angle = (Math.PI / 2 - Math.atan(this.rise)) * (0.06 * smoothstep(0, 0.4, t) + 0.94 * Math.pow(t, 3.4));
    this.mesh.setRotation(0, 0, angle).setPosition(this.x, this.y + RADIUS * t, this.z);
    this.down = t == 1;
    if (this.down) {
      this.trunk.radius = 0;
    }
    return this.down;
  }

  /** The height of the top of the trunk, for walking on it, or -Infinity next to it. */
  heightAt(x: number, z: number): number {
    const along = this.x - x;
    if (!this.down || along < -0.6 || along > LENGTH * 0.93 || Math.abs(z - this.z) > 0.8) {
      return -Infinity;
    }
    return this.y + RADIUS + along * this.rise + RADIUS * (1 - 0.5 * along / LENGTH);
  }
}
