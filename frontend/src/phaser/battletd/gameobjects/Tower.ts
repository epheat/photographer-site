import Phaser from "phaser";
import { Monster } from "@/phaser/battletd/gameobjects/Monster";
import GameScene from "@/phaser/battletd/scenes/GameScene";
import { BlastColors, Depth, explosion, fireColors, goldColors, iceColors, levelUp, lightning, lobShell, plasmaTrail, sawSparks, shieldBlock, sporeColors, thinBar } from "@/phaser/battletd/gameobjects/effects";
import {
  AttackTowerDefinition,
  projectileSpriteInfos,
  ProjectileType,
  targetsLeadersFirst
} from "@/phaser/battletd/model/Towers";
import { PlacedTower, TowerProps } from "@/phaser/battletd/gameobjects/PlacedTower";
import { EnemyRank, isLeader } from "@/phaser/battletd/model/Enemies";
import { WHETSTONE_MAX_ENEMIES } from "@/phaser/battletd/model/Relics";
import { killXp, levelForXp } from "@/phaser/battletd/model/Upgrades";
import { SpriteInfo } from "@/phaser/battletd/model/Common";
import FilterMode = Phaser.Textures.FilterMode;
import ArcadePhysicsCallback = Phaser.Types.Physics.Arcade.ArcadePhysicsCallback;

export const DOUBLE_ATTACK_DELAY_MILLIS = 120;
/** Damage at the very edge of a blast, compared to its center. */
const EDGE_DAMAGE = 0.3;
/** Damage of burning ground every time it hurts, compared to the blast that caused it. */
const GROUND_FIRE_DAMAGE = 0.08;
const LIGHTNING_SOAK_FACTOR = 2;
const blastColors: { [key in ProjectileType]?: BlastColors } = {
  [ProjectileType.Spore]: sporeColors,
  [ProjectileType.MoltenGold]: goldColors,
  [ProjectileType.Ice]: iceColors,
  [ProjectileType.Coin]: goldColors,
};

/** How far ahead of an enemy a saw blade comes down, in seconds. */
const SAW_LEAD = 0.4;
/** Enemies count from their center, so a blade already touches them this many pixels further out. */
const SAW_REACH = 5;

/** A saw blade over the path. */
interface Blade {
  readonly sprite: Phaser.GameObjects.Image,
  age: number,
  /** The age at which it can hurt each enemy again, for the ones it has hit. */
  readonly nextHits: Map<Monster, number>,
}

/** A tower that attacks. */
export class Tower extends PlacedTower {
  /** Shots can land after the tower is gone, when it doesn't have a scene anymore. */
  protected readonly gameScene: GameScene;
  private readonly reloadIndicator: Phaser.GameObjects.Image;
  protected readonly towerDefinition: AttackTowerDefinition;
  private readonly projectiles: Phaser.Physics.Arcade.Group;
  private readonly collider: Phaser.Physics.Arcade.Collider;
  private blades: Blade[] = [];
  private reloading: boolean = false;
  private reloadTween?: Phaser.Tweens.Tween;
  private surge = { fireRate: 0, remaining: 0 };
  private surgeGlow?: Phaser.GameObjects.Arc;

  constructor(scene: Phaser.Scene, x: number, y: number, props: TowerProps, definition: AttackTowerDefinition) {
    super(scene, x, y, props);
    this.gameScene = scene as GameScene;
    this.towerDefinition = definition;
    this.reloadIndicator = this.createReloadIndicator();
    this.add(this.reloadIndicator);
    this.projectiles = this.scene.physics.add.group();
    this.collider = this.scene.physics.add.overlap(this.projectiles, (this.scene as GameScene).monsters, this.hitMonster.bind(this));
  }

  /** Pick the tower up from the map, along with any shots still in the air. */
  destroy(fromScene?: boolean) {
    if (!fromScene) {
      this.scene.tweens.killTweensOf(this.reloadIndicator);
      this.collider.destroy();
      this.projectiles.destroy(true);
      this.endSurge();
      this.blades.forEach(({ sprite }) => {
        this.scene.tweens.killTweensOf(sprite);
        sprite.destroy();
      });
    }
    super.destroy(fromScene);
  }

