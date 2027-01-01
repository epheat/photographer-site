import { findFollowed, movement, Place, Sighting, steer } from '../frontend/src/phaser/snap/camera/follow';

const REACH = 0.25, TIME = 0.16;
const angleTo = (place: Place) => Math.atan2(-place.x, -place.z);

/** A subject that crosses the view 12 m away, and a camera at the origin that turns `share` as fast as it should. */
function pan(share: number) {
  const subject = { x: -1, y: 0, z: -12 };
  const later = { ...subject, x: 0.3 };
  const turned = angleTo(subject) + (angleTo(later) - angleTo(subject)) * share;
  const pose = (yaw: number) => ({ x: 0, y: 0, z: 0, yaw, pitch: 0, roll: 0 });
  const first: Sighting<Place> = { time: 0, pose: pose(angleTo(subject)), places: new Map([[subject, { ...subject }]]) };
  const last: Sighting<Place> = { time: TIME, pose: pose(turned), places: new Map([[subject, later]]) };
  Object.assign(subject, later);
  return { subject, first, last, followed: findFollowed(first, last, REACH) };
}

describe('following a subject with the camera', () => {
  test('a hand that is a bit off still follows', () => {
    expect(pan(1).followed?.grip).toBeCloseTo(1);
    expect(pan(0.75).followed?.grip).toBeCloseTo(1);
    expect(pan(1.3).followed?.grip).toBeCloseTo(1);
  });

  test('a camera that is held still, or turned the other way, does not', () => {
    expect(pan(0).followed).toBeUndefined();
    expect(pan(-1).followed).toBeUndefined();
  });

  test('something that stands still is not followed', () => {
    const { subject, first, last } = pan(1);
    first.places.set(subject, last.places.get(subject)!);
    first.pose = last.pose;
    expect(findFollowed(first, last, REACH)).toBeUndefined();
  });

  test('the subject stays in its place in the picture during the exposure', () => {
    const { subject, first, last, followed } = pan(0.8);
    const { yaw } = movement(first, last);
    const offset = angleTo(subject) - last.pose.yaw;
    subject.x += 1.3 / TIME / 15;
    const drifted = { ...last.pose, yaw: last.pose.yaw + yaw / 15 };
    const without = Math.abs(angleTo(subject) - drifted.yaw - offset);
    const steered = steer(drifted, followed!, REACH);
    expect(Math.abs(angleTo(subject) - steered.yaw - offset)).toBeLessThan(without * 0.05);
  });

  test('turning far away from it lets go', () => {
    const { last, followed } = pan(1);
    const away = { ...last.pose, yaw: last.pose.yaw + 1 };
    expect(steer(away, followed!, REACH).yaw).toBeCloseTo(away.yaw);
  });
});
