import Phaser from "phaser";
import { Monster } from "@/phaser/battletd/gameobjects/Monster";
import GameScene from "@/phaser/battletd/scenes/GameScene";
import { Depth, explosion, fireColors, levelUp, lightning, lobShell, plasmaTrail, sporeColors } from "@/phaser/battletd/gameobjects/effects";
import {
  projectileSpriteInfos,
  ProjectileType,
  TowerDefinition,
  towerDefinitions,
  towerSpriteInfos
} from "@/phaser/battletd/model/Towers";
import { TowerInstance } from "@/phaser/battletd/model/GameState";
import { EnemyRank } from "@/phaser/battletd/model/Enemies";
import { killXp, levelForXp, towerContext, TowerStats, towerStats } from "@/phaser/battletd/model/Upgrades";
import { SpriteInfo } from "@/phaser/battletd/model/Common";
import FilterMode = Phaser.Textures.FilterMode;
import ArcadePhysicsCallback = Phaser.Types.Physics.Arcade.ArcadePhysicsCallback;

const DOUBLE_ATTACK_DELAY_MILLIS = 120;
/** Damage at the very edge of a blast, compared to its center. */
const EDGE_DAMAGE = 0.3;
/** Damage of burning ground every time it hurts, compared to the blast that caused it. */
const GROUND_FIRE_DAMAGE = 0.08;
const LIGHTNING_SOAK_FACTOR = 2;

export interface TowerProps {
  readonly instance: TowerInstance,
  /** Whether the tower stands on a marked plot. */
  readonly boosted: boolean,
  /** The map tile it stands on, see tileKey(). */
  readonly tile: string,
}