  protected canHit(monster: Monster): boolean {
    return this.stats.hitsFlying || !monster.flying;
  }

  /** Whetstone makes everything that hits several enemies stronger with each of them. */
  private pierceFactor(enemiesHit: number): number {
    return 1 + this.stats.pierceBonus * Math.min(WHETSTONE_MAX_ENEMIES, enemiesHit);
  }

  /** A direct hit is one on the enemy that was aimed at, rather than one that was merely close to it or behind it. */
  protected hit(monster: Monster, damage: number, direct: boolean) {
    if (!monster.active || !this.canHit(monster)) {
      return;
    }
    const { slow, soak, burn, directBonus, focusBonus, distantBonus, slowedBonus, executeBelow, piercesDefense, flyingBonus, leaderBonus } = this.stats;
    const { type, rootChance = 0, tossChance = 0 } = this.towerDefinition.projectile;
    const isLightning = type == ProjectileType.Lightning || this.towerDefinition.projectile.chain != undefined;
    const fullDamage = damage
      * (direct ? 1 + directBonus : 1)
      * (focusBonus > 0 ? 1 + focusBonus * monster.addFocus() : 1)
      * (1 + monster.soakBonus * (isLightning ? LIGHTNING_SOAK_FACTOR : 1))
      * (Phaser.Math.Distance.BetweenPoints(this, monster) > this.range / 2 ? 1 + distantBonus : 1)
      * (monster.isSlowed ? 1 + slowedBonus : 1)
      * (monster.flying ? 1 + flyingBonus : 1)
      * (isLeader(monster.rank) ? 1 + leaderBonus : 1);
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
    if (Math.random() < tossChance) {
      monster.toss();
    }
    const executes = monster.rank != EnemyRank.Boss && monster.hpFraction < executeBelow;
    this.dealDamage(monster, executes ? Infinity : absorbed);
  }

