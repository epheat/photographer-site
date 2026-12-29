import Phaser from "phaser";
import { addModel, Model } from "./Model";
import type { Obstacles } from "./landscape";
import { mix } from "./random";
import type { Visitor } from "./Subject";
import { CAVE, creeks, groundHeight, Point, waterLevel } from "./terrain";
import { ATLAS } from "./textures";
import { Build, Quadruped } from "./Quadruped";

const BLACK_BEAR: Build = { name: "Black bear", height: 1.05, color: 0x4b3628, belly: 0xa9865e, tail: 0x4b3628, bear: true, walk: 1.25, run: 7.5, stride: 1.5 };
const BED = { x: CAVE.x, z: CAVE.z - 1.6 };
const MOUTH = { x: CAVE.x, z: CAVE.z + 6.5 };

/** Where the water is shallow enough to stand in, on the east bank of the creek, and which way the water is from there. */
function fishingSpot(z: number): Point & { heading: number } {
  const middle = creeks.lower.reduce((best, point) => Math.abs(point.z - z) < Math.abs(best.z - z) ? point : best);
  let x = middle.x;
  while (waterLevel(x, middle.z) - groundHeight(x, middle.z) > 0.3) {
    x += 0.1;
  }
  return { x, z: middle.z, heading: Math.PI / 2 };
}

type Plan = { until: number, x: number, z: number } & ({ does: "sleep" } | { does: "wander", radius: number } | { does: "fish", heading: number });
const PLANS: Plan[] = [
  { until: 7.3, does: "sleep", ...BED },
  { until: 9.6, does: "wander", x: 3, z: -30, radius: 9 },
  { until: 12.6, does: "fish", ...fishingSpot(-27) },
  { until: 15.2, does: "wander", x: -14, z: -18, radius: 9 },
  { until: 18.4, does: "fish", ...fishingSpot(-13) },
  { until: 20.4, does: "wander", x: -6, z: -36, radius: 7 },
  { until: 99, does: "sleep", ...BED },
];
/** He tries to catch a fish every few seconds, and gets one every third time. */
const TRY = 9;

/** Sleeps in the cave, and spends the day in the forest, and fishing in the creek. */
export class Bear extends Quadruped {
  private detour = 0;
  private asleep = 1;
  private rearing = 0;
  private fishing = false;
  private retreat = 0;
  private readonly fish: Phaser.GameObjects.Mesh3D;
  private readonly splash: Phaser.GameObjects.Billboard3D[];

  constructor(world: Phaser.GameObjects.World3D, obstacles: Obstacles) {
    super(world, obstacles, BLACK_BEAR, { ...BED, radius: 5 }, 23, BED.x, BED.z);
    this.wades = 0.8;
    this.heading = this.wanted = 2.5;
    if (!(world as unknown as { geometries: Record<string, unknown> }).geometries.fish) {
      new Model().tube([-0.2, 0, 0], [0, 0, 0], 0.03, 0.065, 0xc9705a, "plain", 6).tube([0, 0, 0], [0.22, 0, 0], 0.065, 0.02, 0xb9c0c4, "plain", 6).box([0.27, 0, 0], [0.09, 0.14, 0.02], 0xb9c0c4).create(world, "fish");
    }
    this.fish = addModel(world, "fish", 0, -0.12, -0.72).setVisible(false);
    this.neck.add(this.fish);
    this.splash = Array.from({ length: 9 }, () => world.addBillboard(0, 0, 0, ATLAS, "foam").setUpright(false).setOrigin(0.5, 0.5).setCastShadow(false).setVisible(false));
  }

  protected turnAway() {
    super.turnAway();
    this.detour = 0.9;
  }

