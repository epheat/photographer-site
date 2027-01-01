import Phaser from "phaser";
import { Shortcut } from "@/phaser/battletd/model/Shortcuts";

type Point = { x: number, y: number };

/** Draw order for everything that sits on top of the map. */
export enum Depth {
  Plot = 1,
  Mine = 1.5,
  Tower = 2,
  Monster,
  RaidLeader = 3.25,
  Boss = 4,
  /** Whatever fights for the player away from its tower. Bosses that fly are half a step above the others. */
  Ally = 4.7,
  Projectile = 5,
  Effect,
  Overlay,
}

const LEAP_COLOR = 0xffa04a;

/** Small round texture shared by all particle effects. Tint it to taste. */
export function createEffectTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('spark')) {
    return;
  }
  const graphics = scene.make.graphics({}, false);
  graphics.fillStyle(0xffffff).fillCircle(4, 4, 4);
  graphics.generateTexture('spark', 8, 8).clear();

  // projectiles, pointing to the right
  graphics.fillStyle(0x6b4423).fillRect(1, 2, 10, 1);
  graphics.fillStyle(0xf4f4f4).fillRect(0, 1, 3, 1).fillRect(0, 3, 3, 1).fillTriangle(10, 0, 14, 2.5, 10, 5);
  graphics.generateTexture('arrow', 14, 5).clear();

  graphics.fillStyle(0x3a2a1a).fillRect(0, 2, 16, 3);
  graphics.fillStyle(0xc9d3dc).fillTriangle(14, 0, 22, 3.5, 14, 7).fillRect(0, 0, 4, 2).fillRect(0, 5, 4, 2);
  graphics.generateTexture('bolt', 22, 7).clear();

  graphics.fillStyle(0x2f6b2a).fillEllipse(5, 3, 10, 6);
  graphics.fillStyle(0x9be05a).fillEllipse(5, 3, 7, 4);
  graphics.fillStyle(0x2f6b2a).fillRect(1, 3, 8, 1);
  graphics.generateTexture('leaf', 10, 6).clear();

  graphics.fillStyle(0x2c4a1e).fillTriangle(0, 0, 9, 2.5, 0, 5);
  graphics.fillStyle(0xe8f5c8).fillRect(0, 2, 5, 1);
  graphics.generateTexture('thorn', 9, 5).clear();

  graphics.fillStyle(0x2b6fc4).fillCircle(5, 5, 5);
  graphics.fillStyle(0x6fc1ff).fillCircle(5, 5, 3.5);
  graphics.fillStyle(0xffffff).fillRect(3, 2, 2, 2);
  graphics.generateTexture('water', 10, 10).clear();

  graphics.fillStyle(0x4aa3e0).fillTriangle(0, 3.5, 5, 0, 14, 3.5).fillTriangle(0, 3.5, 5, 7, 14, 3.5);
  graphics.fillStyle(0xe6f8ff).fillTriangle(3, 3.5, 6, 1.5, 12, 3.5);
  graphics.generateTexture('ice', 14, 7).clear();

  graphics.lineStyle(7, 0x2b6fc4, 0.9).beginPath().arc(0, 15, 12, -1.1, 1.1).strokePath();
  graphics.lineStyle(3, 0xd8f3ff, 1).beginPath().arc(1, 15, 14, -1.0, 1.0).strokePath();
  graphics.generateTexture('wave', 18, 30).clear();

  graphics.fillStyle(0x8a3df0, 0.5).fillCircle(6, 6, 6);
  graphics.fillStyle(0xd9a6ff).fillCircle(6, 6, 4);
  graphics.fillStyle(0xffffff).fillCircle(6, 6, 2);
  graphics.generateTexture('arcane', 12, 12).clear();

  graphics.fillStyle(0x4d2a63).fillCircle(5, 5, 5);
  graphics.fillStyle(0xb4e35a).fillCircle(4, 4, 2).fillCircle(7, 6, 1.5);
  graphics.generateTexture('spore', 10, 10).clear();

  graphics.fillStyle(0x7a4a00).fillEllipse(5, 5, 10, 10);
  graphics.fillStyle(0xffc93a).fillEllipse(5, 5, 8, 8);
  graphics.fillStyle(0xfff0a8).fillRect(4, 3, 2, 4);
  graphics.generateTexture('coin', 10, 10).clear();

  graphics.fillStyle(0xc9761a).fillCircle(6, 6, 6);
  graphics.fillStyle(0xffd23a).fillCircle(5, 5, 4);
  graphics.fillStyle(0xfff6c0).fillRect(3, 3, 2, 2);
  graphics.generateTexture('molten-gold', 12, 12).clear();

  graphics.fillStyle(0xffffff, 0.45).fillCircle(5, 5, 5);
  graphics.fillStyle(0xffffff, 0.7).fillCircle(4, 5, 3);
  graphics.generateTexture('steam', 10, 10).clear();

  graphics.fillStyle(0x000000).fillCircle(8, 8, 8);
  graphics.generateTexture('shadow', 16, 16).clear();

  // enemy traits
  graphics.fillStyle(0x2b2f3f).fillRect(0, 0, 9, 6).fillTriangle(0, 6, 9, 6, 4.5, 11);
  graphics.fillStyle(0xd5dbe6).fillRect(1, 1, 7, 5).fillTriangle(1, 6, 8, 6, 4.5, 9.5);
  graphics.generateTexture('Armored', 9, 11).clear();

  graphics.fillStyle(0x4a3a00).fillTriangle(0, 0, 6, 4.5, 0, 9).fillTriangle(5, 0, 11, 4.5, 5, 9);
  graphics.fillStyle(0xffe14a).fillTriangle(1, 2, 4.5, 4.5, 1, 7).fillTriangle(6, 2, 9.5, 4.5, 6, 7);
  graphics.generateTexture('Swift', 11, 9).clear();

  const drawLeap = (color: number, width: number, grow: number) => {
    graphics.lineStyle(width, color).beginPath().arc(5, 8, 4, Math.PI, 0).strokePath();
    graphics.fillStyle(color).fillTriangle(6 - grow, 7 - grow, 12 + grow, 7 - grow, 9, 11 + grow);
  };
  drawLeap(0x4a2400, 4, 1);
  drawLeap(LEAP_COLOR, 2, 0);
  graphics.generateTexture('Leaping', 13, 12).clear();

  graphics.fillStyle(0x7fc8ff, 0.25).fillCircle(16, 16, 15);
  graphics.lineStyle(2, 0xc8ecff, 0.9).strokeCircle(16, 16, 14);
  graphics.generateTexture('Shielded', 32, 32).clear();

  // what sets raid leaders apart
  graphics.fillStyle(0xffd22e, 0.35).fillEllipse(18, 7, 34, 12);
  graphics.lineStyle(2, 0xffd22e, 0.95).strokeEllipse(18, 7, 34, 12);
  graphics.generateTexture('leader-ring', 36, 14).clear();

  graphics.fillStyle(0x3a2a00).fillRect(0, 1, 13, 9);
  graphics.fillStyle(0xffd22e).fillRect(1, 6, 11, 3).fillTriangle(1, 2, 1, 7, 5, 7).fillTriangle(6.5, 1, 3, 7, 10, 7).fillTriangle(12, 2, 12, 7, 8, 7);
  graphics.generateTexture('leader-crown', 13, 10).clear();

  // how many times a tower was combined, at twice the size to stay sharp on a daily map
  const starPoints = Array.from({ length: 10 }, (_, i) =>
    new Phaser.Math.Vector2(10, 10).add(new Phaser.Math.Vector2().setToPolar((i / 5 - 0.5) * Math.PI, i % 2 == 0 ? 8 : 3.6)));
  graphics.fillStyle(0xffe14a).fillPoints(starPoints, true);
  graphics.lineStyle(2, 0x5a3a00).lineJoin('bevel').strokePoints(starPoints, true);
  graphics.generateTexture('tower-star', 20, 20);
  graphics.destroy();
}

