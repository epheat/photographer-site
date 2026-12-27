import {eventBus, events} from "@/phaser/battletd/events/EventBus";
import {EnemyDefinition, enemyDefinitions, EnemyType} from "@/phaser/battletd/model/Enemies";
import {Direction} from "@/phaser/battletd/model/Common";
import Vector2 = Phaser.Math.Vector2;
import FilterMode = Phaser.Textures.FilterMode;

export interface MonsterProps {
  enemyType: EnemyType;
  hpMultiplier?: number;
  hpBarBaseScale?: number;
}

export class Monster extends Phaser.GameObjects.Container {
  public velocity: Phaser.Math.Vector2 = new Phaser.Math.Vector2();
  public readonly monster: Phaser.GameObjects.Sprite;
  private readonly hpBar: Phaser.GameObjects.Rectangle;
  private readonly maxHp: number;
  private hp: number;
  private readonly hpBarBaseScale: number;
  public readonly castleDmg: number;
  public readonly enemyType: EnemyType;
  private readonly path: Phaser.Curves.Path;
  private readonly pathProgressSpeed: number; // amount to move on the path per tick, normalized between 0 and 1
  public pathProgress: number; // progress on the path normalized between 0 and 1

  constructor(scene: Phaser.Scene, path: Phaser.Curves.Path, x: number, y: number, props: MonsterProps) {
    super(scene, x, y);
    this.enemyType = props.enemyType;
    const enemyDefinition: EnemyDefinition = enemyDefinitions[this.enemyType];
    this.path = path;
    this.monster = this.scene.add.sprite(0, 0, this.enemyType);
    this.monster.texture.setFilter(FilterMode.NEAREST);
    this.setSize(this.monster.displayWidth, this.monster.displayHeight);
    this.hpBarBaseScale = props.hpBarBaseScale ?? 1.2;
    this.hpBar = this.scene.add.rectangle(0, this.monster.displayHeight, this.monster.displayWidth * this.hpBarBaseScale, 5, 0xff3333);
    this.add([this.monster, this.hpBar]);
    this.scene.add.existing(this);
    this.scene.physics.add.existing(this);
    (this.body as Phaser.Physics.Arcade.Body).setCircle(this.monster.displayWidth / 2);


    this.maxHp = enemyDefinition.baseHp * (props.hpMultiplier ?? 1);
    this.hp = this.maxHp;
    this.castleDmg = enemyDefinition.castleDamage;

    this.pathProgressSpeed = enemyDefinition.baseSpeed / this.path.getLength();
    this.pathProgress = 0.0;
  }

  update(time: number, delta: number) {
    this.pathProgress += this.pathProgressSpeed * delta / 1000;
    if (this.pathProgress >= 1) {
      eventBus.emit(events.monsterReachedPathEnd, this);
      this.destroy();
      return;
    }

    const currentPosition = new Vector2(this.x, this.y);
    const nextPosition = this.path.getPoint(this.pathProgress);
    this.setPosition(nextPosition.x, nextPosition.y);
    this.velocity = nextPosition.subtract(currentPosition).scale(1 / delta * 1000);
    const animToPlay = `${this.enemyType}Walk${this.getDirection(this.velocity)}`;
    if (animToPlay != this.monster.anims.currentAnim?.key) {
      this.monster.play(animToPlay);
    }
  }

  /** Where this monster will be on the path after the given number of seconds. */
  public predictPosition(seconds: number): Vector2 {
    return this.path.getPoint(Math.min(1, this.pathProgress + this.pathProgressSpeed * seconds));
  }

  public takeDamage(dmg: number) {
    if (!this.active) {
      return; // already dead, e.g. two projectiles landed on the same frame
    }
    this.hp -= dmg;
    this.hpBar.setScale(Math.max(0, this.hp / this.maxHp), 1);
    if (this.hp <= 0) {
      eventBus.emit(events.monsterKilled, this);
      this.destroy();
    }
  }

  private getDirection(velocity: Vector2): Direction {
    if (Math.abs(velocity.x) > Math.abs(velocity.y)) {
      if (velocity.x < 0) {
        return Direction.LEFT;
      } else {
        return Direction.RIGHT;
      }
    } else {
      if (velocity.y < 0) {
        return Direction.UP;
      } else {
        return Direction.DOWN;
      }
    }
  }
}