import { Pose } from "./camera/WorldView";
import { clamp, mix, noise } from "./world/random";
import { PIER } from "./world/landscape";
import { Simulation } from "./world/Simulation";
import { BOUNDS, CAMP, distanceToTrail, groundHeight, slopeAt, waterLevel } from "./world/terrain";
import { LiftEnd } from "./world/Chairlift";
import { Stance } from "./world/Hiker";

export interface Movement { forward: number, right: number, run: boolean, crouch: boolean, jump: boolean }

const EYES = 1.65, EYES_CROUCHED = 0.85, EYES_SEATED = 0.8, EYES_RIDING = 1.62;
const WALK = 2.6, RUN = 5.6, CROUCH = 1.2, WADE = 1.3;
/** How deep the player can wade, and the steepest slope they can get up. */
const DEEPEST = 0.85, STEEPEST = 1.05;
const GRAVITY = 9.8, JUMP = 4.1;
/** The speed of the bike in metres a second, on a trail. */
const PEDAL = 9, SPRINT = 13;

/** The player's body: walking, jumping, riding the bike and the chairlift, and the hands that are never perfectly still. */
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
  onLand: (speed: number) => void = () => {};
  onFreewheel = () => {};
  private eyes = EYES;
  private speed = 0;
  private walked = 0;
  /** Upwards. */
  private velocity = 0;
  private airborne = false;
  private jumped = false;
  /** The height the player last stood at. Jumping doesn't make it possible to get up a cliff. */
  private footing = 0;
  private crouched = 0;

  constructor(private simulation: Simulation) {
    this.y = this.footing = this.surface(this.x, this.z);
  }

  goToCamp() {
    [this.x, this.z, this.yaw, this.pitch] = [CAMP.x - 0.5, CAMP.z + 3.2, 0.35, 0.05];
    this.chair = this.waiting = undefined;
    this.land();
  }

  private land() {
    this.y = this.footing = this.surface(this.x, this.z);
    this.velocity = 0;
    this.airborne = false;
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
      return above - this.footing < 1.1;
    }
    const ground = groundHeight(x, z);
    if (waterLevel(x, z) - ground > DEEPEST) {
      return false;
    }
    return slopeAt(x, z) < STEEPEST || ground <= this.footing && this.footing - ground < 1.2;
  }

  /** Goes a step, sliding along whatever is in the way. */
  private move(dx: number, dz: number) {
    if (this.canStand(this.x + dx, this.z + dz)) {
      this.x += dx;
      this.z += dz;
    } else if (this.canStand(this.x + dx, this.z)) {
      this.x += dx;
    } else if (this.canStand(this.x, this.z + dz)) {
      this.z += dz;
    }
    for (const { x, z, radius } of this.simulation.landscape.obstacles) {
      const away = Math.hypot(this.x - x, this.z - z), closest = radius + 0.3;
      if (radius && away < closest && away > 0.001 && this.standsOn(this.x, this.z) == -Infinity) {
        const pushedX = x + (this.x - x) / away * closest, pushedZ = z + (this.z - z) / away * closest;
        if (this.canStand(pushedX, pushedZ)) {
          [this.x, this.z] = [pushedX, pushedZ];
        }
      }
    }
  }

  private fall(dt: number, jump: boolean) {
    const ground = this.surface(this.x, this.z);
    // holding the key down doesn't jump again and again
    if (jump && !this.jumped && !this.airborne) {
      this.velocity = JUMP;
      this.airborne = true;
    }
    this.jumped = jump;
    if (!this.airborne && this.y > ground + 0.3) {
      this.velocity = 0;
      this.airborne = true;
    }
    if (this.airborne) {
      this.velocity -= GRAVITY * dt;
      this.y += this.velocity * dt;
      if (this.y <= ground && this.velocity < 0) {
        this.onLand(-this.velocity);
        this.y = ground;
        this.airborne = false;
      }
    } else {
      this.y = mix(this.y, ground, Math.min(1, dt * 14));
    }
    if (!this.airborne) {
      this.footing = this.y;
    }
  }

  private walk(dt: number, movement: Movement) {
    const length = Math.hypot(movement.forward, movement.right);
    const moving = length > 0;
    const wading = waterLevel(this.x, this.z) - this.y > 0.25;
    const top = !moving ? 0 : wading ? WADE : movement.crouch ? CROUCH : movement.run ? RUN : WALK;
    this.speed = mix(this.speed, top, Math.min(1, dt * 10));
    if (moving) {
      const forward = movement.forward / length, right = movement.right / length;
      this.move((-Math.sin(this.yaw) * forward + Math.cos(this.yaw) * right) * this.speed * dt, (-Math.cos(this.yaw) * forward - Math.sin(this.yaw) * right) * this.speed * dt);
      const before = Math.floor(this.walked / 0.8);
      this.walked += this.speed * dt;
      if (Math.floor(this.walked / 0.8) != before && !this.airborne) {
        this.onStep(movement.crouch);
      }
    }
  }

  /** Forward pedals, back brakes, and the sides steer. The player can look around freely while riding. */
  private ride(dt: number, movement: Movement) {
    const { bike } = this.simulation;
    const { heading } = bike.place;
    const [dx, dz] = [-Math.sin(heading), -Math.cos(heading)];
    const uphill = groundHeight(this.x + dx * 0.7, this.z + dz * 0.7) - groundHeight(this.x - dx * 0.7, this.z - dz * 0.7);
    const rough = distanceToTrail(this.x, this.z) < 1.8 ? 1 : 0.68;
    const wading = waterLevel(this.x, this.z) - this.y > 0.2;
    const top = (movement.run ? SPRINT : PEDAL) * rough * (wading ? 0.35 : 1);
    if (!this.airborne) {
      if (movement.forward > 0) {
        bike.speed += 6 * (1 - bike.speed / top) * dt;
      } else if (movement.forward < 0) {
        // brakes first, and then slowly walks it backwards
        bike.speed = bike.speed > 0.1 ? Math.max(0, bike.speed - 14 * dt) : -1.2;
      } else {
        bike.speed -= Math.sign(bike.speed) * Math.min(Math.abs(bike.speed), (0.5 + bike.speed * bike.speed * 0.008 + (1 - rough) * 3) * dt);
      }
      bike.speed = clamp(bike.speed - uphill / 1.4 * 5.5 * dt, -2, 17);
      if (Math.abs(bike.speed) < 0.25 && !movement.forward) {
        bike.speed = 0;
      }
    }
    // the faster it goes, the wider its turns
    const turn = -movement.right * 2.3 / (1 + Math.abs(bike.speed) * 0.13) * clamp(bike.speed / 1.6, -1, 1) * dt;
    const steer = -movement.right * 0.55 / (1 + Math.abs(bike.speed) * 0.25);
    this.yaw += turn;
    const from = { x: this.x, z: this.z };
    const forward = { x: -Math.sin(heading + turn), z: -Math.cos(heading + turn) };
    this.move(forward.x * bike.speed * dt, forward.z * bike.speed * dt);
    if (dt > 0) {
      // whatever it runs into slows it down
      const went = ((this.x - from.x) * forward.x + (this.z - from.z) * forward.z) / dt;
      bike.speed = Math.sign(bike.speed) * Math.min(Math.abs(bike.speed), Math.max(0, went * Math.sign(bike.speed)) + 0.4);
    }
    const before = Math.floor(this.walked / 0.5);
    this.walked += Math.abs(bike.speed) * dt;
    if (movement.forward <= 0 && bike.speed > 1 && Math.floor(this.walked / 0.5) != before) {
      this.onFreewheel();
    }
    this.speed = 0;
    this.fall(dt, movement.jump);
    bike.place = {
      x: this.x, y: this.y, z: this.z, heading: heading + turn, rolled: bike.place.rolled + bike.speed * dt,
      steer: mix(bike.place.steer, steer, Math.min(1, dt * 9)), lean: mix(bike.place.lean, movement.right * -Math.min(0.32, bike.speed * 0.03), Math.min(1, dt * 6)),
    };
  }

  /** Gets on the bike, or off it. */
  switchBike() {
    const { bike } = this.simulation;
    if (bike.ridden) {
      const { x, z, heading, rolled } = bike.place;
      bike.park({ x, z, heading, rolled });
      // on the left of it, if there is room
      for (const side of [-1, 1]) {
        const beside = { x: x + Math.cos(heading) * side * 0.7, z: z - Math.sin(heading) * side * 0.7 };
        if (this.canStand(beside.x, beside.z)) {
          [this.x, this.z] = [beside.x, beside.z];
          break;
        }
      }
    } else {
      bike.ridden = true;
      bike.place = { ...bike.place, steer: 0, lean: 0 };
      [this.x, this.z, this.yaw, this.pitch] = [bike.x, bike.z, bike.place.heading, Math.min(this.pitch, 0)];
    }
  }

  update(dt: number, movement: Movement, still: boolean) {
    const { bike, lift, visitor } = this.simulation;
    const asked = still ? { forward: 0, right: 0, run: false, crouch: movement.crouch, jump: false } : movement;
    let wanted = asked.crouch ? EYES_CROUCHED : EYES;
    if (this.chair != undefined) {
      const seat = lift.seat(this.chair);
      [this.x, this.y, this.z] = [seat.x, seat.y, seat.z];
      wanted = EYES_SEATED;
      const end = lift.arrivedAt(this.chair);
      if (end) {
        const exit = lift.exitPoint(end);
        [this.x, this.z] = [exit.x, exit.z];
        this.land();
        this.chair = undefined;
        if (bike.chair != undefined) {
          bike.chair = undefined;
          bike.ridden = true;
          bike.speed = 0;
          bike.place = { ...bike.place, x: this.x, y: this.y, z: this.z, heading: this.yaw, steer: 0, lean: 0 };
        }
      }
    } else if (this.waiting) {
      this.chair = lift.arrivingChair(this.waiting);
      if (this.chair != undefined) {
        this.waiting = undefined;
        if (bike.ridden) {
          bike.ridden = false;
          bike.chair = this.chair;
        }
      }
    } else if (bike.ridden) {
      wanted = EYES_RIDING;
      this.ride(dt, asked);
    } else {
      this.walk(dt, asked);
      this.fall(dt, asked.jump);
    }
    this.eyes = mix(this.eyes, wanted, Math.min(1, dt * 9));
    this.crouched = mix(this.crouched, asked.crouch ? 1 : 0, Math.min(1, dt * 9));
    [visitor.x, visitor.z] = [this.x, this.z];
    const moving = this.speed > 0.4;
    visitor.disturbance = this.chair != undefined ? 3 : bike.ridden ? 7 + Math.abs(bike.speed) * 0.5
      : asked.crouch ? (moving ? 5.5 : 4) : moving && asked.run ? 17 : moving ? 11 : 7.5;
  }

  get stance(): Stance {
    const { bike } = this.simulation;
    return {
      x: this.x, y: this.y, z: this.z, yaw: this.chair != undefined ? this.simulation.lift.seat(this.chair).rotation : bike.ridden ? bike.place.heading : this.yaw,
      pitch: this.pitch, walked: this.walked, speed: this.speed, crouch: this.crouched, seat: this.chair != undefined ? "chair" : bike.ridden ? "bike" : undefined,
    };
  }

  /** `steady` is 1 for a tripod, which doesn't move at all, and 0 for shaky hands. */
  pose(time: number, steady: number, crouched: boolean): Pose {
    const sway = (1 - steady) * (crouched ? 0.5 : 1);
    const bob = this.speed > 0.4 && this.chair == undefined ? Math.sin(this.walked / 0.8 * Math.PI) * 0.028 : 0;
    // slow drifting, with a fast tremble on top. Neither is noticed until the shutter is slow
    const shake = (seed: number) => (noise(time * 1.1, seed) * 0.012 + noise(time * 5, seed + 5) * 0.003) * sway;
    const { bike } = this.simulation;
    // the saddle is behind the middle of the bike
    const behind = bike.ridden ? 0.3 : 0;
    return {
      x: this.x + Math.sin(bike.place.heading) * behind, y: this.y + this.eyes + bob * (1 - steady), z: this.z + Math.cos(bike.place.heading) * behind,
      yaw: this.yaw + shake(1), pitch: this.pitch + shake(20), roll: shake(40) * 0.5,
    };
  }
}
