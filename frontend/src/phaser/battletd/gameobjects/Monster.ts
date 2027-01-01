import Phaser from "phaser";
import {eventBus, events} from "@/phaser/battletd/events/EventBus";
import {abilityStrength, bossDefinitions, EnemyDefinition, enemyDefinitions, EnemyRank, EnemyTrait, EnemyType, getEnemySheet, Haste, LeaderDefinition, raidLeaderDefinitions} from "@/phaser/battletd/model/Enemies";
import {landingDust, shieldBreak, thinBar} from "@/phaser/battletd/gameobjects/effects";
import {FOCUS_MAX_HITS} from "@/phaser/battletd/model/Synergies";
import {Direction, directionOf} from "@/phaser/battletd/model/Common";
import {Shortcut} from "@/phaser/battletd/model/Shortcuts";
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
  /** Where it leaves the path, if it is leaping. */
  shortcut?: Shortcut;
}

const ROOT_MILLIS = 900;
const ROOT_IMMUNITY_MILLIS = 2500;
/** Thrown into the air. Coming down takes as long as going up. */
const TOSS = { millis: 700, height: 18, immunityMillis: 1200 };
/** In pixels, and in pixels per second. Every leap takes at least a moment, to be easy to follow. */
const LEAP = { height: 26, speed: 150, minMillis: 450 };
const BURN_TICK_MILLIS = 400;
const BURN_PER_TICK = 0.3;
const BOSS_SLOW_RESISTANCE = 0.5;
const ENRAGED_SPEED = 2;
const CHARGE = { factor: 3, millis: 1200 };
const SOAK_MILLIS = 3000;
// even the smallest hit gets this much of its damage through armor
const MIN_ARMORED_DAMAGE = 0.25;

/** How far flying enemies are above the ground, in pixels. */
const FLYING_HEIGHT = 5;
const BOSS_FLYING_HEIGHT = 9;

const rankScale: { [key in EnemyRank]: number } = {
  [EnemyRank.Soldier]: 1,
  [EnemyRank.Commander]: 1.1,
  [EnemyRank.Leader]: 1.3,
  [EnemyRank.Elite]: 1.6,
  [EnemyRank.RaidLeader]: 2,
  [EnemyRank.Boss]: 2.5, // the same for all of them, so that their pixels match
}

export class Monster extends Phaser.GameObjects.Container {
  public velocity: Phaser.Math.Vector2 = new Phaser.Math.Vector2();
  public readonly monster: Phaser.GameObjects.Sprite;
  private readonly hpBar: Phaser.GameObjects.Image;
  private readonly maxHp: number;
  private hp: number;
  public readonly castleDmg: number;
  public readonly enemyType: EnemyType;
  public readonly rank: EnemyRank;
  private readonly laneOffset: Phaser.Types.Math.Vector2Like;
  private readonly path: Phaser.Curves.Path;
  private readonly pathProgressSpeed: number; // amount to move on the path per tick, normalized between 0 and 1
  public pathProgress: number; // progress on the path normalized between 0 and 1

  /** Artillery can't hit it. */
  public readonly flying: boolean;
  private flightTime: number = Math.random() * 1000; // so that a swarm doesn't move as one
  private readonly trait?: EnemyTrait;
  private shieldIcon?: Phaser.GameObjects.Image;
  private readonly armor: number;
  private shieldHits: number;
  /** Hits taken from archery towers so far. */
  private focus: number = 0;

  private haste = { factor: 1, remaining: 0 };
  private chargeRemaining: number = 0;
  private slow = { factor: 0, remaining: 0 };
  private soak = { bonus: 0, remaining: 0 };
  private rootRemaining: number = 0;
  private rootImmunity: number = 0;
  private tossRemaining: number = 0;
  private readonly shortcut?: Shortcut;
  private leap?: { millis: number, remaining: number };
  /** How far it is above where it normally is, in pixels. */
  private lift: number = 0;
  private shadow?: Phaser.GameObjects.Image;
  private burn = { pool: 0, untilTick: 0 };
  /** For bosses and raid leaders. */
  private readonly leader?: LeaderDefinition;
  private untilAbility: number;
  private dealBurn?: (monster: Monster, damage: number) => void;

