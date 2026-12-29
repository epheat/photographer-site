import { clamp, smoothstep } from "../world/random";
import type { Pose } from "./WorldView";

export interface Place { x: number, y: number, z: number }

/** What the camera saw at a moment: where it was pointed, and where everything was that it could be following. */
export interface Sighting<T> { time: number, pose: Pose, places: Map<T, Place> }

export interface Followed<T> {
  subject: T,
  /** How well the camera follows it, from 0 to 1. */
  grip: number,
  /** How far the subject is from the middle of the picture. */
  yaw: number, pitch: number,
}

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

function towards(from: Place, to: Place): { yaw: number, pitch: number } {
  const dx = to.x - from.x, dz = to.z - from.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(to.y - from.y, Math.hypot(dx, dz)) };
}

const offset = (pose: Pose, place: Place) => {
  const { yaw, pitch } = towards(pose, place);
  return { yaw: wrap(yaw - pose.yaw), pitch: pitch - pose.pitch };
};

/** How fast the camera moves and turns, for each second. */
export function movement<T>(first: Sighting<T>, last: Sighting<T>): Pose {
  const time = Math.max(0.001, last.time - first.time);
  const rate = (key: keyof Pose) => (last.pose[key] - first.pose[key]) / time;
  return { x: rate("x"), y: rate("y"), z: rate("z"), yaw: rate("yaw"), pitch: rate("pitch"), roll: 0 };
}

/**
 * Works out which moving thing the camera is being turned along with, if any. `reach` is how far from the middle of the picture
 * it can be, as an angle.
 */
export function findFollowed<T>(first: Sighting<T>, last: Sighting<T>, reach: number): Followed<T> | undefined {
  const time = last.time - first.time;
  if (time < 0.03) {
    return undefined;
  }
  let best: Followed<T> | undefined;
  for (const [subject, place] of last.places) {
    const before = first.places.get(subject);
    const now = offset(last.pose, place);
    if (!before || Math.hypot(now.yaw, now.pitch) > reach) {
      continue;
    }
    const then = offset(first.pose, before);
    const [a, b] = [towards(first.pose, before), towards(last.pose, place)];
    const speed = Math.hypot(wrap(b.yaw - a.yaw) * Math.cos(b.pitch), b.pitch - a.pitch) / time;
    // how fast it still slides through the picture, compared to how fast it would without following it
    const slip = Math.hypot(wrap(now.yaw - then.yaw) * Math.cos(b.pitch), now.pitch - then.pitch) / time;
    const grip = 1 - smoothstep(0.45, 0.85, slip / (speed + 0.02));
    if (speed > 0.03 && grip > (best?.grip ?? 0.05)) {
      best = { subject, grip, ...now };
    }
  }
  return best;
}

/**
 * Steadies the camera on what it follows. Nobody can match the speed of an animal exactly with a mouse, so this takes care of
 * the last bit. Someone who turns away on purpose still can.
 */
export function steer(pose: Pose, { subject, grip, yaw, pitch }: Followed<Place>, reach: number): Pose {
  const now = offset(pose, subject);
  const off = { yaw: wrap(now.yaw - yaw), pitch: now.pitch - pitch };
  const strength = clamp(grip * 1.15, 0, 0.98) * (1 - smoothstep(reach * 0.5, reach, Math.hypot(off.yaw, off.pitch)));
  return { ...pose, yaw: pose.yaw + off.yaw * strength, pitch: pose.pitch + off.pitch * strength, roll: pose.roll * (1 - strength) };
}
