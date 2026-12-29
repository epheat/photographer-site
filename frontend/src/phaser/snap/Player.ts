import { Pose } from "./camera/WorldView";
import { clamp, mix, noise } from "./world/random";
import { PIER } from "./world/landscape";
import { Simulation } from "./world/Simulation";
import { BOUNDS, CAMP, groundHeight, slopeAt, waterLevel } from "./world/terrain";
import { LiftEnd } from "./world/Chairlift";

export interface Movement { forward: number, right: number, run: boolean, crouch: boolean }

const EYES = 1.65, EYES_CROUCHED = 0.85, EYES_SEATED = 0.8;
const WALK = 2.6, RUN = 5.6, CROUCH = 1.2, WADE = 1.3;
/** How deep the player can wade, and the steepest slope they can get up. */
const DEEPEST = 0.85, STEEPEST = 1.05;

/** The player's body: walking, riding the chairlift, and the hands that are never perfectly still. */
export class Player {
  x = CAMP.x - 0.5;
  z = CAMP.z + 3.2;
  y = 0;
  yaw = 0.35;
  pitch = 0.05;
  /** The chair the player sits on. */
  chair: number | undefined;
  /** The end of the lift at which the player waits for the next chair. */
  waiting: LiftEnd | undefined;
  onStep: (quiet: boolean) => void = () => {};
  private eyes = EYES;
  private speed = 0;
  private walked = 0;
  private velocity = 0;

  constructor(private simulation: Simulation) {
    this.y = this.surface(this.x, this.z);
  }

  goToCamp() {
    [this.x, this.z, this.yaw, this.pitch] = [CAMP.x - 0.5, CAMP.z + 3.2, 0.35, 0.05];
    this.chair = this.waiting = undefined;
    this.y = this.surface(this.x, this.z);
  }

  look(dx: number, dy: number) {
    this.yaw -= dx;
    this.pitch = clamp(this.pitch - dy, -1.45, 1.45);
  }

  private standsOn(x: number, z: number): number {
    const onPier = Math.abs(x - PIER.x) < 0.9 && z > PIER.from - 0.6 && z < PIER.to;
    return Math.max(onPier ? PIER.height : -Infinity, this.simulation.tree.heightAt(x, z));
  }

  private surface(x: number, z: number): number {
    return Math.max(groundHeight(x, z), this.standsOn(x, z));
  }

  private canStand(x: number, z: number): boolean {
    if (Math.max(Math.abs(x), Math.abs(z)) > BOUNDS) {
      return false;
    }
    const above = this.standsOn(x, z);
    if (above > -Infinity) {
      return above - this.y < 1.1;
    }
    const ground = groundHeight(x, z);
    if (waterLevel(x, z) - ground > DEEPEST) {
      return false;
    }
    return slopeAt(x, z) < STEEPEST || ground <= this.y && this.y - ground < 1.2;
  }

  update(dt: number, movement: Movement, still: boolean) {
    const { lift, landscape, visitor } = this.simulation;
    let wanted = movement.crouch ? EYES_CROUCHED : EYES;
    let moving = false;
    if (this.chair != undefined) {
      const seat = lift.seat(this.chair);
      [this.x, this.y, this.z] = [seat.x, seat.y, seat.z];
      wanted = EYES_SEATED;
      const end = lift.arrivedAt(this.chair);
      if (end) {
        const exit = lift.exitPoint(end);
        [this.x, this.z] = [exit.x, exit.z];
        this.y = this.surface(this.x, this.z);
        this.chair = undefined;
      }
    } else if (this.waiting) {
      this.chair = lift.arrivingChair(this.waiting);
      this.waiting = this.chair == undefined ? this.waiting : undefined;
    } else {
      const length = Math.hypot(movement.forward, movement.right);
      moving = length > 0 && !still;
      const wading = waterLevel(this.x, this.z) - this.y > 0.25;
      const top = !moving ? 0 : wading ? WADE : movement.crouch ? CROUCH : movement.run ? RUN : WALK;
      this.speed = mix(this.speed, top, Math.min(1, dt * 10));
      if (moving) {
        const forward = movement.forward / length, right = movement.right / length;
        const dx = (-Math.sin(this.yaw) * forward + Math.cos(this.yaw) * right) * this.speed * dt;
        const dz = (-Math.cos(this.yaw) * forward - Math.sin(this.yaw) * right) * this.speed * dt;
        // slides along whatever is in the way
        if (this.canStand(this.x + dx, this.z + dz)) {
          this.x += dx;
          this.z += dz;
        } else if (this.canStand(this.x + dx, this.z)) {
          this.x += dx;
        } else if (this.canStand(this.x, this.z + dz)) {
          this.z += dz;
        }
        for (const { x, z, radius } of landscape.obstacles) {
          const away = Math.hypot(this.x - x, this.z - z), closest = radius + 0.3;
          if (radius && away < closest && away > 0.001 && this.standsOn(this.x, this.z) == -Infinity) {
            const pushedX = x + (this.x - x) / away * closest, pushedZ = z + (this.z - z) / away * closest;
            if (this.canStand(pushedX, pushedZ)) {
              [this.x, this.z] = [pushedX, pushedZ];
            }
          }
        }
        const before = Math.floor(this.walked / 0.8);
        this.walked += this.speed * dt;
        if (Math.floor(this.walked / 0.8) != before) {
          this.onStep(movement.crouch);
        }
      }
      const ground = this.surface(this.x, this.z);
      if (this.y > ground + 0.3) {
        this.velocity += 9.8 * dt;
        this.y = Math.max(ground, this.y - this.velocity * dt);
      } else {
        this.velocity = 0;
        this.y = mix(this.y, ground, Math.min(1, dt * 14));
      }
    }
    this.eyes = mix(this.eyes, wanted, Math.min(1, dt * 9));
    [visitor.x, visitor.z] = [this.x, this.z];
    visitor.disturbance = this.chair != undefined ? 3 : movement.crouch ? (moving ? 5.5 : 4) : movement.run && moving ? 17 : moving ? 11 : 7.5;
  }

  /** `steady` is 1 for a tripod, which doesn't move at all, and 0 for shaky hands. */
  pose(time: number, steady: number, crouched: boolean): Pose {
    const sway = (1 - steady) * (crouched ? 0.5 : 1);
    const bob = this.speed > 0.4 && this.chair == undefined ? Math.sin(this.walked / 0.8 * Math.PI) * 0.028 : 0;
    // slow drifting, with a fast tremble on top. Neither is noticed until the shutter is slow
    const shake = (seed: number) => (noise(time * 1.1, seed) * 0.012 + noise(time * 5, seed + 5) * 0.003) * sway;
    return {
      x: this.x, y: this.y + this.eyes + bob * (1 - steady), z: this.z,
      yaw: this.yaw + shake(1), pitch: this.pitch + shake(20), roll: shake(40) * 0.5,
    };
  }
}
