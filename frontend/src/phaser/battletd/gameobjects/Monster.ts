import {eventBus, events} from "@/phaser/battletd/events/EventBus";
import {EnemyDefinition, enemyDefinitions, EnemyRank, EnemyType, getEnemySheet} from "@/phaser/battletd/model/Enemies";
import {Direction} from "@/phaser/battletd/model/Common";
import Vector2 = Phaser.Math.Vector2;
import FilterMode = Phaser.Textures.FilterMode;

export interface MonsterProps {
  enemyType: EnemyType;
  hpMultiplier?: number;
  /** Shifts the monster off the center of the path, so that a crowd fills its whole width. */
  laneOffset?: Phaser.Types.Math.Vector2Like;
}

const rankScale: { [key in EnemyRank]: number } = {
  [EnemyRank.Soldier]: 1,
  [EnemyRank.Commander]: 1.1,
  [EnemyRank.Leader]: 1.3,
  [EnemyRank.Elite]: 1.6,
  [EnemyRank.Boss]: 2.2,
}

export class Monster extends Phaser.GameObjects.Container {
  public velocity: Phaser.Math.Vector2 = new Phaser.Math.Vector2();
  public readonly monster: Phaser.GameObjects.Sprite;
  private readonly hpBar: Phaser.GameObjects.Rectangle;
  private readonly maxHp: number;
  private hp: number;
  public readonly castleDmg: number;
  public readonly enemyType: EnemyType;
  public readonly rank: EnemyRank;
  private readonly laneOffset: Phaser.Types.Math.Vector2Like;
  private readonly path: Phaser.Curves.Path;
  private readonly pathProgressSpeed: number; // amount to move on the path per tick, normalized between 0 and 1
  public pathProgress: number; // progress on the path normalized between 0 and 1

  constructor(scene: Phaser.Scene, path: Phaser.Curves.Path, x: number, y: number, props: MonsterProps) {
    super(scene, x, y);
    this.enemyType = props.enemyType;
    const enemyDefinition: EnemyDefinition = enemyDefinitions[this.enemyType];
    this.rank = enemyDefinition.rank;
    this.laneOffset = props.laneOffset ?? { x: 0, y: 0 };
    this.path = path;
    this.monster = this.scene.add.sprite(0, 0, this.enemyType).setScale(rankScale[this.rank]);
    this.monster.texture.setFilter(FilterMode.NEAREST);
    this.setSize(this.monster.displayWidth, this.monster.displayHeight);
    // only shown once damaged, to keep big waves readable
    this.hpBar = this.scene.add.rectangle(0, this.monster.displayHeight / 2 + 2, this.monster.displayWidth, 2, 0xff3333)
      .setVisible(false);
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
    const nextPosition = this.path.getPoint(this.pathProgress).add(this.laneOffset as Vector2);
    this.setPosition(nextPosition.x, nextPosition.y);
    this.velocity = nextPosition.subtract(currentPosition).scale(1 / delta * 1000);
    this.playWalk(this.getDirection(this.velocity));
  }

  private playWalk(direction: Direction) {
    const mirrored = !getEnemySheet(this.enemyType).rows.includes(direction);
    const animToPlay = `${this.enemyType}Walk${mirrored ? Direction.RIGHT : direction}`;
    this.monster.setFlipX(mirrored);
    if (animToPlay != this.monster.anims.currentAnim?.key) {
      this.monster.play(animToPlay);
    }
  }

  /** Where this monster will be on the path after the given number of seconds. */
  public predictPosition(seconds: number): Vector2 {
    return this.path.getPoint(Math.min(1, this.pathProgress + this.pathProgressSpeed * seconds)).add(this.laneOffset as Vector2);
  }

  /** Returns whether this was the killing blow. */
  public takeDamage(dmg: number): boolean {
    if (!this.active) {
      return false; // already dead, e.g. two projectiles landed on the same frame
    }
    this.hp -= dmg;
    this.hpBar.setVisible(true).setScale(Math.max(0, this.hp / this.maxHp), 1);
    if (this.hp <= 0) {
      eventBus.emit(events.monsterKilled, this);
      this.destroy();
      return true;
    }
    return false;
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