  protected think(dt: number, visitor: Visitor) {
    const plan = PLANS.find(({ until }) => this.hour < until)!;
    const to = (place: Point) => Math.hypot(place.x - this.x, place.z - this.z);
    const facing = (place: Point) => Math.atan2(this.x - place.x, this.z - place.z);
    const inCave = this.z < CAVE.z + 4.5 && Math.abs(this.x - CAVE.x) < 5;
    const goesIn = plan.z < CAVE.z + 4.5;
    this.detour -= dt;
    this.retreat -= dt;
    this.fishing = false;

    // he isn't afraid, but he does want to know who is there
    if (this.asleep < 0.5) {
      if (to(visitor) < 4.5 && this.retreat < 0 && !inCave) {
        this.retreat = 3.5;
        this.wanted = facing(visitor) + Math.PI;
      }
      if (this.retreat > 0) {
        this.activity = "run";
        this.rearing = mix(this.rearing, 0, Math.min(1, dt * 6));
        return;
      }
    }
    const curious = to(visitor) < 6 + visitor.disturbance * 0.35 && this.asleep < 0.5 && !inCave;
    this.rearing = mix(this.rearing, curious ? 1 : 0, Math.min(1, dt * 2.5));
    if (curious) {
      this.activity = "stay";
      this.turnTo(facing(visitor), dt);
      return;
    }

    let goal: Point = plan;
    // in and out through the middle of the opening
    const atMouth = Math.abs(this.x - CAVE.x) < 1.6 && this.z < MOUTH.z + 1.2;
    if (goesIn ? !inCave && !atMouth : inCave) {
      goal = MOUTH;
    }
    const arrived = goal == plan && to(plan) < (plan.does == "wander" ? plan.radius : plan.does == "fish" ? 1.1 : 0.5);
    if (!arrived || this.rearing > 0.3) {
      this.activity = this.rearing > 0.3 ? "stay" : "walk";
      this.left = 0;
      if (this.detour < 0) {
        this.wanted = facing(goal);
      }
    } else if (plan.does == "wander") {
      this.left -= dt;
      if (this.left < 0) {
        const choice = this.random();
        this.activity = choice < 0.4 ? "graze" : choice < 0.5 ? "look" : "walk";
        this.left = 3 + this.random() * 5;
        this.wanted = this.heading + (this.random() - 0.5) * 2.5;
      }
    } else {
      this.activity = "stay";
      this.fishing = plan.does == "fish";
      this.turnTo(plan.does == "fish" ? plan.heading : 2.5, dt);
    }
    const sleeps = plan.does == "sleep" && arrived;
    // someone who runs around in his cave wakes him up a little
    this.asleep = mix(this.asleep, sleeps ? (to(visitor) < visitor.disturbance * 0.5 ? 0.75 : 1) : 0, Math.min(1, dt * 1.2));
  }

  private turnTo(heading: number, dt: number) {
    const turn = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading));
    this.heading = this.wanted = this.heading + turn * Math.min(1, dt * 2.5);
  }

  update(dt: number, time: number, visitor: Visitor, hour: number) {
    super.update(dt, time, visitor, hour);
    const { asleep, rearing, build: { height: h } } = this;
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    const ground = groundHeight(this.x, this.z);

    if (asleep > 0.01) {
      // lies on his belly, breathing, with his legs next to him
      this.root.setPosition(this.x, ground - h * 0.42 * asleep + Math.sin(time * 1.3) * 0.018 * asleep, this.z);
      this.legs.forEach((leg, i) => leg.setRotation(asleep * (i < 2 ? 1.35 : 1.5) + leg.rotationX * (1 - asleep), 0, asleep * (i % 2 ? 0.35 : -0.35)));
      this.neck.rotationX = mix(this.neck.rotationX, asleep > 0.85 ? -0.62 : -0.1, asleep);
      this.neck.rotationY = 0.5 * asleep;
    } else {
      this.legs.forEach(leg => leg.rotationZ = 0);
    }

    if (rearing > 0.01) {
      // up on his hind legs, which stay where they are
      const angle = rearing * 1.22;
      const back = h * 0.4 - (h * 0.7 * Math.sin(angle) + h * 0.4 * Math.cos(angle));
      const up = h * 0.7 - (h * 0.7 * Math.cos(angle) - h * 0.4 * Math.sin(angle));
      this.root.setPosition(this.x + sin * back, ground + up, this.z + cos * back).setRotation(angle, this.heading, 0);
      this.legs.forEach((leg, i) => leg.rotationX = i < 2 ? rearing * (-0.75 + Math.sin(time * 1.4 + i) * 0.08) : -angle);
      this.neck.rotationX = -rearing * 1.05;
      this.neck.rotationY = 0;
    }

    const attempt = Math.floor(time / TRY), phase = time - attempt * TRY;
    const dip = this.fishing ? Math.max(0, 1 - Math.abs(phase - 6) / 0.45) : 0;
    if (this.fishing) {
      this.neck.rotationX = -0.75 - dip * 0.75;
      this.neck.rotationY = Math.sin(time * 0.9) * 0.3 * (1 - dip);
    }
    this.fish.setVisible(this.fishing && attempt % 3 == 0 && phase > 6);
    this.fish.setRotation(0, 0, Math.sin(time * 21) * 0.3 * Math.max(0, 1 - (phase - 6) / 2.5));
    const since = phase - 5.9;
    this.splash.forEach((drop, i) => {
      const angle = i * 2.4, up = 1.6 + (i % 4) * 0.5, height = up * since - 4.9 * since * since;
      drop.setVisible(this.fishing && since > 0 && height > -0.1);
      drop.setPosition(this.x - sin * 1.2 + Math.cos(angle) * since * 1.1, ground + 0.35 + height, this.z - cos * 1.2 + Math.sin(angle) * since * 1.1).setSize(0.12, 0.12);
    });
    this.y = ground + mix(mix(h * 0.8, h * 1.25, rearing), h * 0.45, asleep);
  }

  remove() {
    super.remove();
    this.fish.destroy();
    this.splash.forEach(drop => drop.destroy());
  }
}
