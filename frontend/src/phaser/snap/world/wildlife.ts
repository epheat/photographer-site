import Phaser from "phaser";
import { addModel, Model } from "./Model";
import { mix, random, smoothstep } from "./random";
import { Subject, Visitor } from "./Subject";
import { BOUNDS, groundHeight, LAKE, Point, slopeAt, waterLevel } from "./terrain";
import { ATLAS } from "./textures";

type World3D = Phaser.GameObjects.World3D;
type Mesh3D = Phaser.GameObjects.Mesh3D;

export interface Animal extends Subject {
  update(dt: number, time: number, visitor: Visitor): void,
  /** Whether it's drawn. What can't be seen with the naked eye is only drawn through the camera. */
  setSeen(throughCamera: boolean): void,
}

interface Build {
  name: string,
  /** The height of its back, in metres. Everything else is in proportion to it. */
  height: number,
  color: number,
  belly: number,
  tail: number,
  antlers?: boolean,
  longEars?: boolean,
  bushyTail?: boolean,
  walk: number,
  run: number,
  /** How far its feet go in one stride. */
  stride: number,
  hops?: boolean,
}

const DEER: Build = { name: "Black-tailed deer", height: 1, color: 0xa07a55, belly: 0xc7ab8a, tail: 0x3a2f28, walk: 0.9, run: 8.5, stride: 1.1 };
const BUCK: Build = { ...DEER, height: 1.15, antlers: true };
const HARE: Build = { name: "Snowshoe hare", height: 0.24, color: 0x9a8468, belly: 0xd9cdbb, tail: 0xe8e0d4, longEars: true, walk: 0.7, run: 7, stride: 0.7, hops: true };
const FOX: Build = { name: "Cascade red fox", height: 0.4, color: 0xa85a30, belly: 0xd9cdbd, tail: 0xf0e8dc, bushyTail: true, walk: 1.1, run: 9, stride: 0.6 };
const PALE_ELK: Build = { name: "Pale elk", height: 1.7, color: 0xdcecff, belly: 0xf4faff, tail: 0xffffff, antlers: true, walk: 0.8, run: 0.8, stride: 1.8 };

/** An animal on four legs, which grazes, wanders around its home, and runs from the player. Its front is towards negative z. */
class Quadruped implements Animal {
  readonly name: string;
  readonly radius: number;
  present = true;
  y = 0;
  private readonly root: Mesh3D;
  private readonly neck: Mesh3D;
  private readonly legs: Mesh3D[];
  private readonly random: () => number;
  private heading: number;
  private wanted: number;
  private activity: "graze" | "look" | "walk" | "run" = "graze";
  private left = 0;
  private stride = 0;
  private bow = 0;

