import Phaser from "phaser";
import { addModel, Model } from "./Model";
import { mix, random } from "./random";
import { Subject } from "./Subject";
import { PIER } from "./landscape";
import { CAVE, groundHeight, LAKE, LOOKOUT, Point, SEARCH_CAMP, STONES, TOTEM } from "./terrain";
import { ATLAS } from "./textures";

type World3D = Phaser.GameObjects.World3D;
type Path = [number, number][];

/** Exactly this color marks a light so bright that it still shows when it only passes a pixel for a moment. */
export const TRAIL_COLOR = 0xfffdfa;

/** Something that can only be seen through the camera. */
export interface Unseen extends Subject {
  /** The hours in which it's there. The night goes on past 24. */
  readonly from: number,
  readonly to: number,
  present: boolean,
  show(visible: boolean): void,
  update(time: number, visitor: Point): void,
}

const circle = (x: number, y: number, radius: number): Path =>
  Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 24 * Math.PI * 2) * radius, y + Math.sin(i / 24 * Math.PI * 2) * radius]);

/** Lights that are too fast to see, but in a long exposure they draw something. */
class Drawing implements Unseen {
  readonly minimumExposure = 1.5;
  readonly radius = 3;
  readonly to = 99;
  present = false;
  private readonly lights: Phaser.GameObjects.Mesh3D[];

  /** `speed` is how many times a second each light goes along its path. */
  constructor(world: World3D, readonly name: string, readonly from: number, readonly x: number, readonly y: number, readonly z: number, private paths: { path: Path, speed: number }[]) {
    this.lights = paths.map(() => world.addBillboard(0, 0, 0, ATLAS, "glow").setUpright(false).setOrigin(0.5, 0.5).setSize(0.16, 0.16)
      .setTint(TRAIL_COLOR).setLighting(false).setCastShadow(false).setVisible(false));
  }

  show(visible: boolean) {
    this.lights.forEach(light => light.setVisible(visible));
  }

  update(time: number) {
    this.lights.forEach((light, i) => {
      const { path, speed } = this.paths[i];
      const at = (time * speed + i * 0.3) % 1 * (path.length - 1), from = Math.floor(at);
      light.setPosition(this.x + mix(path[from][0], path[from + 1][0], at - from), this.y + mix(path[from][1], path[from + 1][1], at - from), this.z);
    });
  }
}

const PALE = 0x9fc3dc;

/** Someone who stands still and watches, until you come too close. */
class Figure implements Unseen {
  /** Nothing is left of it when you're close, so photos don't count either. */
  radius = 0.95;
  readonly y: number;
  present = false;
  private readonly mesh: Phaser.GameObjects.Mesh3D;
  private near = false;
  private visible = false;

  constructor(world: World3D, readonly name: string, readonly from: number, readonly to: number, readonly x: number, private feet: number, readonly z: number, antlers = false) {
    const key = antlers ? "figure-antlers" : "figure";
    if (!(world as unknown as { geometries: Record<string, unknown> }).geometries[key]) {
      const model = new Model().tube([0, 0, 0], [0, 0.85, 0], 0.13, 0.17, PALE, "plain", 6).tube([0, 0.8, 0], [0, 1.45, 0], 0.16, 0.21, PALE, "plain", 6)
        .tube([-0.24, 1.42, 0], [-0.3, 0.72, -0.04], 0.06, 0.045, PALE, "plain", 5).tube([0.24, 1.42, 0], [0.3, 0.72, -0.04], 0.06, 0.045, PALE, "plain", 5)
        .tube([0, 1.45, 0], [0, 1.58, 0], 0.07, 0.07, PALE, "plain", 5).box([0, 1.7, 0], [0.2, 0.26, 0.22], PALE, "plain", 0.85);
      if (antlers) {
        for (const side of [-1, 1]) {
          model.tube([side * 0.07, 1.8, 0], [side * 0.36, 2.15, 0.05], 0.025, 0.018, PALE, "plain", 4).tube([side * 0.36, 2.15, 0.05], [side * 0.3, 2.5, -0.1], 0.018, 0.008, PALE, "plain", 4)
            .tube([side * 0.24, 2, 0], [side * 0.2, 2.3, -0.12], 0.016, 0.008, PALE, "plain", 4).tube([side * 0.35, 2.13, 0.05], [side * 0.55, 2.38, 0.1], 0.016, 0.008, PALE, "plain", 4);
        }
      }
      model.create(world, key);
    }
    this.y = feet + 0.95;
    this.mesh = addModel(world, key, x, feet, z).setLighting(false).setCastShadow(false).setVisible(false);
  }

  show(visible: boolean) {
    this.visible = visible;
    this.mesh.setVisible(visible && !this.near);
  }

  update(time: number, visitor: Point) {
    const near = Math.hypot(visitor.x - this.x, visitor.z - this.z) < 9;
    if (near != this.near) {
      this.near = near;
      this.radius = near ? 0 : 0.95;
      this.show(this.visible);
    }
    this.mesh.setPosition(this.x, this.feet + Math.sin(time * 0.7) * 0.02, this.z).setRotation(0, Math.atan2(this.x - visitor.x, this.z - visitor.z), 0);
  }
}

/** They lead out of a tent in the search camp as the prints of boots, and arrive as those of hooves. */
class Footprints implements Unseen {
  readonly name = "Footprints that turn into hoofprints";
  readonly radius = 1;
  readonly from = 19;
  readonly to = 99;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  present = false;
  private readonly prints: Phaser.GameObjects.Mesh3D[] = [];

