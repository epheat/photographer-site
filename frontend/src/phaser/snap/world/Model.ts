import Phaser from "phaser";
import { ATLAS, Region, regions } from "./textures";

type World3D = Phaser.GameObjects.World3D;
type Vector = [number, number, number];

/** Builds one geometry out of many simple shapes, so that a whole tree, or a whole animal's body, is drawn as one. */
export class Model {
  private vertices: number[] = [];
  private uvs: number[] = [];
  private colors: number[] = [];

  /** The corners go counter-clockwise, seen from the front. */
  private triangle(corners: Vector[], uvs: number[][], color: number, region: Region) {
    const [x, y, w, h] = regions[region];
    corners.forEach((corner, i) => {
      this.vertices.push(...corner);
      // half a pixel inside of its picture, so that the neighbors don't bleed in
      this.uvs.push((x + 0.5 + uvs[i][0] * (w - 1)) / 256, (y + 0.5 + uvs[i][1] * (h - 1)) / 256);
      this.colors.push(color);
    });
  }

  quad(a: Vector, b: Vector, c: Vector, d: Vector, color: number, region: Region = "plain"): this {
    this.triangle([a, b, c], [[0, 1], [1, 1], [1, 0]], color, region);
    this.triangle([a, c, d], [[0, 1], [1, 0], [0, 0]], color, region);
    return this;
  }

  /** `taper` makes the top smaller, and `lean` moves it. */
  box([x, y, z]: Vector, [w, h, d]: Vector, color: number, region: Region = "plain", taper = 1, lean: [number, number] = [0, 0]): this {
    const corner = (sx: number, sy: number, sz: number): Vector => {
      const size = sy > 0 ? taper : 1;
      return [x + sx * w / 2 * size + (sy > 0 ? lean[0] : 0), y + sy * h / 2, z + sz * d / 2 * size + (sy > 0 ? lean[1] : 0)];
    };
    const [a, b, c, e] = [corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)];
    const [f, g, i, j] = [corner(-1, -1, -1), corner(1, -1, -1), corner(1, 1, -1), corner(-1, 1, -1)];
    return this.quad(a, b, c, e, color, region).quad(g, f, j, i, color, region).quad(b, g, i, c, color, region)
      .quad(f, a, e, j, color, region).quad(e, c, i, j, color, region).quad(f, g, b, a, color, region);
  }

  /** A tube between two points, which can get thinner. */
  tube(from: Vector, to: Vector, fromRadius: number, toRadius: number, color: number, region: Region = "bark", sides = 6): this {
    const axis = new Phaser.Math.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
    const across = new Phaser.Math.Vector3(Math.abs(axis.y) > 0.9 ? 1 : 0, Math.abs(axis.y) > 0.9 ? 0 : 1, 0).cross(axis).normalize();
    const other = axis.clone().cross(across);
    const point = (center: Vector, radius: number, i: number): Vector => {
      const angle = i / sides * Math.PI * 2;
      const [c, s] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      return [center[0] + across.x * c + other.x * s, center[1] + across.y * c + other.y * s, center[2] + across.z * c + other.z * s];
    };
    for (let i = 0; i < sides; i++) {
      this.quad(point(from, fromRadius, i), point(from, fromRadius, i + 1), point(to, toRadius, i + 1), point(to, toRadius, i), color, region);
      this.triangle([to, point(to, toRadius, i), point(to, toRadius, i + 1)], [[0.5, 0.5], [0, 0], [1, 0]], color, region);
    }
    return this;
  }

  /** The hanging branches of a conifer: a cone with a ragged edge. */
  skirt(y: number, radius: number, height: number, color: number, sides = 7, turn = 0, lean = 0): this {
    for (let i = 0; i < sides; i++) {
      const point = (at: number): Vector => {
        const angle = (at / sides) * Math.PI * 2 + turn;
        const reach = radius * (1 + 0.12 * Math.sin(at * 2.4 + turn * 5));
        return [Math.sin(angle) * reach, y, Math.cos(angle) * reach];
      };
      const start = i % 2 ? 0.5 : 0;
      this.triangle([point(i), point(i + 1 == sides ? 0 : i + 1), [lean, y + height, 0]], [[start, 1], [start + 0.5, 1], [start + 0.25, 0]], color, "needles");
    }
    return this;
  }

  create(world: World3D, key: string): string {
    world.createGeometry(key, this.vertices, this.uvs, undefined, undefined, this.colors);
    return key;
  }
}

/** Adds a mesh with a geometry made by a `Model`. */
export function addModel(world: World3D, key: string, x = 0, y = 0, z = 0): Phaser.GameObjects.Mesh3D {
  // its texture coordinates are of the whole atlas, and without this, Phaser takes the first picture in it
  return world.addMesh(x, y, z, key, ATLAS, "__BASE");
}