export class Tower extends Phaser.GameObjects.Container {
  private readonly towerSprite: Phaser.GameObjects.Sprite;
  private readonly reloadIndicator: Phaser.GameObjects.Rectangle;
  public readonly instance: TowerInstance;
  private readonly boosted: boolean;
  private readonly tile: string;
  private stats: TowerStats;
  private readonly towerDefinition: TowerDefinition;
  private readonly projectiles: Phaser.Physics.Arcade.Group;
  private readonly collider: Phaser.Physics.Arcade.Collider;
  private reloading: boolean = false;
  private frozenRemaining: number = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, props: TowerProps) {
    super(scene, x, y);
    this.instance = props.instance;
    this.boosted = props.boosted;
    this.tile = props.tile;
    this.towerDefinition = towerDefinitions[this.instance.towerId];
    this.stats = towerStats(this.instance, undefined, this.boosted);
    this.towerSprite = this.createTowerSprite();
    this.reloadIndicator = this.createReloadIndicator();
    this.add([this.towerSprite, this.reloadIndicator, ...this.createStars()]);

    this.setDepth(Depth.Tower);
    this.scene.add.existing(this);
    this.projectiles = this.scene.physics.add.group();
    this.collider = this.scene.physics.add.overlap(this.projectiles, (this.scene as GameScene).monsters, this.hitMonster.bind(this));
  }

  /** To be called whenever something changes that the stats depend on, like the active synergies or the towers around it. */
  public refreshStats() {
    const { gameState } = (this.scene as GameScene).gameSimulator;
    this.stats = towerStats(this.instance, towerContext(gameState, this.tile), this.boosted);
  }

  /** Keeps the tower from attacking for a while. */
  public freeze(duration: number) {
    this.frozenRemaining = duration;
    this.towerSprite.setTint(0x7fd0ff);
  }

  public get range(): number {
    return this.stats.range;
  }

  public get minRange(): number {
    return this.stats.minRange;
  }

  /** Pick the tower up from the map, along with any shots still in the air. */
  destroy(fromScene?: boolean) {
    if (!fromScene) {
      this.scene.tweens.killTweensOf(this.reloadIndicator);
      this.collider.destroy();
      this.projectiles.destroy(true);
    }
    super.destroy(fromScene);
  }

  /** A direct hit is one on the enemy that was aimed at, rather than one that was merely close to it or behind it. */
  private hit(monster: Monster, damage: number, direct: boolean) {
    if (!monster.active) {
      return;
    }
    const { slow, soak, burn, directBonus, focusBonus, distantBonus, slowedBonus, executeBelow, piercesDefense } = this.stats;
    const { type, rootChance = 0 } = this.towerDefinition.projectile;
    const isLightning = type == ProjectileType.Lightning || this.towerDefinition.projectile.chain != undefined;
    const fullDamage = damage
      * (direct ? 1 + directBonus : 1)
      * (focusBonus > 0 ? 1 + focusBonus * monster.addFocus() : 1)
      * (1 + monster.soakBonus * (isLightning ? LIGHTNING_SOAK_FACTOR : 1))
      * (Phaser.Math.Distance.BetweenPoints(this, monster) > this.range / 2 ? 1 + distantBonus : 1)
      * (monster.isSlowed ? 1 + slowedBonus : 1);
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
    const levelBefore = levelForXp(this.instance.xp);
    this.instance.xp += killXp[monster.rank] * this.stats.xpMultiplier;
    if (levelForXp(this.instance.xp) > levelBefore) {
      this.refreshStats();
      levelUp(this.scene, this);
    }
  }

  protected createStars(): Phaser.GameObjects.Star[] {
    const { stars } = this.instance;
    if (stars == 1) {
      return [];
    }
    const y = -this.towerSprite.displayHeight / 2 - 2;
    return Array.from({ length: stars }, (_, i) =>
      this.scene.add.star((i - (stars - 1) / 2) * 7, y, 5, 1.8, 4, 0xffe14a).setStrokeStyle(1, 0x5a3a00));
  }

  protected createTowerSprite(): Phaser.GameObjects.Sprite {
    const spriteInfo: SpriteInfo = towerSpriteInfos[this.instance.towerId];
    const sprite = this.scene.add.sprite(0, 0, spriteInfo.texture, spriteInfo.frame)
      .setScale(1 + 0.15 * (this.instance.stars - 1));
    sprite.texture.setFilter(FilterMode.NEAREST);
    return sprite;
  }

  protected createReloadIndicator(): Phaser.GameObjects.Rectangle {
    return this.scene.add.rectangle(0, this.towerSprite.displayHeight / 2 + 1, this.towerSprite.displayWidth, 2, 0xffffff)
      .setVisible(false);
  }

  // should be called every frame. To do this, add towers to a group with runChildUpdate=true
  // https://newdocs.phaser.io/docs/3.60.0/Phaser.GameObjects.Group#runChildUpdate
  update(time: number, delta: number) {
    this.removeStrayProjectiles();
    if (this.frozenRemaining > 0) {
      this.frozenRemaining -= delta;
      if (this.frozenRemaining > 0) {
        return;
      }
      this.towerSprite.clearTint();
    }
    if (this.reloading) {
      return;
    }
    const monsterToAttack = this.getFurthestInPath((this.scene as GameScene).monsters);
    if (monsterToAttack) {
      this.fireAt(monsterToAttack);
    }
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

  protected getFurthestInPath(monsters: Phaser.GameObjects.Group): Monster | undefined {
    const monsterUnits = monsters.getChildren() as Monster[];
    const monstersInRange = monsterUnits.filter(monster => {
      const distance = Phaser.Math.Distance.BetweenPoints(this, monster);
      return distance < this.range && distance >= this.minRange;
    });
    if (monstersInRange.length == 0) {
      return;
    }
    return monstersInRange.reduce((curr, prev) => curr.pathProgress > prev.pathProgress ? curr : prev);
  }

  protected reload() {
    if (this.reloading) {
      return;
    }
    this.reloading = true;
    this.reloadIndicator.setVisible(true);
    this.reloadIndicator.setScale(1);

    this.scene.tweens.add({
      targets: this.reloadIndicator,
      duration: this.stats.reloadTime,
      scaleX: 0.0,
      onComplete: () => {
        this.reloadIndicator.setVisible(false);
        this.reloading = false;
      }
    });
  }

  protected fireAt(monster: Monster) {
    if (this.reloading) {
      return;
    }

    this.attack(monster);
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

  private attack(monster: Monster) {
    switch (this.towerDefinition.projectile.type) {
      case ProjectileType.Lightning:
        this.fireLightning(monster);
        break;
      case ProjectileType.Shell:
      case ProjectileType.Spore:
        this.fireShell(monster);
        break;
      default:
        this.fireBullet(monster);
    }
  }

  protected fireBullet(monster: Monster) {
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
      const projectile = this.createProjectile();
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

  private hitChain(struck: Monster[]) {
    const falloff = this.towerDefinition.projectile.chain?.falloff ?? 1;
    struck.forEach((monster, i) => this.hit(monster, this.stats.damage * Math.pow(falloff, i), i == 0));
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
      explosion(scene, landing, splashRadius, type == ProjectileType.Spore ? sporeColors : fireColors);
      if (this.stats.leavesFire && this.active) {
        scene.burnGround(landing, splashRadius, damage * GROUND_FIRE_DAMAGE, this.dealDamage);
      }
      scene.monstersWithin(landing, splashRadius)
        .sort((a, b) => a.distance - b.distance)
        .forEach(({ monster, distance }, i) => {
          const falloff = 1 - (1 - EDGE_DAMAGE) * distance / splashRadius;
          this.hit(monster, damage * falloff, i == 0);
        });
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
    if (!shot.active || !target.active) {
      return;
    }
    let isFirstHit = true;
    if (this.towerDefinition.projectile.pierce) {
      const alreadyHit: Set<Monster> = shot.getData('hit') ?? new Set<Monster>();
      if (alreadyHit.has(target)) {
        return;
      }
      isFirstHit = alreadyHit.size == 0;
      shot.setData('hit', alreadyHit.add(target));
    } else {
      shot.destroy();
    }
    if (this.towerDefinition.projectile.chain) {
      const struck = this.chainFrom(target);
      if (struck.length > 1) {
        lightning(this.scene, struck.map(({ x, y }) => ({ x, y })));
      }
      this.hitChain(struck);
    } else {
      this.hit(target, this.stats.damage, isFirstHit);
    }
  }
}