/**
 * A thin bar, to go into the container of a tower or an enemy. It is an image, because switching between images and shapes
 * is slow to draw, and there are a lot of these.
 */
export function thinBar(scene: Phaser.Scene, y: number, width: number, color: number): Phaser.GameObjects.Image {
  return scene.add.image(0, y, '__WHITE').setDisplaySize(width, 2).setTint(color);
}

type EmitterConfig = Phaser.Types.GameObjects.Particles.ParticleEmitterConfig;

const emitters = new WeakMap<Phaser.Scene, Map<string, Phaser.GameObjects.Particles.ParticleEmitter>>();

/**
 * A one-off burst of particles. Emitters are slow to create and big waves need a lot of bursts, so there is only one for
 * each kind of burst, which is identified by the key.
 */
function burst(scene: Phaser.Scene, key: string, at: Point, count: number, config: EmitterConfig) {
  const sceneEmitters = emitters.get(scene) ?? new Map<string, Phaser.GameObjects.Particles.ParticleEmitter>();
  emitters.set(scene, sceneEmitters);
  let emitter = sceneEmitters.get(key);
  if (!emitter) {
    emitter = scene.add.particles(0, 0, 'spark', { ...config, emitting: false }).setDepth(Depth.Effect);
    sceneEmitters.set(key, emitter);
  }
  emitter.emitParticleAt(at.x, at.y, count);
}