  constructor(scene: Phaser.Scene, path: Phaser.Curves.Path, x: number, y: number, props: MonsterProps) {
    super(scene, x, y);
    this.enemyType = props.enemyType;
    const enemyDefinition: EnemyDefinition = enemyDefinitions[this.enemyType];
    this.rank = enemyDefinition.rank;
    this.leader = bossDefinitions[this.enemyType] ?? raidLeaderDefinitions[this.enemyType];
    this.untilAbility = abilityStrength(this.rank).interval;
    this.laneOffset = props.laneOffset ?? { x: 0, y: 0 };
    this.path = path;
    this.flying = enemyDefinition.flying ?? false;
    this.monster = this.scene.add.sprite(0, -this.altitude, this.enemyType)
      .setScale(rankScale[this.rank]);
    this.monster.texture.setFilter(FilterMode.NEAREST);
    this.setSize(this.monster.displayWidth, this.monster.displayHeight);
    // only shown once damaged, to keep big waves readable
    this.hpBar = thinBar(this.scene, this.monster.displayHeight / 2 + 2, this.monster.displayWidth, 0xff3333)
      .setVisible(false);
    if (this.flying) {
      this.shadow = this.createShadow();
    }
    if (this.rank == EnemyRank.RaidLeader) {
      this.add([
        this.scene.add.image(0, this.monster.displayHeight * 0.4, 'leader-ring'),
        this.scene.add.image(0, -this.monster.displayHeight / 2 - 5, 'leader-crown'),
      ]);
    }
    this.add([this.monster, this.hpBar]);
    this.trait = props.trait;
    this.armor = this.trait == EnemyTrait.Armored ? props.armor ?? 0 : 0;
    this.shieldHits = this.trait == EnemyTrait.Shielded ? this.leader?.shell ?? props.shieldHits ?? 0 : 0;
    if (this.shieldHits > 0) {
      this.shieldIcon = this.createShieldIcon();
      this.add(this.shieldIcon);
    } else if (this.trait) {
      this.add(this.scene.add.image(0, -this.monster.displayHeight / 2 - 5 - this.altitude, this.trait).setScale(0.8));
    }
    this.scene.add.existing(this);
    this.scene.physics.add.existing(this);
    // a dragon's sprite is mostly wings and tail
    const radius = this.monster.displayWidth * (this.isBoss ? 0.35 : 0.5);
    const offset = this.monster.displayWidth / 2 - radius;
    (this.body as Phaser.Physics.Arcade.Body).setCircle(radius, offset, offset);

    this.maxHp = enemyDefinition.baseHp * (props.hpMultiplier ?? 1);
    this.hp = this.maxHp;
    this.castleDmg = enemyDefinition.castleDamage;

    this.pathProgressSpeed = enemyDefinition.baseSpeed / this.path.getLength();
    this.pathProgress = props.pathProgress ?? 0;
    this.shortcut = props.shortcut;
  }

  /** On the ground, below everything else. */
  private createShadow(): Phaser.GameObjects.Image {
    const width = this.monster.displayWidth * (this.flying ? 0.6 : 0.8);
    const shadow = this.scene.add.image(0, this.monster.displayHeight * 0.45, 'shadow').setDisplaySize(width, width * 0.35).setAlpha(0.35);
    this.addAt(shadow, 0);
    return shadow;
  }

  private createShieldIcon(): Phaser.GameObjects.Image {
    return this.scene.add.image(0, -this.altitude - this.lift, EnemyTrait.Shielded).setScale((this.monster.displayWidth + 8) / 32);
  }

  private get isBoss(): boolean {
    return this.rank == EnemyRank.Boss;
  }

  /** Whether piercing shots can't get past it. */
  public get stopsPiercing(): boolean {
    return this.leader?.stopsPiercing == true;
  }