  constructor(world: World3D, private build: Build, private home: Point & { radius: number }, seed: number, public x = home.x, public z = home.z, private unseen = false) {
    this.name = build.name;
    this.radius = build.height * 0.85;
    this.random = random(seed);
    this.heading = this.wanted = this.random() * 6.28;
    this.left = this.random() * 6;

    const { height: h, color, belly, tail } = build;
    const region = unseen ? "plain" : "fur";
    const key = `${build.name}${build.height}`;
    if (!(world as unknown as { geometries: Record<string, unknown> }).geometries[`${key}-body`]) {
      const body = new Model().box([0, 0, 0], [h * 0.36, h * 0.4, h * 1.05], color, region, 0.85).box([0, -h * 0.17, 0], [h * 0.28, h * 0.1, h * 0.85], belly, region);
      if (build.bushyTail) {
        body.tube([0, 0, h * 0.5], [0, -h * 0.2, h * 1.2], h * 0.09, h * 0.16, color, region, 5).tube([0, -h * 0.2, h * 1.2], [0, -h * 0.24, h * 1.42], h * 0.15, 0.01, tail, region, 5);
      } else {
        body.box([0, h * 0.06, h * 0.55], [h * 0.1, h * 0.22, h * 0.07], tail, region);
      }
      body.create(world, `${key}-body`);
      const neck = new Model().tube([0, 0, 0], [0, h * 0.5, -h * 0.26], h * 0.13, h * 0.09, color, region, 6)
        .box([0, h * 0.56, -h * 0.36], [h * 0.18, h * 0.19, h * 0.26], color, region).box([0, h * 0.52, -h * 0.55], [h * 0.11, h * 0.11, h * 0.2], belly, region)
        .box([0, h * 0.54, -h * 0.655], [h * 0.07, h * 0.06, h * 0.03], 0x1d1a18);
      const ear = build.longEars ? 0.45 : 0.17;
      for (const side of [-1, 1]) {
        neck.box([side * h * 0.1, h * (0.64 + ear / 2), -h * 0.28], [h * 0.09, h * ear, h * 0.05], color, region, 0.3, [side * h * 0.07, 0])
          .box([side * h * 0.092, h * 0.59, -h * 0.42], [h * 0.02, h * 0.045, h * 0.045], 0x14110f);
        if (build.antlers) {
          neck.tube([side * h * 0.05, h * 0.64, -h * 0.3], [side * h * 0.3, h * 0.95, -h * 0.2], h * 0.022, h * 0.016, 0xd8c6a4, "plain", 4)
            .tube([side * h * 0.3, h * 0.95, -h * 0.2], [side * h * 0.24, h * 1.2, -h * 0.36], h * 0.016, h * 0.008, 0xd8c6a4, "plain", 4)
            .tube([side * h * 0.2, h * 0.82, -h * 0.24], [side * h * 0.18, h * 1.02, -h * 0.42], h * 0.014, h * 0.008, 0xd8c6a4, "plain", 4)
            .tube([side * h * 0.29, h * 0.94, -h * 0.2], [side * h * 0.42, h * 1.14, -h * 0.1], h * 0.014, h * 0.008, 0xd8c6a4, "plain", 4);
        }
      }
      neck.create(world, `${key}-neck`);
      new Model().tube([0, 0, 0], [0, -h * 0.68, 0], h * 0.07, h * 0.035, mixDown(color), region, 5).create(world, `${key}-leg`);
    }

    this.root = world.addContainer();
    const body = addModel(world, `${key}-body`, 0, h * 0.85, 0);
    this.neck = addModel(world, `${key}-neck`, 0, h * 0.95, -h * 0.45);
    this.legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([side, end]) => addModel(world, `${key}-leg`, side * h * 0.12, h * 0.7, end * h * 0.4));
    this.root.add([body, this.neck, ...this.legs]);
    if (unseen) {
      [body, this.neck, ...this.legs].forEach(part => part.setLighting(false).setCastShadow(false));
    }
    this.setSeen(false);
  }

  setSeen(throughCamera: boolean) {
    this.root.setVisible(this.present && (!this.unseen || throughCamera));
  }

  update(dt: number, time: number, visitor: Visitor) {
    const { build, home } = this;
    const toVisitor = Math.hypot(visitor.x - this.x, visitor.z - this.z);
    if (!this.unseen && toVisitor < visitor.disturbance && this.activity != "run") {
      this.activity = "run";
      this.left = 2.5 + this.random() * 2;
      this.wanted = Math.atan2(visitor.x - this.x, visitor.z - this.z) + (this.random() - 0.5);
    }
    this.left -= dt;
    if (this.left < 0) {
      const curious = toVisitor < visitor.disturbance * 2.2;
      const choice = this.random();
      this.activity = curious && choice < 0.6 ? "look" : choice < 0.45 ? "graze" : choice < 0.6 ? "look" : "walk";
      this.left = 2.5 + this.random() * 6;
      const away = Math.hypot(home.x - this.x, home.z - this.z) / home.radius;
      this.wanted = away > 1 ? Math.atan2(this.x - home.x, this.z - home.z) + (this.random() - 0.5) : this.heading + (this.random() - 0.5) * 3;
    }

    const speed = this.activity == "run" ? build.run : this.activity == "walk" ? build.walk : 0;
    const turn = Math.atan2(Math.sin(this.wanted - this.heading), Math.cos(this.wanted - this.heading));
    this.heading += turn * Math.min(1, dt * (this.activity == "run" ? 5 : 1.6)) * (speed ? 1 : 0);
    if (speed) {
      const x = this.x - Math.sin(this.heading) * speed * dt, z = this.z - Math.cos(this.heading) * speed * dt;
      const ahead = [this.x - Math.sin(this.heading) * 1.6, this.z - Math.cos(this.heading) * 1.6] as const;
      if (waterLevel(...ahead) > -Infinity || slopeAt(...ahead) > 0.95 || Math.max(Math.abs(x), Math.abs(z)) > BOUNDS) {
        this.wanted = this.heading + (this.random() < 0.5 ? -1 : 1) * 1.7;
        this.heading += Math.sign(turn || 1) * dt * 4;
      } else {
        this.x = x;
        this.z = z;
      }
      this.stride += speed * dt / (build.stride * (this.activity == "run" ? 2.1 : 1)) * Math.PI * 2;
    }

    const running = this.activity == "run";
    const swing = speed ? (running ? 0.85 : 0.42) : 0;
    const bounce = speed && (running || build.hops) ? Math.abs(Math.sin(this.stride / 2)) * build.height * (build.hops ? 0.9 : 0.22) : 0;
    const ground = groundHeight(this.x, this.z);
    this.root.setPosition(this.x, ground + bounce, this.z).setRotation(running ? Math.sin(this.stride) * 0.1 : 0, this.heading, 0);
    this.legs.forEach((leg, i) => {
      // at a run, the front and the back legs move in pairs
      const phase = running || build.hops ? (i < 2 ? 0 : 2.6) : [0, Math.PI, Math.PI * 1.5, Math.PI / 2][i];
      leg.rotationX = Math.sin(this.stride + phase) * swing;
    });
    const down = this.activity == "graze" && !this.unseen ? 1 : 0;
    this.bow = mix(this.bow, down, Math.min(1, dt * 3));
    this.neck.rotationX = -this.bow * 1.9 + (down ? Math.sin(time * 5) * 0.04 : 0);
    this.neck.rotationY = this.activity == "look" ? Math.sin(time * 0.8) * 0.5 : 0;
    this.y = ground + bounce + build.height;
  }

  remove() {
    this.root.destroy();
  }
}

