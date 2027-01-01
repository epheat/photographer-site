/** Something worth a photo. Its position is its middle, not its feet. */
export interface Subject {
  name: string,
  x: number,
  y: number,
  z: number,
  /** Roughly how big it is, in metres. */
  radius: number,
  /** Whether it's there at all right now. */
  present: boolean,
  /** Needs an exposure of at least this many seconds to show up as something. */
  minimumExposure?: number,
  /** What a caption says instead of the distance. */
  farAway?: string,
}

/** What animals notice of the player. */
export interface Visitor {
  x: number,
  z: number,
  /** How close the player can get before animals run, in metres. */
  disturbance: number,
}