  constructor(world: World3D) {
    new Model().box([0, 0.02, -0.07], [0.12, 0.02, 0.19], PALE).box([0, 0.02, 0.11], [0.1, 0.02, 0.09], PALE).create(world, "boot-print");
    new Model().box([-0.045, 0.02, 0], [0.06, 0.02, 0.15], PALE, "plain", 0.8).box([0.045, 0.02, 0], [0.06, 0.02, 0.15], PALE, "plain", 0.8).create(world, "hoof-print");
    const way: Point[] = [{ x: SEARCH_CAMP.x - 1.4, z: SEARCH_CAMP.z + 0.2 }, { x: -80, z: 46 }, { x: -73, z: 40 }, { x: -69, z: 32 }, { x: -64, z: 20 }, { x: -52, z: 12 }, { x: -44, z: 9 }];
    const spots: { x: number, z: number, heading: number }[] = [];
    let left = 0;
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1], way[i]], length = Math.hypot(b.x - a.x, b.z - a.z);
      for (; left < length; left += 0.72) {
        spots.push({ x: mix(a.x, b.x, left / length), z: mix(a.z, b.z, left / length), heading: Math.atan2(a.x - b.x, a.z - b.z) });
      }
      left -= length;
    }
    spots.forEach(({ x, z, heading }, i) => {
      const side = (i % 2 ? 1 : -1) * 0.13;
      const [px, pz] = [x + Math.cos(heading) * side, z - Math.sin(heading) * side];
      this.prints.push(addModel(world, i < spots.length * 0.45 ? "boot-print" : "hoof-print", px, groundHeight(px, pz) + 0.02, pz)
        .setRotation(0, heading, 0).setLighting(false).setCastShadow(false).setVisible(false));
    });
    // where they change
    const middle = spots[Math.floor(spots.length * 0.45)];
    [this.x, this.y, this.z] = [middle.x, groundHeight(middle.x, middle.z) + 0.1, middle.z];
  }

  show(visible: boolean) {
    this.prints.forEach(print => print.setVisible(visible));
  }

  update() {}
}

/** Small mushrooms which glow, but too faintly for the eye. */
class Foxfire implements Unseen {
  readonly radius = 2.5;
  readonly from = 20.6;
  readonly to = 99;
  readonly name = "Foxfire";
  readonly y: number;
  present = false;
  private readonly caps: Phaser.GameObjects.Mesh3D[];

  constructor(world: World3D, readonly x: number, readonly z: number, seed: number) {
    this.y = groundHeight(x, z) + 0.4;
    const r = random(seed);
    this.caps = Array.from({ length: 60 }, () => {
      const angle = r() * Math.PI * 2, reach = 1.2 + Math.pow(r(), 1.5) * 5;
      const px = x + Math.cos(angle) * reach, pz = z + Math.sin(angle) * reach, size = 0.08 + r() * 0.17;
      return world.addBillboard(px, groundHeight(px, pz) + size, pz, ATLAS, "glow").setUpright(false).setOrigin(0.5, 0.5).setSize(size, size)
        .setTint(r() < 0.75 ? 0x6df0c0 : 0x9fe86a).setLighting(false).setCastShadow(false).setVisible(false);
    });
  }

  show(visible: boolean) {
    this.caps.forEach(cap => cap.setVisible(visible));
  }

  update() {}
}

export function createUnseen(world: World3D): Unseen[] {
  const antler = (side: number): Path => [
    [side * 0.25, -0.3], [side * 1.1, 0.4], [side * 0.9, 1.3], [side * 1.1, 0.4], [side * 1.9, 1.1], [side * 1.6, 2.2], [side * 1.9, 1.1], [side * 2.6, 1.8],
    [side * 1.9, 1.1], [side * 1.1, 0.4], [side * 0.25, -0.3],
  ];
  // the head of a person, with antlers
  const head: Path = [[0, -0.2], [-0.5, -0.5], [-0.6, -1.2], [-0.35, -1.9], [0, -2.1], [0.35, -1.9], [0.6, -1.2], [0.5, -0.5], [0, -0.2]];
  return [
    // a peak with the moon over it, inside of a circle
    new Drawing(world, "Lights over the lake", 20.4, LAKE.x + 4, 4.2, LAKE.z - 12, [
      { path: circle(0, 0, 3), speed: 0.6 }, { path: [[-2.6, -1.5], [-1, 0.7], [-0.3, -0.2], [0.8, 1.3], [2.6, -1.5], [-2.6, -1.5]], speed: 0.6 }, { path: circle(-0.9, 1.75, 0.45), speed: 2.3 },
    ]),
    new Drawing(world, "Lights between the stones", 21, STONES.x, groundHeight(STONES.x, STONES.z) + 3.6, STONES.z, [
      { path: antler(-1), speed: 0.6 }, { path: antler(1), speed: 0.6 }, { path: head, speed: 0.9 },
    ]),
    new Figure(world, "Someone on the pier", 21.2, 24.2, PIER.x + 0.2, PIER.height, PIER.to - 0.9),
    new Figure(world, "Someone in the lookout", 20.2, 26, LOOKOUT.x + 1.05, groundHeight(LOOKOUT.x, LOOKOUT.z) + 5.25, LOOKOUT.z + 2.35),
    new Figure(world, "Someone with antlers", 24, 99, STONES.x, groundHeight(STONES.x, STONES.z) + 0.4, STONES.z, true),
    new Footprints(world),
    new Foxfire(world, TOTEM.x, TOTEM.z, 41),
    new Foxfire(world, CAVE.x + 1, CAVE.z + 8, 42),
  ];
}
