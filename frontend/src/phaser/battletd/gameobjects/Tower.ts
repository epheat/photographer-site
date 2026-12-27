import Phaser from "phaser";
import { Monster } from "@/phaser/battletd/gameobjects/Monster";
import GameScene from "@/phaser/battletd/scenes/GameScene";
import { BlastColors, Depth, explosion, fireColors, goldColors, levelUp, lightning, lobShell, plasmaTrail, sawSparks, sporeColors } from "@/phaser/battletd/gameobjects/effects";
import {
  AttackTowerDefinition,
  projectileSpriteInfos,
  ProjectileType
} from "@/phaser/battletd/model/Towers";
import { PlacedTower, TowerProps } from "@/phaser/battletd/gameobjects/PlacedTower";
import { EnemyRank } from "@/phaser/battletd/model/Enemies";
import { WHETSTONE_MAX_ENEMIES } from "@/phaser/battletd/model/Relics";
import { killXp, levelForXp } from "@/phaser/battletd/model/Upgrades";

const DOUBLE_ATTACK_DELAY_MILLIS = 120;
/** Damage at the very edge of a blast, compared to its center. */
const EDGE_DAMAGE = 0.3;
/** Damage of burning ground every time it hurts, compared to the blast that caused it. */
const GROUND_FIRE_DAMAGE = 0.08;
const LIGHTNING_SOAK_FACTOR = 2;
const blastColors: { [key in ProjectileType]?: BlastColors } = {
  [ProjectileType.Spore]: sporeColors,
  [ProjectileType.MoltenGold]: goldColors,
};

/** How far ahead of an enemy a saw blade comes down, in seconds. */
const SAW_LEAD = 0.4;
/** Enemies count from their center, so a blade already touches them this many pixels further out. */
const SAW_REACH = 5;

/** Comes on top of every reload. The damage of the fastest towers is balanced around it. */
const AIM_MILLIS = 1000 / 60;
/** Fast shots move in steps of at most this long, or they could skip over an enemy. */
const MAX_SHOT_STEP_MILLIS = 1000 / 60;
const SHOT_FADE_MILLIS = 200;
/** How long a shot without a lifespan takes to reach its full size. */
const DEFAULT_GROWTH_MILLIS = 2000;
const SPIN_DEGREES_PER_SECOND = 500;

/** A projectile that flies in a straight line, until it hits something or leaves the map. */
interface Shot {
  readonly sprite: Phaser.GameObjects.Sprite,
  /** In pixels per second. */
  readonly velocity: Phaser.Math.Vector2,
  /** Damage compared to a normal shot. */
  readonly power: number,
  age: number,
  /** Enemies that it has already hurt, if it can hit more than one. */
  readonly hit: Set<Monster>,
}

/** A saw blade over the path. */
interface Blade {
  readonly sprite: Phaser.GameObjects.Image,
  age: number,
  /** The age at which it can hurt each enemy again, for the ones it has hit. */
  readonly nextHits: Map<Monster, number>,
}

