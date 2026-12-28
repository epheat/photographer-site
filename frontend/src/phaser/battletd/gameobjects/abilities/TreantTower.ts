import Phaser from "phaser";
import { AbilityTower } from "@/phaser/battletd/gameobjects/abilities/AbilityTower";
import { Depth, leafBurst } from "@/phaser/battletd/gameobjects/effects";
import { Monster } from "@/phaser/battletd/gameobjects/Monster";
import { TowerId, towerSpriteInfo } from "@/phaser/battletd/model/Towers";

const MAX_TREANTS = 3;
/** A treant falls apart after this many blows. */
const BLOWS = 8;
const BLOW_MILLIS = 550;
/** A bit shorter than the time between blows, so that a crowd slowly pushes past it. */
const HOLD_UP_MILLIS = 400;
const REACH = 14;

interface Treant {
  readonly sprite: Phaser.GameObjects.Sprite,
  readonly power: number,
  target?: Monster,
  blowsLeft: number,
  untilBlow: number,
  age: number,
}

export class TreantTower extends AbilityTower {
  private treants: Treant[] = [];

  destroy(fromScene?: boolean) {
    if (!fromScene) {
      this.treants.forEach(treant => this.removeTreant(treant));
    }
    super.destroy(fromScene);
  }

  update(time: number, delta: number) {
    super.update(time, delta);
    this.treants = this.treants.filter(treant => {
      if (treant.blowsLeft > 0 && this.gameScene.isBattling) {
        this.updateTreant(treant, delta);
        return true;
      }
      this.removeTreant(treant);
      return false;
    });
  }

  protected activate(power: number): boolean {
    if (this.treants.length >= MAX_TREANTS || !this.getFurthestInPath(this.gameScene.monsters)) {
      return false;
    }
    const { texture, frame } = towerSpriteInfo(TowerId.ElderTree);
    const sprite = this.scene.add.sprite(this.x, this.y, texture, frame)
      .setDepth(Depth.Ally)
      .setOrigin(0.5, 1)
      .setScale((0.8 + 0.2 * this.instance.stars) * Math.sqrt(power));
    this.treants.push({ sprite, power, blowsLeft: BLOWS, untilBlow: 0, age: 0 });
    leafBurst(this.scene, sprite);
    return true;
  }

  private removeTreant({ sprite }: Treant) {
    leafBurst(this.scene, sprite);
    this.scene.tweens.killTweensOf(sprite);
    sprite.destroy();
  }

  private updateTreant(treant: Treant, delta: number) {
    const { sprite } = treant;
    treant.age += delta;
    treant.untilBlow -= delta;
    if (!treant.target?.active || Phaser.Math.Distance.BetweenPoints(this, treant.target) > this.range) {
      treant.target = this.pickTarget();
    }
    const { target } = treant;
    if (!target) {
      sprite.setAngle(0);
      return;
    }
    const distance = Phaser.Math.Distance.BetweenPoints(sprite, target);
    const reach = REACH + target.width / 4;
    if (distance <= reach) {
      if (treant.untilBlow <= 0) {
        this.strike(treant, target);
      }
      return;
    }
    const step = Math.min(distance - reach + 1, this.towerDefinition.projectile.speed * delta / 1000);
    const { x, y } = new Phaser.Math.Vector2(target.x - sprite.x, target.y - sprite.y).setLength(step);
    sprite.setPosition(sprite.x + x, sprite.y + y).setAngle(8 * Math.sin(treant.age / 70)); // waddling
  }

  /** Each of them goes after another enemy, as long as there are enough. */
  private pickTarget(): Monster | undefined {
    const { monsters } = this.gameScene;
    const taken = this.treants.map(({ target }) => target);
    const inRange = (monsters.getChildren() as Monster[])
      .filter(monster => this.canHit(monster) && Phaser.Math.Distance.BetweenPoints(this, monster) <= this.range)
      .sort((a, b) => b.pathProgress - a.pathProgress);
    return inRange.find(monster => !taken.includes(monster)) ?? inRange[0];
  }

  private strike(treant: Treant, target: Monster) {
    const { sprite, power } = treant;
    treant.blowsLeft--;
    treant.untilBlow = BLOW_MILLIS;
    sprite.setAngle(0);
    this.scene.tweens.add({ targets: sprite, angle: target.x < sprite.x ? -35 : 35, duration: 90, yoyo: true });
    leafBurst(this.scene, target);
    this.gameScene.monstersWithin(target, this.towerDefinition.projectile.splashRadius!)
      .filter(({ monster }) => this.canHit(monster))
      .sort((a, b) => a.distance - b.distance)
      .forEach(({ monster }, i) => {
        monster.holdUp(HOLD_UP_MILLIS);
        this.hit(monster, this.stats.damage * power, i == 0);
      });
  }
}