const mixDown = (color: number) => ((color >> 16) * 0.8 << 16) | (((color >> 8) & 255) * 0.8 << 8) | ((color & 255) * 0.8);

/** Pops up between the rocks above the cliff, and hides when someone comes too close. */
class Marmot implements Animal {
  readonly name = "Hoary marmot";
  readonly radius = 0.35;
  present = true;
  y = 0;
  private readonly mesh: Mesh3D;
  private up = 0;

  constructor(world: World3D, readonly x: number, readonly z: number, private offset: number) {
    if (!(world as unknown as { geometries: Record<string, unknown> }).geometries.marmot) {
      new Model().box([0, 0.24, 0], [0.26, 0.5, 0.24], 0x9c8f80, "fur", 0.75).box([0, 0.55, -0.04], [0.19, 0.17, 0.22], 0x6b5c4e, "fur", 0.8)
        .box([0, 0.52, -0.17], [0.11, 0.08, 0.06], 0xd9cfc2, "fur").box([-0.07, 0.3, -0.14], [0.06, 0.16, 0.06], 0x4a3e35, "fur").box([0.07, 0.3, -0.14], [0.06, 0.16, 0.06], 0x4a3e35, "fur")
        .box([-0.07, 0.58, -0.13], [0.03, 0.03, 0.03], 0x14110f).box([0.07, 0.58, -0.13], [0.03, 0.03, 0.03], 0x14110f).create(world, "marmot");
    }
    this.mesh = addModel(world, "marmot");
    const rock = groundHeight(x, z);
    world.addMesh(x + 0.5, rock, z + 0.5, "sphere6flat", ATLAS, "rock").setSize(1.5, 1, 1.3).setRotation(0.3, offset, 0).setTint(0x9b9a92);
  }