/** Where something heavy came down. */
export function landingDust(scene: Phaser.Scene, at: Point) {
  burst(scene, 'landing', at, 7, {
    speed: { min: 15, max: 50 },
    lifespan: { min: 200, max: 400 },
    scale: { start: 0.7, end: 0 },
    alpha: 0.7,
    tint: [0xffffff, 0xe0d0b0, 0xb89a70],
  });
}

const SHORTCUT_DOTS = 9;
const SHORTCUT_HEIGHT = 20;

/** A dotted arc over each shortcut, with an arrowhead where enemies land. */
export function shortcutMarks(scene: Phaser.Scene, shortcuts: Shortcut[]): Phaser.GameObjects.Graphics {
  const graphics = scene.add.graphics().setDepth(Depth.Plot).setVisible(false);
  shortcuts.forEach(({ from, to }) => {
    const arc = (t: number) => new Phaser.Math.Vector2(
      Phaser.Math.Linear(from.x, to.x, t), Phaser.Math.Linear(from.y, to.y, t) - 4 * SHORTCUT_HEIGHT * t * (1 - t));
    const [beforeEnd, end] = [arc(0.9), arc(1)];
    const angle = Phaser.Math.Angle.BetweenPoints(beforeEnd, end);
    const head = (size: number) => [0, 2.5, -2.5].map(turn =>
      end.clone().add(new Phaser.Math.Vector2().setToPolar(angle + turn, size)));
    const dots = Array.from({ length: SHORTCUT_DOTS }, (_, i) => arc(i / SHORTCUT_DOTS));
    graphics.fillStyle(0x4a2400, 0.8).fillPoints(head(10), true);
    dots.forEach(({ x, y }) => graphics.fillCircle(x, y, 3));
    graphics.fillStyle(LEAP_COLOR).fillPoints(head(7), true);
    dots.forEach(({ x, y }) => graphics.fillCircle(x, y, 2));
  });
  return graphics;
}

const lightningSparks: EmitterConfig = {
  speed: { min: 30, max: 110 },
  lifespan: 260,
  scale: { start: 0.5, end: 0 },
  tint: [0xffffff, 0x9fd8ff, 0x5aa2ff],
  blendMode: Phaser.BlendModes.ADD,
};

/** A jagged bolt running through each of the points in order. It re-forks a few times so that it crackles. */
export function lightning(scene: Phaser.Scene, points: Point[]) {
  const bolt = scene.add.graphics({ lineJoin: 'bevel' }).setDepth(Depth.Effect).setBlendMode(Phaser.BlendModes.ADD);

  const draw = () => {
    const jagged = [new Phaser.Math.Vector2(points[0].x, points[0].y)];
    for (let i = 1; i < points.length; i++) {
      jagged.push(...jaggedLine(points[i - 1], points[i]));
    }
    bolt.clear();
    bolt.lineStyle(7, 0x3a7bff, 0.3).strokePoints(jagged);
    bolt.lineStyle(3, 0x7fc4ff, 0.8).strokePoints(jagged);
    bolt.lineStyle(1, 0xffffff, 1).strokePoints(jagged);
  };

  draw();
  scene.time.addEvent({ delay: 45, repeat: 3, callback: draw });
  scene.tweens.add({ targets: bolt, alpha: 0, delay: 120, duration: 140, onComplete: () => bolt.destroy() });

  points.slice(1).forEach(point => burst(scene, 'lightning', point, 5, lightningSparks));
}

