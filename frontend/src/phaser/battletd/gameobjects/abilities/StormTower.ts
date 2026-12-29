import Phaser from "phaser";
import { AbilityTower } from "@/phaser/battletd/gameobjects/abilities/AbilityTower";
import { darkenSky, skyLightning } from "@/phaser/battletd/gameobjects/effects";
import { Monster } from "@/phaser/battletd/gameobjects/Monster";

/** The lightning comes down in a few volleys, rather than all at once. */
const VOLLEYS = 6;
const VOLLEY_DELAY_MILLIS = 90;

export class StormTower extends AbilityTower {
  protected activate(power: number): boolean {
    if (!this.gameScene.isWorthBigAttack) {
      return false;
    }
    const monsters = Phaser.Utils.Array.Shuffle((this.gameScene.monsters.getChildren() as Monster[]).slice());
    darkenSky(this.scene, VOLLEYS * VOLLEY_DELAY_MILLIS);
    for (let volley = 0; volley < VOLLEYS; volley++) {
      const targets = monsters.filter((_, i) => i % VOLLEYS == volley);
      this.scene.time.delayedCall(volley * VOLLEY_DELAY_MILLIS, () => this.active && this.strike(targets, power));
    }
    return true;
  }

  private strike(targets: Monster[], power: number) {
    const alive = targets.filter(monster => monster.active);
    if (alive.length == 0) {
      return;
    }
    skyLightning(this.scene, alive.map(({ x, y }) => ({ x, y })));
    alive.forEach(monster => this.hit(monster, this.stats.damage * power, true));
  }
}