  protected dealDamage = (monster: Monster, damage: number) => {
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

  protected createReloadIndicator(): Phaser.GameObjects.Image {
    return thinBar(this.scene, this.towerSprite.displayHeight / 2 + 1, this.towerSprite.displayWidth, 0xffffff).setVisible(false);
  }

  // should be called every frame. To do this, add towers to a group with runChildUpdate=true
  // https://newdocs.phaser.io/docs/3.60.0/Phaser.GameObjects.Group#runChildUpdate
  update(time: number, delta: number) {
    this.removeStrayProjectiles();
    this.updateBlades(delta);
    this.updateSurge(delta);
    if (!this.updateFrozen(delta) && !this.reloading) {
      this.act();
    }
  }

  /** Called on every frame that the tower is ready to attack. */
  protected act() {
    const monsterToAttack = this.getTarget();
    if (monsterToAttack) {
      this.fireAt(monsterToAttack);
    }
  }

  /** Attacks faster for a while. */
  public startSurge(fireRate: number, duration: number) {
    this.surge = { fireRate, remaining: duration };
    this.reloadTween?.setTimeScale(1 + fireRate);
    if (!this.surgeGlow) {
      this.surgeGlow = this.scene.add.circle(0, 0, 12, 0xffe14a, 0.6);
      this.addAt(this.surgeGlow, 0);
    }
  }

  private updateSurge(delta: number) {
    if (this.surge.remaining <= 0) {
      return;
    }
    this.surge.remaining -= delta;
    if (this.surge.remaining <= 0) {
      this.endSurge();
    }
  }

  private endSurge() {
    this.surge = { fireRate: 0, remaining: 0 };
    this.reloadTween?.setTimeScale(1);
    this.surgeGlow?.destroy();
    this.surgeGlow = undefined;
  }

  protected getNearest(monsters: Phaser.GameObjects.Group): Monster | undefined {
    const monsterUnits = monsters.getChildren() as Monster[];
    const monsterDistances = monsterUnits
      .map(monster => { return { monster: monster, distance: Phaser.Math.Distance.Between(this.x, this.y, monster.x, monster.y) }})
      .filter(mon => mon.distance < this.range);
    if (monsterDistances.length == 0) {
      return;
    } else {
      return monsterDistances.reduce((curr, prev) => curr.distance > prev.distance ? curr : prev).monster;
    }
  }

  /** The enemy that is the furthest along the path, out of the ones that this tower cares most about. */
  protected getTarget(except?: Monster): Monster | undefined {
    const monstersInRange = (this.gameScene.monsters.getChildren() as Monster[]).filter(monster => {
      const distance = Phaser.Math.Distance.BetweenPoints(this, monster);
      return distance < this.range && distance >= this.minRange && this.canHit(monster) && monster != except;
    });
    if (monstersInRange.length == 0) {
      return;
    }
    return monstersInRange.reduce((best, monster) => this.compareTargets(monster, best) < 0 ? monster : best);
  }

  /** For sorting enemies by how much this tower wants to attack them. */
  protected compareTargets(a: Monster, b: Monster): number {
    return this.targetPriority(b) - this.targetPriority(a) || b.pathProgress - a.pathProgress;
  }

  private targetPriority({ rank }: Monster): number {
    return targetsLeadersFirst(this.instance.towerId) && isLeader(rank) ? rank : 0;
  }

  protected reload() {
    if (this.reloading) {
      return;
    }
    this.reloading = true;
    this.reloadIndicator.setVisible(true);
    this.reloadIndicator.displayWidth = this.towerSprite.displayWidth;

    this.reloadTween = this.scene.tweens.add({
      targets: this.reloadIndicator,
      duration: this.stats.reloadTime,
      scaleX: 0.0,
      onComplete: () => {
        this.reloadIndicator.setVisible(false);
        this.reloading = false;
        this.reloadTween = undefined;
      }
    }).setTimeScale(1 + this.surge.fireRate);
  }

  protected fireAt(monster: Monster) {
    if (this.reloading) {
      return;
    }

    this.attack(monster);
    if (this.stats.secondShot > 0) {
      const second = this.getTarget(monster);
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
    const { speed, drag, lifespan, type, volley } = this.towerDefinition.projectile;
    // short-lived projectiles have to fly faster to cover a longer range
    const actualSpeed = speed * (lifespan ? this.range / this.towerDefinition.range : this.stats.shotSpeed);
    const aim = this.getLeadingAngleToFire(monster, actualSpeed);
    const count = volley?.count ?? 1;
    const spread = Phaser.Math.DegToRad(volley?.spread ?? 0);
    // a full circle has no edges, so its first and last shot shouldn't overlap
    const step = count == 1 ? 0 : spread / (volley?.spread == 360 ? count : count - 1);
    for (let i = 0; i < count; i++) {
      const angle = aim + (i - (count - 1) / 2) * step;
      const projectile = this.createProjectile().setData('power', power);
      this.scene.physics.velocityFromRotation(angle, actualSpeed, projectile.body.velocity);
      if (drag) {
        projectile.body.setDamping(true).setDrag(drag);
      }
      const { orientation } = projectileSpriteInfos[type];
      if (orientation == 'forward') {
        projectile.setRotation(angle);
      } else if (orientation == 'spin') {
        projectile.setRotation(angle).setAngularVelocity(500);
      }
      if (type == ProjectileType.Plasma) {
        plasmaTrail(this.scene, projectile);
      }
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
      this.blast(landing, splashRadius, damage);
    });
  }

  /** Hits everything around a point, and what is in the middle of it the hardest. */
  protected blast(at: Phaser.Math.Vector2, radius: number, damage: number) {
    const scene = this.gameScene;
    explosion(scene, at, radius, blastColors[this.towerDefinition.projectile.type] ?? fireColors);
    if (this.stats.leavesFire && this.active) {
      scene.burnGround(at, radius, damage * GROUND_FIRE_DAMAGE, this.dealDamage);
    }
    scene.monstersWithin(at, radius)
      .filter(({ monster }) => this.canHit(monster))
      .sort((a, b) => a.distance - b.distance)
      .forEach(({ monster, distance }, i) => {
        const falloff = 1 - (1 - EDGE_DAMAGE) * distance / radius;
        this.hit(monster, damage * falloff, i == 0);
      });
  }

  /** Shots that miss would otherwise keep flying, and be simulated, forever. */
  protected removeStrayProjectiles() {
    const bounds = this.scene.physics.world.bounds;
    this.projectiles.getChildren().slice().forEach(child => {
      const { x, y } = child as Phaser.GameObjects.Sprite;
      if (!bounds.contains(x, y)) {
        child.destroy();
      }
    });
  }

  protected createProjectile(): Phaser.Types.Physics.Arcade.ImageWithDynamicBody {
    const projectileDef = this.towerDefinition.projectile;
    const spriteInfo: SpriteInfo = projectileSpriteInfos[projectileDef.type];
    const projectile = this.scene.physics.add.sprite(this.x, this.y, spriteInfo.texture, spriteInfo.frame);
    projectile.setDepth(Depth.Projectile);
    projectile.texture.setFilter(FilterMode.NEAREST);
    if (spriteInfo.animationKey) {
      projectile.anims.play(spriteInfo.animationKey);
    }
    const projectileSize = projectileDef.size;
    // offset the hitbox, since the body is positioned from the top-left of the gameobject.
    // see: https://phaser.discourse.group/t/circular-collider-using-setcircle-is-not-centred-properly/8263/2
    projectile.setCircle(projectileSize, projectile.body.halfWidth - projectileSize, projectile.body.halfHeight - projectileSize);

    const lifespan = projectileDef.lifespan;
    if (lifespan) {
      // after {lifespan}ms, fade and destroy
      this.scene.tweens.add({
        targets: projectile,
        delay: lifespan,
        duration: 200,
        alpha: 0.0,
        onComplete: () => {
          projectile.destroy();
        }
      })
    }
    const growth = projectileDef.growth;
    if (growth) {
      // over {lifespan}ms, grow to {growth} scale
      this.scene.tweens.add({
        targets: projectile,
        duration: lifespan ?? 2000,
        scale: growth,
      });
    }
    this.projectiles.add(projectile);
    return projectile;
  }

  // inspiration from https://www.reddit.com/r/gamedev/comments/3hgxs7/projectile_interception_how_ai_lead_their_shots/cu7lg92/
  protected getLeadingAngleToFire(monster: Monster, projectileSpeed: number): number {
    // in case the tower can't actually hit the monster based on its current path/speed and the projectile speed, we'll
    // fire directly toward the monster's current location.
    const directAngle = this.getDirectFireVector(monster).angle();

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

  protected getDirectFireVector(monster: Monster): Phaser.Math.Vector2 {
    const angle = Phaser.Math.RadToDeg(Phaser.Math.Angle.Between(this.x, this.y, monster.x, monster.y));
    return this.scene.physics.velocityFromAngle(angle, this.towerDefinition.projectile.speed);
  }

  protected hitMonster: ArcadePhysicsCallback = (projectile, monster): void => {
    const shot = projectile as Phaser.GameObjects.Sprite;
    const target = monster as Monster;
    // a shot can overlap several monsters in one frame, but only a piercing one may hurt them all
    if (!shot.active || !target.active || !this.canHit(target)) {
      return;
    }
    let isFirstHit = true;
    let damage = this.stats.damage * shot.getData('power');
    if (this.towerDefinition.projectile.pierce) {
      const alreadyHit: Set<Monster> = shot.getData('hit') ?? new Set<Monster>();
      if (alreadyHit.has(target)) {
        return;
      }
      isFirstHit = alreadyHit.size == 0;
      damage *= this.pierceFactor(alreadyHit.size);
      shot.setData('hit', alreadyHit.add(target));
      if (target.stopsPiercing && !this.stats.piercesDefense) {
        shieldBlock(this.scene, shot);
        shot.destroy();
      }
    } else {
      shot.destroy();
    }
    const { chain, splashRadius } = this.towerDefinition.projectile;
    if (splashRadius) {
      this.blast(new Phaser.Math.Vector2(target.x, target.y), splashRadius, damage);
    } else if (chain) {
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
