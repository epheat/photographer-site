import Phaser from "phaser";
import { PlacedTower, TowerProps } from "@/phaser/battletd/gameobjects/PlacedTower";

/** Doesn't attack. What it does for the towers around it is part of their stats, see towerContext(). */
export class SupportTower extends PlacedTower {
  private readonly glow: Phaser.GameObjects.Arc;

  constructor(scene: Phaser.Scene, x: number, y: number, props: TowerProps) {
    super(scene, x, y, props);
    this.glow = this.scene.add.circle(0, 0, 13, 0xffe9a0, 0.45);
    this.addAt(this.glow, 0);
    this.scene.tweens.add({ targets: this.glow, scale: 1.35, alpha: 0.4, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  update(time: number, delta: number) {
    this.updateFrozen(delta);
  }

  destroy(fromScene?: boolean) {
    if (!fromScene) {
      this.scene.tweens.killTweensOf(this.glow);
    }
    super.destroy(fromScene);
  }
}
