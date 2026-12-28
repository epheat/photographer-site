import Phaser from "phaser";
import { AbilityTower } from "@/phaser/battletd/gameobjects/abilities/AbilityTower";
import { TowerProps } from "@/phaser/battletd/gameobjects/PlacedTower";
import { Depth, dragonBreath } from "@/phaser/battletd/gameobjects/effects";
import { Monster } from "@/phaser/battletd/gameobjects/Monster";
import { directionOf } from "@/phaser/battletd/model/Common";
import { EnemyRank, EnemyType } from "@/phaser/battletd/model/Enemies";
import { AttackTowerDefinition } from "@/phaser/battletd/model/Towers";

/** The same sprite as the boss, but a lot smaller. */
const DRAGON = EnemyType.BronzeDragon;
/** Distance that it keeps from its target. */
const HOVER_DISTANCE = 34;
const BREATH_REACH = 48;
/** Radians per second, while it circles its target. */
const CIRCLING_SPEED = 1.1;
/** Where it sits when there is nothing to hunt, above the nest. */
const PERCH = 8;
/** Damage to the enemies around its target. */
const SPLASH_DAMAGE = 0.5;

export class DragonTower extends AbilityTower {
  private readonly dragon: Phaser.GameObjects.Sprite;
  private target?: Monster;
  private angleToTarget: number = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, props: TowerProps, definition: AttackTowerDefinition) {
    super(scene, x, y, props, definition);
    this.dragon = this.scene.add.sprite(x, y - PERCH, DRAGON)
      .setScale(0.8 + 0.2 * this.instance.stars)
      .setDepth(Depth.Ally);
    this.face({ x: 0, y: 1 });
  }

  destroy(fromScene?: boolean) {
    if (!fromScene) {
      this.dragon.destroy();
    }
    super.destroy(fromScene);
  }

  update(time: number, delta: number) {
    super.update(time, delta);
    if (!this.target?.active) {
      this.target = this.pickTarget();
      this.angleToTarget = this.target ? Phaser.Math.Angle.BetweenPoints(this.target, this.dragon) : 0;
    }
    this.angleToTarget += CIRCLING_SPEED * delta / 1000;
    const goal = this.target
      ? new Phaser.Math.Vector2(this.target.x, this.target.y).add(new Phaser.Math.Vector2().setToPolar(this.angleToTarget, HOVER_DISTANCE))
      : new Phaser.Math.Vector2(this.x, this.y - PERCH);
    const way = goal.subtract(new Phaser.Math.Vector2(this.dragon.x, this.dragon.y));
    const distance = way.length();
    way.setLength(Math.min(distance, this.towerDefinition.projectile.speed * delta / 1000));
    this.dragon.setPosition(this.dragon.x + way.x, this.dragon.y + way.y);
    this.face(this.isInReach ? { x: this.target!.x - this.dragon.x, y: this.target!.y - this.dragon.y }
      : distance > 1 ? way : { x: 0, y: 1 });
  }

  private get isInReach(): boolean {
    return this.target?.active == true && Phaser.Math.Distance.BetweenPoints(this.dragon, this.target) <= BREATH_REACH;
  }

  private face(direction: { x: number, y: number }) {
    this.dragon.play(`${DRAGON}Walk${directionOf(direction)}`, true);
  }

  /** Bosses first, then whatever has the most health left. */
  private pickTarget(): Monster | undefined {
    const strength = (monster: Monster) => (monster.rank == EnemyRank.Boss ? 1e9 : 1) * monster.health;
    return (this.gameScene.monsters.getChildren() as Monster[])
      .filter(monster => this.canHit(monster))
      .reduce<Monster | undefined>((best, monster) => !best || strength(monster) > strength(best) ? monster : best, undefined);
  }

  protected activate(power: number): boolean {
    if (!this.isInReach) {
      return false;
    }
    const target = this.target!;
    const at = { x: target.x, y: target.y };
    const radius = this.towerDefinition.projectile.splashRadius!;
    dragonBreath(this.scene, this.dragon, at, radius);
    this.gameScene.monstersWithin(at, radius)
      .filter(({ monster }) => this.canHit(monster))
      .forEach(({ monster }) => this.hit(monster, this.stats.damage * power * (monster == target ? 1 : SPLASH_DAMAGE), monster == target));
    return true;
  }
}