function jaggedLine(from: Point, to: Point): Phaser.Math.Vector2[] {
  const length = Phaser.Math.Distance.BetweenPoints(from, to);
  const segments = Math.max(2, Math.round(length / 9));
  const normal = { x: -(to.y - from.y) / (length || 1), y: (to.x - from.x) / (length || 1) };
  const points: Phaser.Math.Vector2[] = [];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const offset = Phaser.Math.FloatBetween(-6, 6);
    points.push(new Phaser.Math.Vector2(
      Phaser.Math.Linear(from.x, to.x, t) + normal.x * offset,
      Phaser.Math.Linear(from.y, to.y, t) + normal.y * offset,
    ));
  }
  points.push(new Phaser.Math.Vector2(to.x, to.y));
  return points;
}

export interface BlastColors {
  readonly ring: number,
  /** The edge of the ring. Pale yellow, if left out. */
  readonly edge?: number,
  readonly particles: number[],
}
export const fireColors: BlastColors = { ring: 0xffa630, particles: [0xfff0b0, 0xffa630, 0xe0482a, 0x5a4a44] };
export const sporeColors: BlastColors = { ring: 0xa8d84a, particles: [0xe6ffb0, 0xa8d84a, 0x7a4a9c] };

export const iceColors: BlastColors = { ring: 0x9fe4ff, edge: 0xe6f8ff, particles: [0xffffff, 0xbdeeff, 0x6fc1ff] };
export const goldColors: BlastColors = { ring: 0xffd23a, particles: [0xfff6c0, 0xffd23a, 0xc9761a] };

/** A blast whose ring grows to exactly the splash radius, so what you see is what gets hit. */
export function explosion(scene: Phaser.Scene, at: Point, radius: number, colors: BlastColors = fireColors) {
  const ring = scene.add.circle(at.x, at.y, radius, colors.ring, 0.45)
    .setStrokeStyle(2, colors.edge ?? 0xfff0b0)
    .setDepth(Depth.Effect)
    .setScale(0.2);
  scene.tweens.add({
    targets: ring,
    scale: 1,
    alpha: 0,
    duration: 320,
    ease: 'Cubic.easeOut',
    onComplete: () => ring.destroy(),
  });
  burst(scene, `blast-${colors.ring}-${radius}`, at, 12, {
    speed: { min: radius, max: radius * 3 },
    lifespan: { min: 200, max: 420 },
    scale: { start: 1, end: 0 },
    tint: colors.particles,
  });
}

/** Lob a shell in an arc, with a shadow on the ground to show how high it is. */
export function lobShell(scene: Phaser.Scene, texture: string, from: Point, to: Point, duration: number, onLand: () => void) {
  const peak = Math.min(90, 20 + Phaser.Math.Distance.BetweenPoints(from, to) * 0.35);
  const shadow = scene.add.ellipse(from.x, from.y, 10, 5, 0x000000, 0.35).setDepth(Depth.Projectile);
  const shell = scene.add.image(from.x, from.y, texture).setDepth(Depth.Effect);
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration,
    onUpdate: tween => {
      const t = tween.getValue() ?? 0;
      const height = Math.sin(t * Math.PI);
      shadow.setPosition(Phaser.Math.Linear(from.x, to.x, t), Phaser.Math.Linear(from.y, to.y, t));
      shell.setPosition(shadow.x, shadow.y - height * peak).setScale(0.8 + height * 0.6);
      shell.rotation = t * 8;
    },
    onComplete: () => {
      shadow.destroy();
      shell.destroy();
      onLand();
    },
  });
}

/** Glowing trail that follows a projectile and fades out once the projectile is gone. */
export function plasmaTrail(scene: Phaser.Scene, projectile: Phaser.GameObjects.Image) {
  const trail = scene.add.particles(0, 0, 'spark', {
    follow: projectile,
    frequency: 18,
    lifespan: 380,
    speed: { min: 0, max: 18 },
    scale: { start: 1.3, end: 0 },
    alpha: { start: 0.6, end: 0 },
    tint: [0x6fe3ff, 0x4f8dff, 0xb18cff],
    blendMode: Phaser.BlendModes.ADD,
  }).setDepth(Depth.Projectile);
  projectile.once(Phaser.GameObjects.Events.DESTROY, () => {
    if (trail.active) {
      trail.stopFollow().stop();
      trail.once(Phaser.GameObjects.Particles.Events.COMPLETE, () => trail.destroy());
    }
  });
}

