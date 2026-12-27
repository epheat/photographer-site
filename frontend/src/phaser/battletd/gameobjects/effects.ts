import Phaser from "phaser";

type Point = { x: number, y: number };

/** Draw order for everything that sits on top of the map. */
export enum Depth {
  Plot = 1,
  Tower,
  Monster,
  Boss,
  Projectile,
  Effect,
  Overlay,
}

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
  graphics.generateTexture('spore', 10, 10);
  graphics.destroy();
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

/** A jagged bolt running through each of the points in order. It re-forks a few times so that it crackles. */
export function lightning(scene: Phaser.Scene, points: Point[]) {
  const bolt = scene.add.graphics().setDepth(Depth.Effect).setBlendMode(Phaser.BlendModes.ADD);

  const draw = () => {
    const jagged: Point[] = [points[0]];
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

  points.slice(1).forEach(point => burst(scene, 'lightning', point, 5, {
    speed: { min: 30, max: 110 },
    lifespan: 260,
    scale: { start: 0.5, end: 0 },
    tint: [0xffffff, 0x9fd8ff, 0x5aa2ff],
    blendMode: Phaser.BlendModes.ADD,
  }));
}

function jaggedLine(from: Point, to: Point): Point[] {
  const length = Phaser.Math.Distance.BetweenPoints(from, to);
  const segments = Math.max(2, Math.round(length / 9));
  const normal = { x: -(to.y - from.y) / (length || 1), y: (to.x - from.x) / (length || 1) };
  const points: Point[] = [];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const offset = Phaser.Math.FloatBetween(-6, 6);
    points.push({
      x: Phaser.Math.Linear(from.x, to.x, t) + normal.x * offset,
      y: Phaser.Math.Linear(from.y, to.y, t) + normal.y * offset,
    });
  }
  points.push({ x: to.x, y: to.y });
  return points;
}

export interface BlastColors {
  readonly ring: number,
  readonly particles: number[],
}
export const fireColors: BlastColors = { ring: 0xffa630, particles: [0xfff0b0, 0xffa630, 0xe0482a, 0x5a4a44] };
export const sporeColors: BlastColors = { ring: 0xa8d84a, particles: [0xe6ffb0, 0xa8d84a, 0x7a4a9c] };

/** A blast whose ring grows to exactly the splash radius, so what you see is what gets hit. */
export function explosion(scene: Phaser.Scene, at: Point, radius: number, colors: BlastColors = fireColors) {
  const ring = scene.add.circle(at.x, at.y, radius, colors.ring, 0.45)
    .setStrokeStyle(2, 0xfff0b0)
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
  burst(scene, 'level-up', at, 10, {
    speed: { min: 20, max: 70 },
    lifespan: 450,
    scale: { start: 0.6, end: 0 },
    tint: [0xffe14a, 0xfff6c0],
  });
  const label = scene.add.text(at.x, at.y - 12, 'Level up!', {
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
    x: scene.scale.width / 2,
    y: scene.scale.height + 20,
    scale: 2,
    duration: 450,
    ease: 'Cubic.easeIn',
    onComplete: () => sprite.destroy(),
  });
}
