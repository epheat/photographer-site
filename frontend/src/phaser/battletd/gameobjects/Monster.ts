import {eventBus, events} from "@/phaser/battletd/events/EventBus";
import {BossDefinition, bossDefinitions, EnemyDefinition, enemyDefinitions, EnemyRank, EnemyTrait, EnemyType, getEnemySheet} from "@/phaser/battletd/model/Enemies";
import {shieldBreak} from "@/phaser/battletd/gameobjects/effects";
import {FOCUS_MAX_HITS} from "@/phaser/battletd/model/Synergies";
import {Direction} from "@/phaser/battletd/model/Common";
import Vector2 = Phaser.Math.Vector2;
import FilterMode = Phaser.Textures.FilterMode;

export interface MonsterProps {
  enemyType: EnemyType;
  hpMultiplier?: number;
  trait?: EnemyTrait;
  /** Taken off every hit, if this enemy is armored. */
  armor?: number;
  /** Hits that are blocked, if this enemy is shielded. */
  shieldHits?: number;
  /** Shifts the monster off the center of the path, so that a crowd fills its whole width. */
  laneOffset?: Phaser.Types.Math.Vector2Like;
  /** How far along the path it appears, normalized between 0 and 1. */
  pathProgress?: number;
}

const ROOT_MILLIS = 900;
const ROOT_IMMUNITY_MILLIS = 2500;
const BURN_TICK_MILLIS = 400;
const BURN_PER_TICK = 0.3;
const BOSS_ABILITY_MILLIS = 5000;
const BOSS_SLOW_RESISTANCE = 0.5;
const ENRAGED_SPEED = 2;
const HASTE = { factor: 1.7, millis: 3000 };
const SOAK_MILLIS = 3000;
// even the smallest hit gets this much of its damage through armor
const MIN_ARMORED_DAMAGE = 0.25;

// some bosses are drawn as small as the other enemies
const BOSS_FRAME_SIZE = 32;
const SMALL_BOSS_SCALE = 1.7;

