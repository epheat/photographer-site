import Phaser from "phaser";
import { addModel, Model } from "./Model";
import type { Sky } from "./Sky";
import { Subject } from "./Subject";

/** When a plane passes, in hours, and its way over the map. Lengths are in multiples of how high it flies. */
const FLIGHTS = [
  { hour: 10.4, from: [-7, 1.6], direction: [0.97, -0.243] },
  { hour: 17.6, from: [4.2, 6], direction: [-0.62, -0.785] },
];
const SPEED = 0.13;
/** So far away, whatever its size, that it moves along with the camera, as everything in the sky does. */
const DISTANCE = 400;
/** For how many seconds there is something to see: the plane, and then the trail that it leaves. */
const LASTS = 260;

/** An airliner that crosses the sky twice a day, always on the same way. */
export class Plane implements Subject {
  readonly name = "Airliner";
  readonly farAway = "10 km away";
  readonly radius = 4.4;
  present = false;
  x = 0;
  y = 0;
  z = 0;
  /** How loud it is, from 0 to 1. The sound takes a while to come down. */
  loudness = 0;
  private direction = { x: 0, y: 1, z: 0 };
  private readonly mesh: Phaser.GameObjects.Mesh3D;

  constructor(world: Phaser.GameObjects.World3D, private sky: Sky) {
    const WHITE = 0xf2f5f8, GRAY = 0xb9c3cc, BLUE = 0x3d6ea8;
    new Model().tube([0, 0, -4.2], [0, 0, 3.4], 0.4, 0.36, WHITE, "plain", 8).tube([0, 0, -4.2], [0, -0.08, -5], 0.4, 0.08, WHITE, "plain", 8).tube([0, 0, 3.4], [0, 0.2, 4.7], 0.36, 0.08, WHITE, "plain", 8)
      .quad([0.3, -0.1, -1.3], [4.6, 0.15, 1.5], [4.6, 0.15, 2], [0.3, -0.1, 0.6], GRAY).quad([-0.3, -0.1, 0.6], [-4.6, 0.15, 2], [-4.6, 0.15, 1.5], [-0.3, -0.1, -1.3], GRAY)
      .quad([0.1, 0.2, 3.3], [1.7, 0.25, 4.3], [1.7, 0.25, 4.7], [0.1, 0.2, 4.3], GRAY).quad([-0.1, 0.2, 4.3], [-1.7, 0.25, 4.7], [-1.7, 0.25, 4.3], [-0.1, 0.2, 3.3], GRAY)
      .quad([0, 0.2, 3], [0, 0.2, 4.4], [0, 1.7, 4.8], [0, 1.7, 4.3], BLUE).tube([1.5, -0.3, -1], [1.5, -0.3, -0.1], 0.2, 0.17, GRAY, "plain", 6).tube([-1.5, -0.3, -1], [-1.5, -0.3, -0.1], 0.2, 0.17, GRAY, "plain", 6)
      .create(world, "airliner");
    this.mesh = addModel(world, "airliner").setLighting(false).setCastShadow(false).setDoubleSided().setVisible(false);
  }

  update(hour: number, hoursPerSecond: number) {
    const { trail } = this.sky;
    const flight = FLIGHTS.find(({ hour: from }) => hour >= from && (hour - from) / hoursPerSecond < LASTS);
    trail.head = 0;
    let visible = false;
    if (flight) {
      const { from, direction } = flight;
      const head = (hour - flight.hour) / hoursPerSecond * SPEED;
      const [x, z] = [from[0] + direction[0] * head, from[1] + direction[1] * head];
      Object.assign(trail, { from, direction, head, speed: SPEED });
      const length = Math.hypot(x, 1, z);
      this.direction = { x: x / length, y: 1 / length, z: z / length };
      visible = this.direction.y > 0.13;
      this.loudness = Math.max(0, 1 - Math.abs(Math.hypot(from[0], from[1]) + 1.6 - head) / 4.5);
      this.mesh.setRotation(0, Math.atan2(-direction[0], -direction[1]), 0).setScale(this.direction.y);
    } else {
      this.loudness = 0;
    }
    if (visible != this.present) {
      this.present = visible;
      this.mesh.setVisible(visible);
    }
  }

  /** Has to be called whenever the camera moves. */
  follow(camera: { x: number, y: number, z: number }) {
    this.x = camera.x + this.direction.x * DISTANCE;
    this.y = camera.y + this.direction.y * DISTANCE;
    this.z = camera.z + this.direction.z * DISTANCE;
    if (this.present) {
      this.mesh.setPosition(this.x, this.y, this.z);
    }
  }
}
