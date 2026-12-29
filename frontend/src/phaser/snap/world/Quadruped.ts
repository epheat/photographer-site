import Phaser from "phaser";
import type { Obstacles } from "./landscape";
import { addModel, Model } from "./Model";
import { mix, random } from "./random";
import { Subject, Visitor } from "./Subject";
import { BOUNDS, groundHeight, Point, slopeAt, waterLevel } from "./terrain";

type World3D = Phaser.GameObjects.World3D;
type Mesh3D = Phaser.GameObjects.Mesh3D;

export interface Animal extends Subject {
  update(dt: number, time: number, visitor: Visitor, hour: number): void,
  /** Whether it's drawn. What can't be seen with the naked eye is only drawn through the camera. */
  setSeen(throughCamera: boolean): void,
}

export interface Build {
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
  bear?: boolean,
}

/** An animal on four legs, which grazes, wanders around its home, and runs from the player. Its front is towards negative z. */
export class Quadruped implements Animal {
  readonly name: string;
  readonly radius: number;
  present = true;
  y = 0;
  protected readonly root: Mesh3D;
  protected readonly neck: Mesh3D;
  protected readonly legs: Mesh3D[];
  protected readonly random: () => number;
  protected heading: number;
  protected wanted: number;
  protected activity: "graze" | "look" | "walk" | "run" | "stay" = "graze";
  /** Seconds until it decides again what to do. */
  protected left = 0;
  protected stride = 0;
  protected bow = 0;
  /** How deep the water can be that it walks into. */
  protected wades = 0;
  protected hour = 0;

  constructor(protected world: World3D, private obstacles: Obstacles, protected build: Build, protected home: Point & { radius: number }, seed: number, public x = home.x, public z = home.z, private unseen = false) {
    this.name = build.name;
    this.radius = build.height * 0.85;
    this.random = random(seed);
    this.heading = this.wanted = this.random() * 6.28;
    this.left = this.random() * 6;

    const { height: h, color, belly, tail } = build;
    const region = unseen ? "plain" : "fur";
    const key = `${build.name}${build.height}`;
    if (!(world as unknown as { geometries: Record<string, unknown> }).geometries[`${key}-body`] && build.bear) {
      createBear(world, key, build);
    } else if (!(world as unknown as { geometries: Record<string, unknown> }).geometries[`${key}-body`]) {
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

  /** Decides what to do next. */
  protected think(dt: number, visitor: Visitor) {
    const { home } = this;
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
  }

  /** What it does when it can't go on in this direction. */
  protected turnAway() {
    this.wanted = this.heading + (this.random() < 0.5 ? -1 : 1) * 1.7;
  }

  update(dt: number, time: number, visitor: Visitor, hour: number) {
    const { build } = this;
    this.hour = hour;
    this.think(dt, visitor);
    const speed = this.activity == "run" ? build.run : this.activity == "walk" ? build.walk : 0;
    const turn = Math.atan2(Math.sin(this.wanted - this.heading), Math.cos(this.wanted - this.heading));
    this.heading += turn * Math.min(1, dt * (this.activity == "run" ? 5 : 1.6)) * (speed ? 1 : 0);
    if (speed) {
      const x = this.x - Math.sin(this.heading) * speed * dt, z = this.z - Math.cos(this.heading) * speed * dt;
      const ahead = [this.x - Math.sin(this.heading) * 1.6, this.z - Math.cos(this.heading) * 1.6] as const;
      if (waterLevel(...ahead) - groundHeight(...ahead) > this.wades || slopeAt(...ahead) > 0.95 || Math.max(Math.abs(x), Math.abs(z)) > BOUNDS) {
        this.turnAway();
        this.heading += Math.sign(turn || 1) * dt * 4;
      } else {
        // goes around trees and rocks
        ({ x: this.x, z: this.z } = this.obstacles.push(x, z, build.height * 0.35) ?? { x, z });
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

/** Heavy, with a hump, small round ears and short legs. */
function createBear(world: World3D, key: string, { height: h, color, belly }: Build) {
  new Model().tube([0, h * 0.04, -h * 0.45], [0, 0, h * 0.42], h * 0.31, h * 0.38, color, "fur", 9).tube([0, 0, h * 0.42], [0, -h * 0.05, h * 0.72], h * 0.38, h * 0.16, color, "fur", 9)
    .tube([0, h * 0.04, -h * 0.45], [0, h * 0.06, -h * 0.66], h * 0.31, h * 0.2, color, "fur", 9).box([0, h * 0.3, -h * 0.34], [h * 0.3, h * 0.16, h * 0.42], color, "fur", 0.6).box([0, h * 0.02, h * 0.74], [h * 0.1, h * 0.1, h * 0.08], color, "fur")
    .create(world, `${key}-body`);
  const neck = new Model().tube([0, -h * 0.06, h * 0.05], [0, h * 0.02, -h * 0.3], h * 0.23, h * 0.18, color, "fur", 8).box([0, h * 0.05, -h * 0.42], [h * 0.34, h * 0.32, h * 0.3], color, "fur", 0.8)
    .box([0, -h * 0.03, -h * 0.64], [h * 0.17, h * 0.16, h * 0.2], belly, "fur", 0.85).box([0, h * 0.02, -h * 0.75], [h * 0.08, h * 0.06, h * 0.04], 0x14110f);
  for (const side of [-1, 1]) {
    neck.box([side * h * 0.13, h * 0.23, -h * 0.36], [h * 0.11, h * 0.11, h * 0.06], color, "fur", 0.7).box([side * h * 0.09, h * 0.1, -h * 0.575], [h * 0.035, h * 0.04, h * 0.02], 0x0e0c0b);
  }
  neck.create(world, `${key}-neck`);
  new Model().tube([0, h * 0.05, 0], [0, -h * 0.62, 0], h * 0.15, h * 0.1, mixDown(color), "fur", 7).box([0, -h * 0.63, -h * 0.05], [h * 0.19, h * 0.1, h * 0.27], mixDown(color), "fur").create(world, `${key}-leg`);
}
