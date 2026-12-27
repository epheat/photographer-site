import Phaser from "phaser";

type Point = { x: number, y: number };

/** Draw order for everything that sits on top of the map. */
export enum Depth {
  Plot = 1,
  Tower,
  Monster,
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
  graphics.generateTexture('spark', 8, 8);
  graphics.destroy();
}

/** A one-off burst of particles that cleans up after itself. */
function burst(scene: Phaser.Scene, at: Point, count: number, config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig) {
  const emitter = scene.add.particles(at.x, at.y, 'spark', { ...config, emitting: false }).setDepth(Depth.Effect);
  emitter.once(Phaser.GameObjects.Particles.Events.COMPLETE, () => emitter.destroy());
  emitter.explode(count);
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

  points.slice(1).forEach(point => burst(scene, point, 7, {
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

/** A blast whose ring grows to exactly the splash radius, so what you see is what gets hit. */
export function explosion(scene: Phaser.Scene, at: Point, radius: number) {
  const ring = scene.add.circle(at.x, at.y, radius, 0xffa630, 0.45)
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
  burst(scene, at, 16, {
    speed: { min: radius, max: radius * 3 },
    lifespan: { min: 200, max: 420 },
    scale: { start: 1, end: 0 },
    tint: [0xfff0b0, 0xffa630, 0xe0482a, 0x5a4a44],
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

/** A golden sparkle and a floating label over a tower that gained a level. */
export function levelUp(scene: Phaser.Scene, at: Point) {
  burst(scene, at, 10, {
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

/** A tower being pulled off the map, down towards the bench. */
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
