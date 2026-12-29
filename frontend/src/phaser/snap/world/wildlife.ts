import Phaser from "phaser";
import { addModel, Model } from "./Model";
import { Animal, Build, Quadruped } from "./Quadruped";
import { mix, smoothstep } from "./random";
import { Bear } from "./Bear";
import type { Obstacles } from "./landscape";
import { Visitor } from "./Subject";
import { groundHeight, LAKE } from "./terrain";
import { ATLAS } from "./textures";

type World3D = Phaser.GameObjects.World3D;
type Mesh3D = Phaser.GameObjects.Mesh3D;

const DEER: Build = { name: "Black-tailed deer", height: 1, color: 0xa07a55, belly: 0xc7ab8a, tail: 0x3a2f28, walk: 0.9, run: 8.5, stride: 1.1 };
const BUCK: Build = { ...DEER, height: 1.15, antlers: true };
const HARE: Build = { name: "Snowshoe hare", height: 0.24, color: 0x9a8468, belly: 0xd9cdbb, tail: 0xe8e0d4, longEars: true, walk: 0.7, run: 7, stride: 0.7, hops: true };
const FOX: Build = { name: "Cascade red fox", height: 0.4, color: 0xa85a30, belly: 0xd9cdbd, tail: 0xf0e8dc, bushyTail: true, walk: 1.1, run: 9, stride: 0.6 };
const PALE_ELK: Build = { name: "Pale elk", height: 1.7, color: 0xdcecff, belly: 0xf4faff, tail: 0xffffff, antlers: true, walk: 0.8, run: 0.8, stride: 1.8 };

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

export class Wildlife {
  readonly animals: Animal[] = [];
  private readonly walkers: Quadruped[] = [];
  private paleElk!: Quadruped;
  private throughCamera = false;

  constructor(private world: World3D, private obstacles: Obstacles) {
    this.animals.push(new Eagle(world), ...[[38, -88], [6, -76], [-12, -82], [52, -100]].map(([x, z], i) => new Marmot(world, x, z, i * 1.7)));
    this.reset();
  }

  /** Every day starts out the same. */
  reset() {
    for (const walker of this.walkers.splice(0)) {
      walker.remove();
      this.animals.splice(this.animals.indexOf(walker), 1);
    }
    const { world, obstacles } = this;
    const meadow = { x: 12, z: 26, radius: 16 };
    this.paleElk = new Quadruped(world, obstacles, PALE_ELK, { x: -18, z: -88, radius: 14 }, 99, -14, -84, true);
    this.walkers.push(
      new Quadruped(world, obstacles, DEER, meadow, 11, 14, 30), new Quadruped(world, obstacles, DEER, meadow, 12, 8, 24), new Quadruped(world, obstacles, BUCK, meadow, 13, 4, 32),
      new Quadruped(world, obstacles, DEER, { x: 95, z: 60, radius: 20 }, 14), new Quadruped(world, obstacles, HARE, { x: 52, z: 44, radius: 9 }, 15),
      new Quadruped(world, obstacles, HARE, { x: -2, z: -14, radius: 12 }, 16), new Quadruped(world, obstacles, FOX, { x: -84, z: 12, radius: 15 }, 17), this.paleElk,
      new Bear(world, obstacles),
    );
    this.animals.push(...this.walkers);
  }

  update(dt: number, time: number, hour: number, visitor: Visitor) {
    if (this.paleElk.present != (hour > 19)) {
      this.paleElk.present = hour > 19;
      this.showThroughCamera(this.throughCamera);
    }
    for (const animal of this.animals) {
      animal.update(dt, time, visitor, hour);
    }
  }

  showThroughCamera(throughCamera: boolean) {
    this.throughCamera = throughCamera;
    this.animals.forEach(animal => animal.setSeen(throughCamera));
  }
}