const rankScale: { [key in EnemyRank]: number } = {
  [EnemyRank.Soldier]: 1,
  [EnemyRank.Commander]: 1.1,
  [EnemyRank.Leader]: 1.3,
  [EnemyRank.Elite]: 1.6,
  [EnemyRank.Boss]: 2,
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

  private readonly trait?: EnemyTrait;
  private shieldIcon?: Phaser.GameObjects.Image;
  private readonly armor: number;
  private shieldHits: number;
  /** Hits taken from archery towers so far. */
  private focus: number = 0;

  private hasteRemaining: number = 0;
  private slow = { factor: 0, remaining: 0 };
  private soak = { bonus: 0, remaining: 0 };
  private rootRemaining: number = 0;
  private rootImmunity: number = 0;
  private burn = { pool: 0, untilTick: 0 };
  private readonly boss?: BossDefinition;
  private untilAbility: number = BOSS_ABILITY_MILLIS;
  private dealBurn?: (monster: Monster, damage: number) => void;

  constructor(scene: Phaser.Scene, path: Phaser.Curves.Path, x: number, y: number, props: MonsterProps) {
    super(scene, x, y);
    this.enemyType = props.enemyType;
    const enemyDefinition: EnemyDefinition = enemyDefinitions[this.enemyType];
    this.rank = enemyDefinition.rank;
    this.boss = bossDefinitions[this.enemyType];
    this.laneOffset = props.laneOffset ?? { x: 0, y: 0 };
    this.path = path;
    this.monster = this.scene.add.sprite(0, 0, this.enemyType).setScale(rankScale[this.rank]);
    if (this.boss && getEnemySheet(this.enemyType).frameSize < BOSS_FRAME_SIZE) {
      this.monster.setScale(rankScale[this.rank] * SMALL_BOSS_SCALE);
    }
    this.monster.texture.setFilter(FilterMode.NEAREST);
    this.setSize(this.monster.displayWidth, this.monster.displayHeight);
    // only shown once damaged, to keep big waves readable
    this.hpBar = this.scene.add.rectangle(0, this.monster.displayHeight / 2 + 2, this.monster.displayWidth, 2, 0xff3333)
      .setVisible(false);
    if (this.boss) {
      // it flies, so it has a shadow
      this.add(this.scene.add.ellipse(0, this.monster.displayHeight * 0.45, this.monster.displayWidth * 0.6, 12, 0x000000, 0.3));
    }
    this.add([this.monster, this.hpBar]);
    this.trait = props.trait;
    this.armor = this.trait == EnemyTrait.Armored ? props.armor ?? 0 : 0;
    this.shieldHits = this.trait == EnemyTrait.Shielded ? this.boss?.shell ?? props.shieldHits ?? 0 : 0;
    if (this.shieldHits > 0) {
      this.shieldIcon = this.createShieldIcon();
      this.add(this.shieldIcon);
    } else if (this.trait) {
      this.add(this.scene.add.image(0, -this.monster.displayHeight / 2 - 5, this.trait).setScale(0.8));
    }
    this.scene.add.existing(this);
    this.scene.physics.add.existing(this);
    // a dragon's sprite is mostly wings and tail
    const radius = this.monster.displayWidth * (this.boss ? 0.35 : 0.5);
    const offset = this.monster.displayWidth / 2 - radius;
    (this.body as Phaser.Physics.Arcade.Body).setCircle(radius, offset, offset);

    this.maxHp = enemyDefinition.baseHp * (props.hpMultiplier ?? 1);
    this.hp = this.maxHp;
    this.castleDmg = enemyDefinition.castleDamage;

    this.pathProgressSpeed = enemyDefinition.baseSpeed / this.path.getLength();
    this.pathProgress = props.pathProgress ?? 0;
  }

  private createShieldIcon(): Phaser.GameObjects.Image {
    return this.scene.add.image(0, 0, EnemyTrait.Shielded).setScale((this.monster.displayWidth + 8) / 32);
  }

  /** Gives it a shield, or tops up the one it has. */
  public shield(hits: number) {
    if (this.shieldHits >= hits) {
      return;
    }
    this.shieldHits = hits;
    if (this.shieldIcon) {
      this.shieldIcon.setVisible(true);
    } else {
      this.shieldIcon = this.createShieldIcon();
      this.add(this.shieldIcon);
    }
  }

  public hasten() {
    this.hasteRemaining = HASTE.millis;
  }

  /** Path progress per second, after slows and roots. */
  private get currentSpeed(): number {
    return this.rootRemaining > 0 ? 0
      : this.pathProgressSpeed * (1 - this.slow.factor) * (this.isEnraged ? ENRAGED_SPEED : 1)
        * (this.hasteRemaining > 0 ? HASTE.factor : 1);
  }

  /** Loses a fraction of its full health. */
  public takeFraction(fraction: number): boolean {
    return this.takeDamage(this.maxHp * fraction);
  }

  private get isEnraged(): boolean {
    return this.boss?.enrages == true && this.hp < this.maxHp / 2;
  }

  public get hpFraction(): number {
    return Math.max(0, this.hp / this.maxHp);
  }

  public get isSlowed(): boolean {
    return this.slow.factor > 0;
  }

  /** What is left of a hit after the shield and the armor. A blocked hit has no effect at all. */
  public absorb(damage: number, piercesDefense: boolean): number {
    if (piercesDefense) {
      return damage;
    }
    if (this.shieldHits > 0) {
      this.shieldHits--;
      if (this.shieldHits == 0) {
        this.shieldIcon?.setVisible(false);
        shieldBreak(this.scene, this);
      }
      return 0;
    }
    return Math.max(damage * MIN_ARMORED_DAMAGE, damage - this.armor);
  }

  /** Counts a hit from an archery tower, and returns how many there were before it. */
  public addFocus(): number {
    this.focus = Math.min(FOCUS_MAX_HITS, this.focus + 1);
    return this.focus - 1;
  }

  /** The strongest soak wins, like with slows. */
  public applySoak(bonus: number) {
    if (bonus >= this.soak.bonus) {
      this.soak = { bonus, remaining: SOAK_MILLIS };
    }
  }

  /** Extra damage to take while soaked, as a fraction. */
  public get soakBonus(): number {
    return this.soak.bonus;
  }

  /** The burn damage that is still to come, to pass on when this monster dies. */
  public get remainingBurn() {
    return { damage: this.burn.pool, deal: this.dealBurn };
  }

  /** The strongest slow wins, they don't add up. */
  public applySlow(factor: number, duration: number) {
    if (this.trait == EnemyTrait.Swift) {
      return;
    }
    factor *= this.boss ? 1 - BOSS_SLOW_RESISTANCE : 1;
    if (factor >= this.slow.factor) {
      this.slow = { factor, remaining: duration };
    }
  }

  public applyRoot() {
    if (this.rootImmunity <= 0 && !this.boss && this.trait != EnemyTrait.Swift) {
      this.rootRemaining = ROOT_MILLIS;
      this.rootImmunity = ROOT_MILLIS + ROOT_IMMUNITY_MILLIS;
    }
  }

  /** Damage that is dealt bit by bit. The callback deals it, so that the tower gets credit for the kill. */
  public applyBurn(damage: number, deal: (monster: Monster, damage: number) => void) {
    this.burn.pool += damage;
    this.dealBurn = deal;
  }

  private updateEffects(delta: number) {
    this.slow.remaining -= delta;
    if (this.slow.remaining <= 0) {
      this.slow.factor = 0;
    }
    this.soak.remaining -= delta;
    if (this.soak.remaining <= 0) {
      this.soak.bonus = 0;
    }
    this.hasteRemaining -= delta;
    this.rootRemaining -= delta;
    this.rootImmunity -= delta;
    this.monster.setTint(this.rootRemaining > 0 ? 0x8fdc5a
      : this.isSlowed || this.soak.bonus > 0 ? 0x8fc7ff
      : this.burn.pool >= 1 || this.isEnraged ? 0xffa060
      : 0xffffff);

    this.burn.untilTick -= delta;
    if (this.burn.untilTick <= 0 && this.burn.pool > 0) {
      this.burn.untilTick = BURN_TICK_MILLIS;
      const damage = this.burn.pool < 1 ? this.burn.pool : this.burn.pool * BURN_PER_TICK;
      this.burn.pool -= damage;
      this.dealBurn?.(this, damage);
    }
  }

  update(time: number, delta: number) {
    this.updateEffects(delta);
    if (!this.active) {
      return; // burned to death
    }
    this.updateBoss(delta);
    this.pathProgress += this.currentSpeed * delta / 1000;
    if (this.pathProgress >= 1) {
      eventBus.emit(events.monsterReachedPathEnd, this);
      this.destroy();
      return;
    }

    const currentPosition = new Vector2(this.x, this.y);
    const nextPosition = this.path.getPoint(this.pathProgress).add(this.laneOffset as Vector2);
    this.setPosition(nextPosition.x, nextPosition.y);
    this.velocity = nextPosition.subtract(currentPosition).scale(1 / delta * 1000);
    if (this.velocity.lengthSq() > 0) {
      this.playWalk(this.getDirection(this.velocity));
    }
  }

  private updateBoss(delta: number) {
    if (!this.boss) {
      return;
    }
    const { regeneration = 0, freezesTowers, summons, hastens, shieldsOthers, shell } = this.boss;
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * regeneration * delta / 1000);
    this.untilAbility -= delta;
    if (this.untilAbility > 0) {
      return;
    }
    this.untilAbility = BOSS_ABILITY_MILLIS;
    if (freezesTowers) {
      eventBus.emit(events.bossFreezesTowers, this);
    }
    if (summons) {
      eventBus.emit(events.bossSummons, this, summons);
    }
    if (hastens) {
      eventBus.emit(events.bossHastens, this);
    }
    if (shieldsOthers) {
      eventBus.emit(events.bossShields, this);
    }
    if (shell) {
      this.shield(shell);
    }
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
    return this.path.getPoint(Math.min(1, this.pathProgress + this.currentSpeed * seconds)).add(this.laneOffset as Vector2);
  }

  /** Returns whether this was the killing blow. */
  public takeDamage(dmg: number): boolean {
    if (!this.active) {
      return false; // already dead, e.g. two projectiles landed on the same frame
    }
    this.hp -= dmg;
    this.hpBar.setVisible(true).setScale(this.hpFraction, 1);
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