/** A shield that has blocked its last hit. */
export function shieldBreak(scene: Phaser.Scene, at: Point) {
  burst(scene, 'shield', at, 6, {
    speed: { min: 30, max: 80 },
    lifespan: 250,
    scale: { start: 0.5, end: 0 },
    tint: 0xc8ecff,
  });
}

/** A piercing shot that is stopped by a shield. */
export function shieldBlock(scene: Phaser.Scene, at: Point) {
  burst(scene, 'shield-block', at, 4, {
    speed: { min: 40, max: 120 },
    lifespan: 200,
    scale: { start: 0.6, end: 0 },
    tint: [0xffffff, 0xffe14a, 0xa8b5b2],
  });
}

/** Sparks where a saw blade cuts into an enemy. */
export function sawSparks(scene: Phaser.Scene, at: Point) {
  burst(scene, 'saw', at, 2, {
    speed: { min: 40, max: 110 },
    lifespan: 180,
    scale: { start: 0.65, end: 0 },
    tint: [0xffffff, 0xffe14a],
  });
}

/** A slowed enemy bursting into shards of ice. */
export function shatter(scene: Phaser.Scene, at: Point, radius: number) {
  burst(scene, 'shatter', at, 8, {
    speed: { min: radius * 2, max: radius * 4 },
    lifespan: 250,
    scale: { start: 0.7, end: 0 },
    tint: [0xffffff, 0xbdeeff, 0x6fc1ff],
  });
}

/** Fire jumping from an enemy that burned to death to the ones around it. */
export function fireSpread(scene: Phaser.Scene, at: Point) {
  burst(scene, 'fire-spread', at, 8, {
    speed: { min: 60, max: 130 },
    lifespan: 300,
    scale: { start: 0.8, end: 0 },
    tint: [0xfff0b0, 0xffa630, 0xe0482a],
  });
}

/** Burning ground, which goes out after the given time. */
export function groundFire(scene: Phaser.Scene, at: Point, radius: number, duration: number) {
  const ground = scene.add.circle(at.x, at.y, radius, 0xff7a1a, 0.3).setDepth(Depth.Plot);
  const flames = [-0.45, 0.45].map(side =>
    scene.add.sprite(at.x + side * radius, at.y, 'fire').setScale(1.5).setDepth(Depth.Plot).play('fireAnim'));
  scene.tweens.add({
    targets: [ground, ...flames],
    alpha: 0,
    delay: duration * 0.7,
    duration: duration * 0.3,
    onComplete: () => [ground, ...flames].forEach(object => object.destroy()),
  });
}

/** The player's spell: an arcane blast with lightning striking down all over it. */
export function spellBlast(scene: Phaser.Scene, at: Point, radius: number) {
  const ring = scene.add.circle(at.x, at.y, radius, 0xa050ff, 0.5).setStrokeStyle(4, 0xf0d8ff).setDepth(Depth.Effect).setScale(0.1);
  scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 550, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  burst(scene, 'spell', at, 40, {
    speed: { min: 40, max: 260 },
    lifespan: { min: 300, max: 700 },
    scale: { start: 1.2, end: 0 },
    tint: [0xffffff, 0xd9a6ff, 0x8a3df0],
    blendMode: Phaser.BlendModes.ADD,
  });
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2 + Math.random();
    const target = { x: at.x + Math.cos(angle) * radius * 0.6, y: at.y + Math.sin(angle) * radius * 0.6 };
    lightning(scene, [{ x: target.x, y: target.y - 160 }, target]);
  }
  scene.cameras.main.shake(200, 0.006);
}

/** Clouds over the whole map, for as long as a storm lasts. */
export function darkenSky(scene: Phaser.Scene, duration: number) {
  const { width, height } = scene.physics.world.bounds;
  const sky = scene.add.rectangle(0, 0, width, height, 0x0a1230).setOrigin(0).setDepth(Depth.Projectile).setAlpha(0);
  scene.tweens.add({ targets: sky, alpha: 0.5, duration: 120, hold: duration, yoyo: true, onComplete: () => sky.destroy() });
  scene.cameras.main.shake(duration, 0.004);
}