  private get altitude(): number {
    return !this.flying ? 0 : this.isBoss ? BOSS_FLYING_HEIGHT : FLYING_HEIGHT;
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

  /** The strongest one wins, like with slows. */
  public hasten({ factor, millis }: Haste) {
    if (factor >= this.haste.factor) {
      this.haste = { factor, remaining: millis };
    }
  }

  /** Path progress per second, after everything that holds it back. */
  private get currentSpeed(): number {
    return this.rootRemaining > 0 || this.tossRemaining > 0 || this.leap ? 0
      : this.pathProgressSpeed * (1 - this.slow.factor) * (this.isEnraged ? ENRAGED_SPEED : 1)
        * this.haste.factor * (this.chargeRemaining > 0 ? CHARGE.factor : 1);
  }

  /** Gets back a fraction of its full health. */
  public heal(fraction: number) {
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * fraction);
    this.updateHpBar();
  }

  private updateHpBar() {
    this.hpBar.displayWidth = this.monster.displayWidth * this.hpFraction;
  }

  public get health(): number {
    return this.hp;
  }

  public get fullHealth(): number {
    return this.maxHp;
  }

  /** Loses a fraction of its full health. */
  public takeFraction(fraction: number): boolean {
    return this.takeDamage(this.maxHp * fraction);
  }

  private get isEnraged(): boolean {
    return this.leader?.enrages == true && this.hp < this.maxHp / 2;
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
    factor *= this.isBoss ? 1 - BOSS_SLOW_RESISTANCE : 1;
    if (factor >= this.slow.factor) {
      this.slow = { factor, remaining: duration };
    }
  }

  /** Not in the middle of a leap, so that it always lands on the path. */
  private get canBeRooted(): boolean {
    return this.rootImmunity <= 0 && !this.leap && !this.isBoss && this.trait != EnemyTrait.Swift;
  }

  public applyRoot() {
    if (this.canBeRooted) {
      this.rootRemaining = ROOT_MILLIS;
      this.rootImmunity = ROOT_MILLIS + ROOT_IMMUNITY_MILLIS;
    }
  }

  /** Throws it into the air. It lands where it was, and can't be thrown or rooted again right after. */
  public toss() {
    if (this.canBeRooted) {
      this.tossRemaining = TOSS.millis;
      this.rootImmunity = TOSS.millis + TOSS.immunityMillis;
      this.showShadow();
    }
  }

  private showShadow() {
    this.shadow ??= this.createShadow();
    this.shadow.setVisible(true);
  }

  private updateToss(delta: number) {
    if (this.tossRemaining <= 0) {
      return;
    }
    this.tossRemaining = Math.max(0, this.tossRemaining - delta);
    this.setLift(TOSS.height, this.tossRemaining / TOSS.millis);
  }

  /** Leaves the path when it gets to its shortcut, and comes down on another part of it. */
  private updateLeap(delta: number, progressBefore: number) {
    if (!this.shortcut) {
      return;
    }
    const { from, to, fromProgress, toProgress } = this.shortcut;
    if (!this.leap) {
      if (progressBefore >= fromProgress || this.pathProgress < fromProgress) {
        return;
      }
      const millis = Math.max(LEAP.minMillis, 1000 * Phaser.Math.Distance.BetweenPoints(from, to) / LEAP.speed);
      this.leap = { millis, remaining: millis };
      this.pathProgress = toProgress; // towers that go for whoever is in front notice right away
      this.showShadow();
    } else {
      this.leap.remaining = Math.max(0, this.leap.remaining - delta);
    }
    this.setLift(LEAP.height, this.leap.remaining / this.leap.millis);
    if (this.leap.remaining == 0) {
      this.leap = undefined;
      landingDust(this.scene, { x: this.x, y: this.y + this.monster.displayHeight / 2 });
    }
  }

  /** Moves everything but the shadow and the ring on the ground up and down. The time goes from 1 to 0, in which it comes back down. */
  private setLift(height: number, time: number) {
    const lift = 4 * height * time * (1 - time);
    this.each((part: Phaser.GameObjects.Image) => {
      if (part != this.shadow && part.texture?.key != 'leader-ring') {
        part.y += this.lift - lift;
      }
    });
    this.lift = lift;
    if (time == 0 && !this.flying) {
      this.shadow?.setVisible(false);
    }
  }

