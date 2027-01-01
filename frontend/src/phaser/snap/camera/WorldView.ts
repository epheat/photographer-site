import Phaser from "phaser";
import { mix } from "../world/random";

export const WIDTH = 480;
export const HEIGHT = 270;
/** The part of the picture that ends up on film. It's 3:2, and in the middle of the width. */
export const FRAME = { x: 60, y: 4, width: 360, height: 240 };

/** Where the camera is, and where it looks. */
export interface Pose { x: number, y: number, z: number, yaw: number, pitch: number, roll: number }

export function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t),
    yaw: mix(a.yaw, b.yaw, t), pitch: mix(a.pitch, b.pitch, t), roll: mix(a.roll, b.roll, t),
  };
}

/** The parts of World3D which are not in its types. */
interface World3DInternals {
  renderedFrame: number,
  renderer: { createProgram(vertex: string, fragment: string): unknown, gl: WebGLRenderingContext },
  _shadow: number[],
  getProgram(lights: number, spot?: boolean): unknown,
  drawShadows(entry: unknown): void,
  renderWorld(): void,
}

/** What the alpha channel of the picture stands for: 0.5 metres divided by the distance. */
export const DEPTH_SCALE = 0.5;

const FRAGMENT_END = "gl_FragColor = color;\n}";
const FOG = "uFogRange.x) * uFogRange.y, 0.0, 1.0);\n    color.rgb = mix(";
const HARD_SHADOW = /float lit = mix\([\s\S]*?blend\.y\s*\);/;
/** Averages 16 places of the shadow map, instead of 4. Its edges stay calm then, while the sun moves. */
const SOFT_SHADOW = `float lit = 0.0;
        for (int sy = -1; sy <= 2; sy++) {
            for (int sx = -1; sx <= 2; sx++) {
                vec2 weight = clamp(2.0 - abs(vec2(float(sx), float(sy)) - blend), 0.0, 1.0);
                lit += weight.x * weight.y * shadowTap(texel + vec2(float(sx), float(sy)) * size, depth);
            }
        }
        lit /= 9.0;`;

/**
 * Draws the 3D world, with some things that Phaser's World3D doesn't do by itself:
 * - It keeps the distance of every pixel, in the alpha channel. So nothing in the world can be half transparent.
 * - It can look through any point of the lens, instead of through a single point in the middle of it.
 * - Its shadows have softer edges, and fog doesn't hide what isn't lit, such as a lamp.
 */
export class WorldView {
  readonly world: Phaser.GameObjects.World3D;
  /** Off centre by this much, in metres. */
  private lens = { x: 0, y: 0, focus: 0 };
  private readonly internals: World3DInternals;
  private keepShadows = false;

  constructor(scene: Phaser.Scene) {
    // it isn't shown as it is, only through the shader of the viewfinder
    this.world = scene.add.world3D(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT).setVisible(false);
    this.internals = this.world as unknown as World3DInternals;
    this.patchShader();
    this.reuseShadows();
    this.offsetLens();
    this.world.camera.near = 0.1;
    this.world.camera.far = 520;
    this.world.setShadows(70, 1024, 0.85);
    this.world.setCulling(55);
    // each number of lights in view has its own shader. Making one later on would be a hitch
    for (let lights = 0; lights <= this.world.maxLights; lights++) {
      this.internals.getProgram(lights);
    }
  }