/** Lightning that comes straight down on each of the points. */
export function skyLightning(scene: Phaser.Scene, points: Point[]) {
  // all of it in one object, because there can be an enemy on every one of a lot of points
  const bolts = scene.add.graphics({ lineJoin: 'bevel' }).setDepth(Depth.Effect).setBlendMode(Phaser.BlendModes.ADD);
  points.forEach(point => {
    const from = new Phaser.Math.Vector2(point.x + Phaser.Math.Between(-25, 25), point.y - 150);
    const jagged = [from, ...jaggedLine(from, point)];
    bolts.lineStyle(7, 0x3a7bff, 0.3).strokePoints(jagged);
    bolts.lineStyle(3, 0x7fc4ff, 0.8).strokePoints(jagged);
    bolts.lineStyle(1, 0xffffff, 1).strokePoints(jagged);
    burst(scene, 'lightning', point, 4, lightningSparks);
  });
  scene.tweens.add({ targets: bolts, alpha: 0, delay: 90, duration: 200, onComplete: () => bolts.destroy() });
}

/** A stream of fire from a dragon to its target. */
export function dragonBreath(scene: Phaser.Scene, from: Point, to: Point, radius: number) {
  const steps = 5;
  for (let i = 1; i <= steps; i++) {
    const at = { x: Phaser.Math.Linear(from.x, to.x, i / steps), y: Phaser.Math.Linear(from.y, to.y, i / steps) };
    burst(scene, `breath-${i}`, at, 1 + i, {
      speed: { min: 5, max: radius * 2.5 * i / steps },
      lifespan: { min: 200, max: 420 },
      scale: { start: 0.5 + 0.8 * i / steps, end: 0 },
      tint: [0xfff0b0, 0xffa630, 0xe0482a],
    });
  }
}

/** Leaves flying off a treant. */
export function leafBurst(scene: Phaser.Scene, at: Point) {
  burst(scene, 'leaves', at, 6, {
    speed: { min: 30, max: 90 },
    lifespan: 350,
    scale: { start: 0.7, end: 0 },
    tint: [0xa8ca58, 0x468232, 0xd0da91],
  });
}

/** The ray that turns an enemy into gold. */
export function goldenRay(scene: Phaser.Scene, from: Point, to: Point) {
  const ray = scene.add.graphics().setDepth(Depth.Effect);
  ray.lineStyle(9, 0xffa630, 0.5).lineBetween(from.x, from.y, to.x, to.y);
  ray.lineStyle(4, 0xffd23a, 0.8).lineBetween(from.x, from.y, to.x, to.y);
  ray.lineStyle(1.5, 0xffffff, 1).lineBetween(from.x, from.y, to.x, to.y);
  scene.tweens.add({ targets: ray, alpha: 0, delay: 120, duration: 260, onComplete: () => ray.destroy() });
}

/** Light that washes over the whole map. */
export function surgeWave(scene: Phaser.Scene, at: Point) {
  const { width, height } = scene.physics.world.bounds;
  const ring = scene.add.circle(at.x, at.y, Math.max(width, height), 0xffe9a0, 0.3).setStrokeStyle(8, 0xfff6c0).setDepth(Depth.Effect).setScale(0.02);
  scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 900, ease: 'Sine.easeOut', onComplete: () => ring.destroy() });
}

/** A legendary tower being built: a pillar of light, and a wave that rolls away from it. */
export function legendaryArrival(scene: Phaser.Scene, at: Point) {
  const pillar = scene.add.rectangle(at.x, at.y + 8, 22, at.y + 40, 0xffa552, 0.8).setOrigin(0.5, 1).setDepth(Depth.Effect).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: pillar, scaleX: 0, alpha: 0, duration: 700, ease: 'Cubic.easeIn', onComplete: () => pillar.destroy() });
  const ring = scene.add.circle(at.x, at.y, 110, 0xffa552, 0.35).setStrokeStyle(4, 0xffe9c0).setDepth(Depth.Effect).setScale(0.1);
  scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 700, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  burst(scene, 'legendary', at, 30, {
    speed: { min: 40, max: 200 },
    lifespan: { min: 300, max: 800 },
    scale: { start: 1, end: 0 },
    tint: [0xffffff, 0xffe9a0, 0xffa552],
  });
  scene.cameras.main.shake(220, 0.006);
}