  /** Something stands in its way for a moment. Unlike with roots, that can happen again right after. */
  public holdUp(duration: number) {
    if (!this.isBoss && !this.flying && !this.leap && this.trait != EnemyTrait.Swift) {
      this.rootRemaining = Math.max(this.rootRemaining, duration);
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
    this.haste.remaining -= delta;
    if (this.haste.remaining <= 0) {
      this.haste.factor = 1;
    }
    this.chargeRemaining -= delta;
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
    this.updateLeader(delta);
    this.updateToss(delta);
    const progressBefore = this.pathProgress;
    this.pathProgress += this.currentSpeed * delta / 1000;
    this.updateLeap(delta, progressBefore);
    if (this.pathProgress >= 1) {
      eventBus.emit(events.monsterReachedPathEnd, this);
      this.destroy();
      return;
    }

    if (this.flying) {
      this.flightTime += delta;
      this.monster.y = -this.altitude - this.lift + 1.5 * Math.sin(this.flightTime / 180);
    }
    const currentPosition = new Vector2(this.x, this.y);
    const nextPosition = this.predictPosition(0);
    this.setPosition(nextPosition.x, nextPosition.y);
    this.velocity = nextPosition.subtract(currentPosition).scale(1 / delta * 1000);
    if (this.velocity.lengthSq() > 0) {
      this.playWalk(directionOf(this.velocity));
    }
  }

  private updateLeader(delta: number) {
    if (!this.leader) {
      return;
    }
    const { regeneration = 0, freezesTowers, summons, hastens, shieldsOthers, shell, charges, healsOthers } = this.leader;
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * regeneration * delta / 1000);
    this.untilAbility -= delta;
    if (this.untilAbility > 0) {
      return;
    }
    this.untilAbility = abilityStrength(this.rank).interval;
    if (freezesTowers) {
      eventBus.emit(events.leaderFreezesTowers, this);
    }
    if (summons) {
      eventBus.emit(events.leaderSummons, this, summons);
    }
    if (hastens) {
      eventBus.emit(events.leaderHastens, this);
    }
    if (shieldsOthers) {
      eventBus.emit(events.leaderShields, this);
    }
    if (shell) {
      this.shield(shell);
    }
    if (charges) {
      this.chargeRemaining = CHARGE.millis;
    }
    if (healsOthers) {
      eventBus.emit(events.leaderHeals, this);
    }
  }

  private playWalk(direction: Direction) {
    const { rows } = getEnemySheet(this.enemyType);
    const mirrored = !rows.includes(direction) && rows.includes(Direction.RIGHT);
    const row = mirrored ? Direction.RIGHT : rows.includes(direction) ? direction : Direction.DOWN;
    const animToPlay = `${this.enemyType}Walk${row}`;
    this.monster.setFlipX(mirrored);
    if (animToPlay != this.monster.anims.currentAnim?.key) {
      this.monster.play(animToPlay);
    }
  }

  /** Where this monster will be on the path after the given number of seconds. */
  public predictPosition(seconds: number): Vector2 {
    return this.predictPathPoint(seconds).add(this.laneOffset as Vector2);
  }

  /** The middle of the path where this monster will be after the given number of seconds. In a leap, it can be off the path. */
  public predictPathPoint(seconds: number): Vector2 {
    if (this.shortcut && this.leap) {
      const { from, to } = this.shortcut;
      const time = Math.min(1, 1 - (this.leap.remaining - 1000 * seconds) / this.leap.millis);
      return new Vector2(from.x, from.y).lerp(to as Vector2, time);
    }
    return this.path.getPoint(Math.min(1, this.pathProgress + this.currentSpeed * seconds));
  }

  /** Returns whether this was the killing blow. */
  public takeDamage(dmg: number): boolean {
    if (!this.active) {
      return false; // already dead, e.g. two projectiles landed on the same frame
    }
    this.hp -= dmg;
    this.hpBar.setVisible(true);
    this.updateHpBar();
    if (this.hp <= 0) {
      eventBus.emit(events.monsterKilled, this);
      this.destroy();
      return true;
    }
    return false;
  }
}
