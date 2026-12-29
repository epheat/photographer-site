import { mix } from "../world/random";
import { Obstacle } from "../world/landscape";
import { Subject } from "../world/Subject";
import { groundHeight, terrainBlocks } from "../world/terrain";
import { FilmCamera } from "./FilmCamera";
import { blurDiameter, FILM_WIDTH } from "./optics";
import type { Followed, Place } from "./follow";
import { FRAME, Pose, WorldView } from "./WorldView";

interface Seen { subject: Subject, distance: number, size: number, notes: string[], followed: boolean }

/** Whether a tree or a rock is in the way. */
function obstacleBlocks(from: Place, to: Place, obstacles: Obstacle[]): boolean {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const dx = (to.x - from.x) / distance, dz = (to.z - from.z) / distance;
  return obstacles.some(({ x, z, radius, low }) => {
    const along = (x - from.x) * dx + (z - from.z) * dz;
    return !low && along > 0.5 && along < distance - 1 && Math.abs((x - from.x) * dz - (z - from.z) * dx) < radius * 0.8
      // nothing here is higher than the trees, so an eagle or a plane can be seen above them
      && mix(from.y, to.y, along / distance) < groundHeight(x, z) + 13;
  });
}

/** Finds out what's in a photo, and how well it came out. Biggest first. */
export function judge(
  view: WorldView, camera: FilmCamera, subjects: Subject[], obstacles: Obstacle[],
  start: { pose: Pose, places: Map<Subject, Place> }, end: Pose, stops: number, followed?: Followed<Place>,
): Seen[] {
  const lens = view.world.camera;
  const pixelsPerMm = FRAME.width / FILM_WIDTH;
  const project = (pose: Pose, place: Place) => {
    view.setPose(pose);
    lens.update();
    const point = lens.project(place.x, place.y, place.z);
    return { x: point.x, y: point.y, depth: point.z };
  };
  const seen: Seen[] = [];
  for (const subject of subjects) {
    const before = start.places.get(subject);
    if (!subject.present || !subject.radius || !before || camera.seconds < (subject.minimumExposure ?? 0)) {
      continue;
    }
    const from = project(start.pose, before), to = project(end, subject);
    const { depth } = to;
    const size = 2 * subject.radius / depth * camera.lens.focalLength * pixelsPerMm;
    const margin = Math.min(size * 0.2, 20);
    const inFrame = depth > 0.3 && to.x > FRAME.x + margin && to.x < FRAME.x + FRAME.width - margin && to.y > FRAME.y + margin && to.y < FRAME.y + FRAME.height - margin;
    if (!inFrame || size < 7 || terrainBlocks(end, subject) || obstacleBlocks(end, subject, obstacles)) {
      continue;
    }
    const notes: string[] = [];
    const blur = blurDiameter(camera.lens.focalLength, camera.fNumber, camera.focus, depth) * pixelsPerMm;
    const smear = subject.minimumExposure ? 0 : Math.hypot(to.x - from.x, to.y - from.y);
    if (blur > Math.max(5, size * 0.16)) {
      notes.push("out of focus");
    }
    if (smear > Math.max(4, size * 0.12)) {
      notes.push("in motion");
    }
    if (Math.abs(stops) > 1.7) {
      notes.push(stops > 0 ? "overexposed" : "underexposed");
    }
    seen.push({ subject, distance: depth, size, notes: notes.length ? notes : ["sharp"], followed: subject == followed?.subject });
  }
  view.setPose(end);
  return seen.sort((a, b) => b.size - a.size);
}

export function caption(seen: Seen[]): string {
  if (!seen.length) {
    return "Landscape";
  }
  const [{ subject, distance, notes, followed }] = seen;
  const others = seen.length > 1 ? ` and ${seen.length - 1} more` : "";
  const quality = followed && notes[0] == "sharp" ? "sharp, while everything around it moves" : notes.join(" and ");
  return `${subject.name}${others}, ${subject.farAway ?? `${distance.toFixed(0)} m away`}, ${quality}`;
}