  setSeen() {}

  update(dt: number, time: number, visitor: Visitor) {
    const safe = Math.hypot(visitor.x - this.x, visitor.z - this.z) > visitor.disturbance * 0.8;
    const out = safe && (time + this.offset * 11) % 23 < 15;
    this.up = Math.max(0, Math.min(1, this.up + (out ? dt * 2 : -dt * 7)));
    const ground = groundHeight(this.x, this.z);
    this.mesh.setPosition(this.x, ground - 0.7 * (1 - this.up), this.z).setRotation(0, Math.sin(Math.floor(time * 0.4 + this.offset) * 12.9) * 3, 0);
    this.present = this.up > 0.6;
    this.y = ground + 0.35;
  }
}

/** Circles over the lake, and sometimes dives for a fish. */
class Eagle implements Animal {
  readonly name = "Bald eagle";
  readonly radius = 1;
  present = true;
  x = 0;
  y = 0;
  z = 0;
  private readonly root: Mesh3D;
  private readonly wings: Mesh3D[];

  constructor(world: World3D) {
    const BROWN = 0x4a382b;
    new Model().tube([0, 0, 0.4], [0, 0.02, -0.32], 0.09, 0.13, BROWN, "fur", 6).box([0, 0.05, -0.42], [0.14, 0.14, 0.2], 0xf4f1ea, "fur", 0.8)
      .box([0, 0.02, -0.55], [0.05, 0.06, 0.1], 0xe8b13a).box([0, 0.01, 0.56], [0.3, 0.03, 0.34], 0xf4f1ea, "fur").create(world, "eagle");
    new Model().box([0.42, 0, 0], [0.86, 0.04, 0.42], BROWN, "fur").box([1.0, 0, 0.02], [0.4, 0.03, 0.3], 0x35281f, "fur").create(world, "wing");
    this.wings = [addModel(world, "wing"), addModel(world, "wing").setRotation(0, Math.PI, 0)];
    this.root = world.addContainer(0, 0, 0, [addModel(world, "eagle"), ...this.wings]);
  }

  setSeen() {}

  update(_dt: number, time: number) {
    const angle = time * 0.27;
    const dive = smoothstep(0.86, 1, Math.sin(time * 0.09));
    const reach = 26 + Math.sin(time * 0.11) * 7;
    this.x = LAKE.x + Math.cos(angle) * reach;
    this.z = LAKE.z - 8 + Math.sin(angle) * reach;
    this.y = mix(17 + Math.sin(time * 0.17) * 4, 1.6, dive);
    this.root.setPosition(this.x, this.y, this.z).setRotation(0, Math.PI - angle, 0.35 * (1 - dive));
    // a few beats of its wings, and then it glides
    const beat = Math.sin(time * 9) * (Math.sin(time * 0.7) > 0.1 ? 0.6 : 0.05);
    this.wings[0].rotationZ = 0.1 + beat;
    this.wings[1].rotationZ = 0.1 + beat;
  }
}

/** Exactly this color marks a light so bright that it still shows when it only passes a pixel for a moment. */
export const TRAIL_COLOR = 0xfffdfa;

/** Lights over the lake at night. They're too fast to see, but in a long exposure they draw something. */
class Wisps implements Animal {
  readonly name = "Lights over the lake";
  readonly radius = 3;
  readonly minimumExposure = 1.5;
  readonly x = LAKE.x + 4;
  readonly y = 4.2;
  readonly z = LAKE.z - 12;
  present = false;
  private readonly lights: Mesh3D[];

