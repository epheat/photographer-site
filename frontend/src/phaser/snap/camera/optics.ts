/**
 * The numbers of a real camera with 36 x 24 mm film. Lengths of the lens are in millimetres, distances in metres.
 */

export const FILM_WIDTH = 36;
export const FILM_HEIGHT = 24;

/** The shutter speeds of the Canon A-1, in seconds, with the way its viewfinder shows them. */
export const SHUTTER_SPEEDS: { seconds: number, label: string }[] = [
  ...[1000, 500, 250, 125, 60, 30, 15, 8, 4, 2].map(n => ({ seconds: 1 / n, label: `${n}` })),
  ...[1, 2, 4, 8, 15, 30].map(n => ({ seconds: n, label: `${n}"` })),
];

export const APERTURES = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];

export interface Lens {
  name: string,
  focalLength: number,
  widest: number,
  closest: number,
}
export const LENSES: Lens[] = [
  { name: "FD 50mm f/1.4", focalLength: 50, widest: 1.4, closest: 0.45 },
  { name: "FD 135mm f/2", focalLength: 135, widest: 2, closest: 1.3 },
];

/** Focus is kept as 1 / distance. Turning a real focus ring is about even in that, and 0 is infinity. */
export function focusDistance(focus: number): number {
  return focus <= 0.0005 ? Infinity : 1 / focus;
}

/** The angle the lens sees from the top to the bottom of the film, in degrees. */
export function verticalFov(focalLength: number): number {
  return 2 * Math.atan(FILM_HEIGHT / 2 / focalLength) * 180 / Math.PI;
}

/** How wide the opening of the lens is, in metres. */
export function apertureDiameter(focalLength: number, aperture: number): number {
  return focalLength / aperture / 1000;
}

/**
 * The diameter of the blur disc on film, in millimetres, for each dioptre (1 / metre) that a point is away from the focus.
 * This is the thin lens formula, written so that it also works when the lens is focused at infinity.
 */
export function blurPerDioptre(focalLength: number, aperture: number, focus: number): number {
  return focalLength * focalLength / (aperture * (1000 - focalLength * focus));
}

export function blurDiameter(focalLength: number, aperture: number, focus: number, distance: number): number {
  return blurPerDioptre(focalLength, aperture, focus) * Math.abs(focus - 1 / distance);
}

/** The exposure value these settings are right for. One more is half of the light. */
export function exposureValue(seconds: number, aperture: number): number {
  return Math.log2(aperture * aperture / seconds);
}

/** The aperture that exposes a scene properly at a shutter speed, which can be one that the lens doesn't have. */
export function meteredAperture(sceneEv: number, seconds: number): number {
  return Math.sqrt(seconds * Math.pow(2, sceneEv));
}

/** Points spread evenly over an opening with 8 blades. They are round when wide open, and an octagon when stopped down. */
export function lensPoint(index: number, stoppedDown: boolean): [number, number] {
  // the R2 sequence, which covers a square evenly however many points are taken
  const u = (0.5 + index * 0.7548776662466927) % 1, v = (0.5 + index * 0.5698402909980532) % 1;
  const angle = v * Math.PI * 2;
  let radius = Math.sqrt(u);
  if (stoppedDown) {
    const blade = Math.PI / 4;
    radius *= Math.cos(blade / 2) / Math.cos((angle % blade) - blade / 2);
  }
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}
