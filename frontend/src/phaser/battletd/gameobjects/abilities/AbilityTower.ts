import { DOUBLE_ATTACK_DELAY_MILLIS, Tower } from "@/phaser/battletd/gameobjects/Tower";

/** A tower that does something of its own instead of shooting. Its hits count like those of any other tower. */
export abstract class AbilityTower extends Tower {
  /** Power is the damage compared to normal. Returns false to wait for a better moment, which doesn't cost anything. */
  protected abstract activate(power: number): boolean;

  /** The player has just put it on the map. */
  public arrive() {}

  protected act() {
    if (!this.gameScene.isBattling || !this.activate(1)) {
      return;
    }
    if (this.stats.secondShot > 0) {
      this.activate(this.stats.secondShot);
    }
    if (Math.random() < this.stats.doubleChance) {
      this.scene.time.delayedCall(DOUBLE_ATTACK_DELAY_MILLIS, () => this.active && this.activate(1));
    }
    this.reload();
  }
}