/** An icy ring that spreads over everything a boss is about to freeze. */
export function frostPulse(scene: Phaser.Scene, at: Point, radius: number) {
  const ring = scene.add.circle(at.x, at.y, radius, 0x9fe4ff, 0.35)
    .setStrokeStyle(3, 0xe6f8ff)
    .setDepth(Depth.Effect)
    .setScale(0.1);
  scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 600, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
}

/** A boss going down in a big blast. */
export function bossDeath(scene: Phaser.Scene, at: Point) {
  explosion(scene, at, 70);
  burst(scene, 'boss-death', at, 40, {
    speed: { min: 40, max: 260 },
    lifespan: { min: 400, max: 1000 },
    scale: { start: 1.4, end: 0 },
    tint: [0xffe14a, 0xfff6c0, 0xffa630],
  });
  scene.cameras.main.shake(300, 0.008);
}

/** A golden sparkle and a floating label over a tower that gained a level. */
export function levelUp(scene: Phaser.Scene, at: Point) {
  goldenSparkle(scene, at, 'Level up!');
}

function goldenSparkle(scene: Phaser.Scene, at: Point, text: string) {
  burst(scene, 'level-up', at, 10, {
    speed: { min: 20, max: 70 },
    lifespan: 450,
    scale: { start: 0.6, end: 0 },
    tint: [0xffe14a, 0xfff6c0],
  });
  const label = scene.add.text(at.x, at.y - 12, text, {
    fontFamily: 'sans-serif',
    fontSize: '10px',
    fontStyle: 'bold',
    color: '#ffe14a',
    stroke: '#3a2a00',
    strokeThickness: 3,
    resolution: 2,
  }).setOrigin(0.5).setDepth(Depth.Effect);
  scene.tweens.add({ targets: label, y: at.y - 28, alpha: 0, delay: 200, duration: 700, onComplete: () => label.destroy() });
}

/** Something flies from a tower that was just played to one that gets stronger from it. */
export function gift(scene: Phaser.Scene, from: Point, to: Point, text: string) {
  const orb = scene.add.circle(from.x, from.y, 4, 0xfff0a0).setStrokeStyle(2, 0xffb52e).setDepth(Depth.Effect);
  scene.tweens.add({
    targets: orb,
    x: to.x,
    y: to.y,
    duration: 350,
    ease: 'Sine.easeIn',
    onComplete: () => {
      orb.destroy();
      goldenSparkle(scene, to, text);
      const ring = scene.add.circle(to.x, to.y, 16, 0xffd84a, 0.4).setStrokeStyle(2, 0xfff0a0).setDepth(Depth.Effect).setScale(0.3);
      scene.tweens.add({ targets: ring, scale: 1.4, alpha: 0, duration: 500, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    },
  });
}

/** A coin that pops up where an enemy was, and fades. */
export function coinPop(scene: Phaser.Scene, at: Point) {
  const coin = scene.add.image(at.x, at.y, 'coin').setDepth(Depth.Effect);
  scene.tweens.add({ targets: coin, y: at.y - 22, alpha: 0, duration: 650, ease: 'Cubic.easeOut', onComplete: () => coin.destroy() });
}

/** A ring around a boss that is helping the enemies near it. */
export function rallyPulse(scene: Phaser.Scene, at: Point, radius: number, color: number) {
  const ring = scene.add.circle(at.x, at.y, radius, color, 0.25).setStrokeStyle(2, color).setDepth(Depth.Effect).setScale(0.1);
  scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 600, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
}

/** Gold coins flying out of a tower that was just sold. */
export function soldBurst(scene: Phaser.Scene, at: Point) {
  burst(scene, 'sold', at, 12, {
    speed: { min: 40, max: 100 },
    lifespan: 400,
    scale: { start: 0.8, end: 0.2 },
    tint: [0xf1f199, 0xc9c946],
  });
}

/** A tower leaving the map to be combined with its copies on the bench. */
export function flyToBench(scene: Phaser.Scene, tower: Phaser.GameObjects.Components.Transform, texture: string, frame?: number) {
  const sprite = scene.add.sprite(tower.x, tower.y, texture, frame).setDepth(Depth.Overlay);
  scene.tweens.add({
    targets: sprite,
    x: scene.cameras.main.worldView.centerX,
    y: scene.cameras.main.worldView.bottom + 20,
    scale: 2,
    duration: 450,
    ease: 'Cubic.easeIn',
    onComplete: () => sprite.destroy(),
  });
}
