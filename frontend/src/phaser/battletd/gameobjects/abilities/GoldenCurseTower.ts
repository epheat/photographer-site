import Phaser from "phaser";
import { AbilityTower } from "@/phaser/battletd/gameobjects/abilities/AbilityTower";
import { coinPop, goldenRay } from "@/phaser/battletd/gameobjects/effects";
import { Monster } from "@/phaser/battletd/gameobjects/Monster";
import { EnemyRank } from "@/phaser/battletd/model/Enemies";

/** Fraction of its health that a boss loses. */
const BOSS_DAMAGE = 0.05;

export class GoldenCurseTower extends AbilityTower {
  protected activate(power: number): boolean {
    const target = this.pickTarget();
    if (!target) {
      return false;
    }
    const at = new Phaser.Math.Vector2(target.x, target.y);
    goldenRay(this.scene, { x: this.x, y: this.y - 8 }, at);
    if (target.rank == EnemyRank.Boss) {
      this.dealDamage(target, target.fullHealth * BOSS_DAMAGE * power);
    } else {
      this.dealDamage(target, Infinity);
      this.gameScene.gameSimulator.payForStatue();
      coinPop(this.scene, at);
    }
    this.blast(at, this.towerDefinition.projectile.splashRadius!, this.stats.damage * power);
    return true;
  }

  /** Bosses only when there is nothing else. */
  private pickTarget(): Monster | undefined {
    const inRange = this.gameScene.monstersWithin(this, this.range)
      .map(({ monster }) => monster)
      .filter(monster => this.canHit(monster));
    const others = inRange.filter(({ rank }) => rank != EnemyRank.Boss);
    return (others.length > 0 ? others : inRange)
      .reduce<Monster | undefined>((best, monster) => !best || monster.health > best.health ? monster : best, undefined);
  }
}