/** A tower that attacks. */
export class Tower extends PlacedTower {
  private readonly reloadIndicator: Phaser.GameObjects.Rectangle;
  private readonly towerDefinition: AttackTowerDefinition;
  private shots: Shot[] = [];
  private blades: Blade[] = [];
  private reloadTime: number = 0;
  private reloadRemaining: number = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, props: TowerProps, definition: AttackTowerDefinition) {
    super(scene, x, y, props);
    this.towerDefinition = definition;
    this.reloadIndicator = this.createReloadIndicator();
    this.add(this.reloadIndicator);
  }

  /** Pick the tower up from the map, along with any shots still in the air. */
  destroy(fromScene?: boolean) {
    if (!fromScene) {
      this.shots.forEach(({ sprite }) => sprite.destroy());
      this.blades.forEach(({ sprite }) => {
        this.scene.tweens.killTweensOf(sprite);
        sprite.destroy();
      });
    }
    super.destroy(fromScene);
  }

  private canHit(monster: Monster): boolean {
    return this.stats.hitsFlying || !monster.flying;
  }

  /** Whetstone makes everything that hits several enemies stronger with each of them. */
  private pierceFactor(enemiesHit: number): number {
    return 1 + this.stats.pierceBonus * Math.min(WHETSTONE_MAX_ENEMIES, enemiesHit);
  }

  /** A direct hit is one on the enemy that was aimed at, rather than one that was merely close to it or behind it. */
  private hit(monster: Monster, damage: number, direct: boolean) {
    if (!monster.active || !this.canHit(monster)) {
      return;
    }
    const { slow, soak, burn, directBonus, focusBonus, distantBonus, slowedBonus, executeBelow, piercesDefense, flyingBonus } = this.stats;
    const { type, rootChance = 0 } = this.towerDefinition.projectile;
    const isLightning = type == ProjectileType.Lightning || this.towerDefinition.projectile.chain != undefined;
    const fullDamage = damage
      * (direct ? 1 + directBonus : 1)
      * (focusBonus > 0 ? 1 + focusBonus * monster.addFocus() : 1)
      * (1 + monster.soakBonus * (isLightning ? LIGHTNING_SOAK_FACTOR : 1))
      * (Phaser.Math.Distance.BetweenPoints(this, monster) > this.range / 2 ? 1 + distantBonus : 1)
      * (monster.isSlowed ? 1 + slowedBonus : 1)
      * (monster.flying ? 1 + flyingBonus : 1);
    const absorbed = monster.absorb(fullDamage, piercesDefense);
    if (absorbed == 0) {
      return;
    }
    if (slow) {
      monster.applySlow(slow.factor, slow.duration);
    }
    if (soak > 0) {
      monster.applySoak(soak);
    }
    if (burn > 0) {
      monster.applyBurn(fullDamage * burn, this.dealDamage);
    }
    if (Math.random() < rootChance) {
      monster.applyRoot();
    }
    const executes = monster.rank != EnemyRank.Boss && monster.hpFraction < executeBelow;
    this.dealDamage(monster, executes ? Infinity : absorbed);
  }

  private dealDamage = (monster: Monster, damage: number) => {
    if (!monster.takeDamage(damage) || !this.active) {
      return;
    }
    (this.scene as GameScene).payForKill(monster, this.stats.goldPerKill);
    const levelBefore = levelForXp(this.instance.xp);
    this.instance.xp += killXp[monster.rank] * this.stats.xpMultiplier;
    if (levelForXp(this.instance.xp) > levelBefore) {
      this.refreshStats();
      levelUp(this.scene, this);
    }
  }

  protected createReloadIndicator(): Phaser.GameObjects.Rectangle {
    return this.scene.add.rectangle(0, this.towerSprite.displayHeight / 2 + 1, this.towerSprite.displayWidth, 2, 0xffffff)
      .setVisible(false);
  }

  // should be called every frame. To do this, add towers to a group with runChildUpdate=true
  // https://newdocs.phaser.io/docs/3.60.0/Phaser.GameObjects.Group#runChildUpdate
  update(time: number, delta: number) {
    this.updateShots(delta);
    this.updateBlades(delta);
    this.updateReload(delta);
    if (this.updateFrozen(delta) || this.reloadRemaining > 0) {
      return;
    }
    const monsterToAttack = this.getFurthestInPath();
    if (monsterToAttack) {
      this.fireAt(monsterToAttack);
    }
  }

  /** The enemy in range that is the closest to the castle. */
  protected getFurthestInPath(except?: Monster): Monster | undefined {
    let furthest: Monster | undefined;
    for (const monster of (this.scene as GameScene).monsters.getChildren() as Monster[]) {
      if (monster == except || !this.canHit(monster) || (furthest && monster.pathProgress <= furthest.pathProgress)) {
        continue;
      }
      const distance = Phaser.Math.Distance.BetweenPoints(this, monster);
      if (distance < this.range && distance >= this.minRange) {
        furthest = monster;
      }
    }
    return furthest;
  }

  protected reload() {
    this.reloadTime = this.reloadRemaining = this.stats.reloadTime + AIM_MILLIS;
    this.reloadIndicator.setVisible(true).setScale(1);
  }

  private updateReload(delta: number) {
    if (this.reloadRemaining > 0) {
      this.reloadRemaining -= delta;
      this.reloadIndicator.setVisible(this.reloadRemaining > 0).setScale(Math.max(0, this.reloadRemaining / this.reloadTime), 1);
    }
  }

  protected fireAt(monster: Monster) {
    this.attack(monster);
    if (this.stats.secondShot > 0) {
      const second = this.getFurthestInPath(monster);
      if (second) {
        this.attack(second, this.stats.secondShot);
      }
    }
    if (Math.random() < this.stats.doubleChance) {
      this.scene.time.delayedCall(DOUBLE_ATTACK_DELAY_MILLIS, () => {
        // either of them may be gone by now
        if (this.active && monster.active) {
          this.attack(monster);
        }
      });
    }
    this.reload();
  }

  /** Power is the damage compared to a normal shot. Only bullets can have a different one. */
  private attack(monster: Monster, power: number = 1) {
    switch (this.towerDefinition.projectile.type) {
      case ProjectileType.Lightning:
        this.fireLightning(monster);
        break;
      case ProjectileType.Shell:
      case ProjectileType.Spore:
      case ProjectileType.MoltenGold:
        this.fireShell(monster);
        break;
      case ProjectileType.Saw:
        this.fireSaw(monster);
        break;
      default:
        this.fireBullet(monster, power);
    }
  }

  /** Sends out a blade that stops over the path, in front of the enemy. */
  private fireSaw(monster: Monster) {
    const { speed } = this.towerDefinition.projectile;
    const flightTime = Phaser.Math.Distance.BetweenPoints(this, monster) / speed;
    const ahead = monster.predictPathPoint(flightTime + SAW_LEAD);
    const spot = Phaser.Math.Distance.BetweenPoints(this, ahead) <= this.range ? ahead : monster.predictPathPoint(0);
    const { texture } = projectileSpriteInfos[ProjectileType.Saw];
    const sprite = this.scene.add.image(this.x, this.y, texture).setDepth(Depth.Projectile);
    this.scene.tweens.add({ targets: sprite, x: spot.x, y: spot.y, scale: 2, duration: flightTime * 1000, ease: 'Cubic.easeOut' });
    this.blades.push({ sprite, age: 0, nextHits: new Map() });
  }

  private updateBlades(delta: number) {
    const { size, lifespan = 0, hoverTick = 0 } = this.towerDefinition.projectile;
    this.blades = this.blades.filter(blade => {
      const { sprite, nextHits } = blade;
      blade.age += delta;
      sprite.rotation += delta * 0.02;
      if (blade.age >= lifespan) {
        this.scene.tweens.killTweensOf(sprite);
        this.scene.tweens.add({ targets: sprite, scale: 0, duration: 150, onComplete: () => sprite.destroy() });
        return false;
      }
      (this.scene as GameScene).monstersWithin(sprite, size + SAW_REACH).forEach(({ monster }) => {
        const nextHit = nextHits.get(monster);
        if (blade.age < (nextHit ?? 0) || !this.canHit(monster)) {
          return;
        }
        const others = nextHits.size - (nextHit == undefined ? 0 : 1);
        nextHits.set(monster, blade.age + hoverTick);
        this.hit(monster, this.stats.damage * this.pierceFactor(others), nextHit == undefined);
        sawSparks(this.scene, monster);
      });
      return true;
    });
  }

  protected fireBullet(monster: Monster, power: number = 1) {
    const { speed, lifespan, type, volley } = this.towerDefinition.projectile;
    // short-lived projectiles have to fly faster to cover a longer range
    const actualSpeed = speed * (lifespan ? this.range / this.towerDefinition.range : this.stats.shotSpeed);
    const aim = this.getLeadingAngleToFire(monster, actualSpeed);
    const count = volley?.count ?? 1;
    const spread = Phaser.Math.DegToRad(volley?.spread ?? 0);
    // a full circle has no edges, so its first and last shot shouldn't overlap
    const step = count == 1 ? 0 : spread / (volley?.spread == 360 ? count : count - 1);
    for (let i = 0; i < count; i++) {
      const angle = aim + (i - (count - 1) / 2) * step;
      const { texture, frame, animationKey, orientation } = projectileSpriteInfos[type];
      const sprite = this.scene.add.sprite(this.x, this.y, texture, frame).setDepth(Depth.Projectile);
      if (animationKey) {
        sprite.play(animationKey);
      }
      if (orientation) {
        sprite.setRotation(angle);
      }
      if (type == ProjectileType.Plasma) {
        plasmaTrail(this.scene, sprite);
      }
      this.shots.push({ sprite, velocity: new Phaser.Math.Vector2().setToPolar(angle, actualSpeed), power, age: 0, hit: new Set() });
    }
  }

  /** Hits instantly, then arcs to nearby enemies that haven't been hit yet. */
  protected fireLightning(target: Monster) {
    const struck = this.chainFrom(target);
    lightning(this.scene, [{ x: this.x, y: this.y - 6 }, ...struck.map(({ x, y }) => ({ x, y }))]);
    this.hitChain(struck);
  }

  private hitChain(struck: Monster[], damage: number = this.stats.damage) {
    const falloff = this.towerDefinition.projectile.chain?.falloff ?? 1;
    struck.forEach((monster, i) => this.hit(monster, damage * Math.pow(falloff, i), i == 0));
  }

  /** The enemies that lightning reaches by jumping onward from its first target, starting with that target. */
  private chainFrom(target: Monster): Monster[] {
    const jumpRange = this.towerDefinition.projectile.chain?.jumpRange ?? 0;
    const jumps = this.stats.jumps;
    const monsters = (this.scene as GameScene).monsters.getChildren() as Monster[];
    const struck = [target];
    while (struck.length <= jumps) {
      const last = struck[struck.length - 1];
      const next = monsters
        .filter(monster => !struck.includes(monster))
        .map(monster => ({ monster, distance: Phaser.Math.Distance.BetweenPoints(last, monster) }))
        .filter(({ distance }) => distance <= jumpRange)
        .sort((a, b) => a.distance - b.distance)[0];
      if (!next) {
        break;
      }
      struck.push(next.monster);
    }
    return struck;
  }

  /** Lobs a shell over everything in the way, to land where the target is going to be. */
  protected fireShell(target: Monster) {
    const { type, speed, splashRadius = 0 } = this.towerDefinition.projectile;
    let landing = target.predictPosition(0);
    let flightTime = 0;
    for (let i = 0; i < 6; i++) {
      flightTime = Phaser.Math.Distance.BetweenPoints(this, landing) / (speed * this.stats.shotSpeed);
      landing = target.predictPosition(flightTime);
    }
    const scene = this.scene as GameScene;
    const damage = this.stats.damage;
    lobShell(scene, projectileSpriteInfos[type].texture, { x: this.x, y: this.y }, landing, flightTime * 1000, () => {
      explosion(scene, landing, splashRadius, blastColors[type] ?? fireColors);
      if (this.stats.leavesFire && this.active) {
        scene.burnGround(landing, splashRadius, damage * GROUND_FIRE_DAMAGE, this.dealDamage);
      }
      scene.monstersWithin(landing, splashRadius)
        .filter(({ monster }) => this.canHit(monster))
        .sort((a, b) => a.distance - b.distance)
        .forEach(({ monster, distance }, i) => {
          const falloff = 1 - (1 - EDGE_DAMAGE) * distance / splashRadius;
          this.hit(monster, damage * falloff, i == 0);
        });
    });
  }

  private updateShots(delta: number) {
    if (this.shots.length == 0) {
      return;
    }
    const steps = Math.ceil(delta / MAX_SHOT_STEP_MILLIS);
    for (let i = 0; i < steps; i++) {
      // a copy, because the ones that die are taken off the list
      const monsters = (this.scene as GameScene).monsters.getChildren().slice() as Monster[];
      this.shots.forEach(shot => this.moveShot(shot, delta / steps, monsters));
    }
    this.shots = this.shots.filter(({ sprite }) => sprite.active);
  }

  private moveShot(shot: Shot, delta: number, monsters: Monster[]) {
    const { sprite, velocity } = shot;
    if (!sprite.active) {
      return;
    }
    const { type, size, drag, growth, lifespan } = this.towerDefinition.projectile;
    const seconds = delta / 1000;
    shot.age += delta;
    if (drag) {
      velocity.scale(Math.pow(drag, seconds));
    }
    sprite.setPosition(sprite.x + velocity.x * seconds, sprite.y + velocity.y * seconds);
    if (projectileSpriteInfos[type].orientation == 'spin') {
      sprite.angle += SPIN_DEGREES_PER_SECOND * seconds;
    }
    if (growth) {
      sprite.setScale(1 + (growth - 1) * Math.min(1, shot.age / (lifespan ?? DEFAULT_GROWTH_MILLIS)));
    }
    if (lifespan) {
      sprite.setAlpha(Math.min(1, 1 - (shot.age - lifespan) / SHOT_FADE_MILLIS));
    }
    // shots that miss would otherwise keep flying forever
    if ((lifespan && shot.age >= lifespan + SHOT_FADE_MILLIS) || !(this.scene as GameScene).isOnMap(sprite)) {
      sprite.destroy();
      return;
    }
    const { x, y, scale } = sprite;
    const radius = Math.floor(size * scale);
    // this runs thousands of times per frame in a big battle
    for (const monster of monsters) {
      const dx = monster.x - x;
      const dy = monster.y - y;
      const reach = radius + monster.hitRadius;
      if (dx * dx + dy * dy <= reach * reach) {
        this.hitWithShot(shot, monster);
        if (!sprite.active) {
          return;
        }
      }
    }
  }

  // inspiration from https://www.reddit.com/r/gamedev/comments/3hgxs7/projectile_interception_how_ai_lead_their_shots/cu7lg92/
  protected getLeadingAngleToFire(monster: Monster, projectileSpeed: number): number {
    // in case the tower can't actually hit the monster based on its current path/speed and the projectile speed, we'll
    // fire directly toward the monster's current location.
    const directAngle = Phaser.Math.Angle.BetweenPoints(this, monster);

    const deltaX = monster.x - this.x;
    const deltaY = monster.y - this.y;
    const a = monster.velocity.x * monster.velocity.x + monster.velocity.y * monster.velocity.y - projectileSpeed * projectileSpeed;
    const b = 2 * deltaX * monster.velocity.x + 2 * deltaY * monster.velocity.y;
    const c = deltaX * deltaX + deltaY * deltaY;

    const t_plus = (-b + Math.sqrt(b * b - 4*a*c)) / 2 / a;
    const t_minus = (-b - Math.sqrt(b * b - 4*a*c)) / 2 / a;

    if (t_plus > 0) {
      return new Phaser.Math.Vector2(monster.x, monster.y).add(monster.velocity.clone().scale(t_plus).subtract(new Phaser.Math.Vector2(this.x, this.y))).angle();
    } else if (t_minus > 0) {
      return new Phaser.Math.Vector2(monster.x, monster.y).add(monster.velocity.clone().scale(t_minus).subtract(new Phaser.Math.Vector2(this.x, this.y))).angle();
    } else {
      return directAngle;
    }
  }

  private hitWithShot(shot: Shot, target: Monster) {
    if (!target.active || !this.canHit(target) || shot.hit.has(target)) {
      return;
    }
    const damage = this.stats.damage * shot.power * this.pierceFactor(shot.hit.size);
    const isFirstHit = shot.hit.size == 0;
    shot.hit.add(target);
    if (!this.towerDefinition.projectile.pierce) {
      shot.sprite.destroy();
    }
    if (this.towerDefinition.projectile.chain) {
      const struck = this.chainFrom(target);
      if (struck.length > 1) {
        lightning(this.scene, struck.map(({ x, y }) => ({ x, y })));
      }
      this.hitChain(struck, damage);
    } else {
      this.hit(target, damage, isFirstHit);
    }
  }
}