  constructor(world: World3D) {
    this.lights = [0, 1, 2].map(() => world.addBillboard(0, 0, 0, ATLAS, "glow").setUpright(false).setOrigin(0.5, 0.5).setSize(0.16, 0.16)
      .setTint(TRAIL_COLOR).setLighting(false).setCastShadow(false));
  }

  setSeen(throughCamera: boolean) {
    this.lights.forEach(light => light.setVisible(this.present && throughCamera));
  }

  update(_dt: number, time: number) {
    // a peak with the moon over it, inside of a circle
    const draw = (t: number, shape: number): [number, number] => {
      if (shape == 0) {
        return [Math.cos(t * 6.283) * 3, Math.sin(t * 6.283) * 3];
      }
      if (shape == 1) {
        const peaks = [[-2.6, -1.5], [-1, 0.7], [-0.3, -0.2], [0.8, 1.3], [2.6, -1.5], [-2.6, -1.5]];
        const at = t * 5, i = Math.floor(at);
        return [mix(peaks[i][0], peaks[i + 1][0], at - i), mix(peaks[i][1], peaks[i + 1][1], at - i)];
      }
      return [-0.9 + Math.cos(t * 6.283) * 0.45, 1.75 + Math.sin(t * 6.283) * 0.45];
    };
    this.lights.forEach((light, shape) => {
      const [across, up] = draw((time * (shape == 2 ? 2.3 : 0.6) + shape * 0.3) % 1, shape);
      light.setPosition(this.x + across, this.y + up, this.z);
    });
  }
}

export class Wildlife {
  readonly animals: Animal[] = [];
  private readonly walkers: Quadruped[] = [];
  private readonly wisps: Wisps;
  private paleElk!: Quadruped;
  private throughCamera = false;

  constructor(private world: World3D) {
    this.wisps = new Wisps(world);
    this.animals.push(new Eagle(world), this.wisps, ...[[38, -88], [6, -76], [-12, -82], [52, -100]].map(([x, z], i) => new Marmot(world, x, z, i * 1.7)));
    this.reset();
  }

  /** Every day starts out the same. */
  reset() {
    for (const walker of this.walkers.splice(0)) {
      walker.remove();
      this.animals.splice(this.animals.indexOf(walker), 1);
    }
    const { world } = this;
    const meadow = { x: 12, z: 26, radius: 16 };
    this.paleElk = new Quadruped(world, PALE_ELK, { x: -18, z: -88, radius: 14 }, 99, -14, -84, true);
    this.walkers.push(
      new Quadruped(world, DEER, meadow, 11, 14, 30), new Quadruped(world, DEER, meadow, 12, 8, 24), new Quadruped(world, BUCK, meadow, 13, 4, 32),
      new Quadruped(world, DEER, { x: 95, z: 60, radius: 20 }, 14), new Quadruped(world, HARE, { x: 52, z: 44, radius: 9 }, 15),
      new Quadruped(world, HARE, { x: -2, z: -14, radius: 12 }, 16), new Quadruped(world, FOX, { x: -84, z: 12, radius: 15 }, 17), this.paleElk,
    );
    this.animals.push(...this.walkers);
  }

  update(dt: number, time: number, hour: number, visitor: Visitor) {
    const night = hour > 20.4;
    if (this.wisps.present != night || this.paleElk.present != (hour > 19)) {
      this.wisps.present = night;
      this.paleElk.present = hour > 19;
      this.showThroughCamera(this.throughCamera);
    }
    for (const animal of this.animals) {
      animal.update(dt, time, visitor);
    }
  }

  showThroughCamera(throughCamera: boolean) {
    this.throughCamera = throughCamera;
    this.animals.forEach(animal => animal.setSeen(throughCamera));
  }
}