  private patchShader() {
    const { internals } = this;
    const getProgram = internals.getProgram;
    internals.getProgram = function (lights, spot) {
      const { renderer } = this;
      const createProgram = renderer.createProgram;
      renderer.createProgram = (vertex, fragment) => {
        if (!fragment.endsWith(FRAGMENT_END) || !fragment.includes(FOG) || !HARD_SHADOW.test(fragment)) {
          throw new Error("The shader of World3D has changed, so it can't be patched like this anymore");
        }
        // gl_FragCoord.w is 1 / the distance along the view
        const patched = fragment.slice(0, -FRAGMENT_END.length).replace(HARD_SHADOW, SOFT_SHADOW)
          // what gives light by itself is seen through any fog
          .replace(FOG, FOG.replace("1.0);", "1.0) * (1.0 - outFlags.x);")) + `gl_FragColor = vec4(color.rgb, min(1.0, ${DEPTH_SCALE} * gl_FragCoord.w));\n}`;
        return createProgram.call(renderer, vertex, patched);
      };
      try {
        return getProgram.call(this, lights, spot);
      } finally {
        renderer.createProgram = createProgram;
      }
    };
  }

  /** Within an exposure, the shadow map from its start is good enough. */
  private reuseShadows() {
    const { internals } = this;
    const drawShadows = internals.drawShadows;
    const shadow = [0, 1, 0];
    internals.drawShadows = entry => {
      if (this.keepShadows) {
        [internals._shadow[0], internals._shadow[1], internals._shadow[2]] = shadow;
      } else {
        drawShadows.call(internals, entry);
        [shadow[0], shadow[1], shadow[2]] = internals._shadow;
      }
    };
  }

  private offsetLens() {
    const { camera } = this.world;
    const update = camera.update;
    camera.update = () => {
      const { lens } = this;
      const { x, y, z } = camera;
      if (lens.x || lens.y) {
        camera.x += camera.right.x * lens.x + camera.up.x * lens.y;
        camera.y += camera.right.y * lens.x + camera.up.y * lens.y;
        camera.z += camera.right.z * lens.x + camera.up.z * lens.y;
      }
      update.call(camera);
      const projection = camera.projectionMatrix.val;
      // skews the view, so that whatever is at the focused distance stays in the same place in the picture
      projection[8] = -projection[0] * lens.x * lens.focus;
      projection[9] = -projection[5] * lens.y * lens.focus;
      camera.matrix.multiplyMatrices(camera.projectionMatrix, camera.viewMatrix);
      camera.setPosition(x, y, z);
      return camera;
    };
  }

  setPose({ x, y, z, yaw, pitch, roll }: Pose) {
    this.world.camera.setPosition(x, y, z).setRotation(pitch, yaw, roll);
  }

  /** Makes the frame of the film see as much as a lens does. The picture is a bit taller than the frame. */
  setFilmFov(degrees: number) {
    this.world.camera.fov = Math.atan(Math.tan(degrees * Math.PI / 360) * HEIGHT / FRAME.height) * 360 / Math.PI;
  }

  render() {
    this.lens = { x: 0, y: 0, focus: 0 };
    this.keepShadows = false;
    this.draw();
  }

  /** Draws the world as seen through one point of the lens. The camera must have been drawn with this rotation before. */
  renderThrough(lens: { x: number, y: number, focus: number }, first: boolean) {
    this.world.camera.update();
    this.lens = lens;
    this.keepShadows = !first;
    this.draw();
    this.lens = { x: 0, y: 0, focus: 0 };
  }

  private draw() {
    this.internals.renderedFrame = -1;
    this.internals.renderWorld();
  }

  /** Reads back pixels that were just drawn, from the bottom row to the top. */
  read(x: number, y: number, width: number, height: number, out: Uint8Array) {
    const { gl } = this.internals.renderer;
    gl.readPixels(x, HEIGHT - y - height, width, height, gl.RGBA, gl.UNSIGNED_BYTE, out);
  }

  private readonly pixel = new Uint8Array(4 * 25);

  /** How far away the thing in the middle of the frame is, in metres. */
  distanceAhead(): number {
    this.read(FRAME.x + FRAME.width / 2 - 2, FRAME.y + FRAME.height / 2 - 2, 5, 5, this.pixel);
    const distances = Array.from({ length: 25 }, (_, i) => this.pixel[i * 4 + 3]).sort((a, b) => a - b);
    return DEPTH_SCALE * 255 / Math.max(0.5, distances[12]);
  }
}
