import { TRAIL_COLOR } from "../world/unseen";
import { Simulation } from "../world/Simulation";
import { FilmCamera } from "./FilmCamera";
import { apertureDiameter, lensPoint } from "./optics";
import { develop } from "./develop";
import { FRAME, Pose, WorldView } from "./WorldView";

/** How often the world is drawn for a photo, at least. */
const MIN_SAMPLES = 128;
/** ... and for each second of a long exposure. */
const SAMPLES_PER_SECOND = 64;

/** Brightness as it is, rather than as it's stored in a picture. The brightest spots are taken to be brighter than a screen can show. */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2) * (1 + 2.5 * Math.pow(Math.max(0, i / 255 - 0.86) / 0.14, 2)));
const TRAIL = [TRAIL_COLOR >> 16, (TRAIL_COLOR >> 8) & 255, TRAIL_COLOR & 255];
const TRAIL_LIGHT = [34, 52, 60];

/**
 * A photo in the making. The light of many pictures is added up, each of a slightly later moment, and through another point
 * of the lens. That is what film does too, so blur from movement and from being out of focus come out of it by themselves.
 */
export class Exposure {
  readonly seconds: number;
  elapsed = 0;
  /** Where the camera was at the start, and where it is now. */
  first: Pose | undefined;
  last: Pose | undefined;
  private readonly light = new Float32Array(FRAME.width * FRAME.height * 3);
  private readonly pixels = new Uint8Array(FRAME.width * FRAME.height * 4);
  private readonly samples: number;
  private taken = 0;

  constructor(private view: WorldView, private simulation: Simulation, private camera: FilmCamera) {
    this.seconds = camera.seconds;
    this.samples = Math.max(MIN_SAMPLES, Math.ceil(this.seconds * SAMPLES_PER_SECOND));
  }

  get done(): boolean {
    return this.elapsed >= this.seconds - 1e-6;
  }

  /**
   * Exposes the film for a while, and moves the world along with it. `poseAt` has to say where the camera is at a moment within
   * it, from 0 to 1, after the world has moved to that moment. Returns how many of the seconds were used.
   */
  advance(dt: number, poseAt: (t: number) => Pose): number {
    const span = Math.min(dt, this.seconds - this.elapsed);
    const last = this.elapsed + span >= this.seconds - 1e-6;
    const count = last ? Math.max(1, this.samples - this.taken) : Math.max(1, Math.round(this.samples * span / this.seconds));
    const { camera, simulation, view } = this;
    const radius = apertureDiameter(camera.lens.focalLength, camera.fNumber) / 2;
    for (let i = 0; i < count; i++) {
      simulation.step(span / count);
      if (this.seconds > 0.4) {
        // clouds and stars leave trails too
        simulation.updateSky();
      }
      this.last = poseAt(dt ? (i + 0.5) / count * span / dt : 1);
      this.first ??= this.last;
      view.setPose(this.last);
      simulation.plane.follow(this.last);
      const [x, y] = lensPoint(this.taken, camera.fNumber > camera.lens.widest);
      view.renderThrough({ x: x * radius, y: y * radius, focus: camera.focus }, i == 0);
      view.read(FRAME.x, FRAME.y, FRAME.width, FRAME.height, this.pixels);
      this.collect();
      this.taken++;
    }
    this.elapsed += span;
    return span;
  }

  private collect() {
    const { light, pixels } = this;
    for (let from = 0, to = 0; from < pixels.length; from += 4, to += 3) {
      const red = pixels[from], green = pixels[from + 1], blue = pixels[from + 2];
      if (red == TRAIL[0] && green == TRAIL[1] && blue == TRAIL[2]) {
        light[to] += TRAIL_LIGHT[0];
        light[to + 1] += TRAIL_LIGHT[1];
        light[to + 2] += TRAIL_LIGHT[2];
      } else {
        light[to] += LINEAR[red];
        light[to + 1] += LINEAR[green];
        light[to + 2] += LINEAR[blue];
      }
    }
  }

  /** The finished photo, as a PNG in a data URL. `stops` makes it brighter or darker. */
  develop(stops: number): string {
    return develop(this.light, FRAME.width, FRAME.height, Math.pow(2, stops) / this.taken);
  }
}
