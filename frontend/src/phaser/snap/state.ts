export interface Photo {
  id: number,
  /** A PNG as a data URL. */
  image: string,
  caption: string,
  settings: string,
  /** Every subject that can be made out in the photo. */
  subjects: string[],
  day: number,
}

/** What the page around the game shows. The game writes to it, and Vue draws it. */
export class SnapState {
  ready = false;
  /** Whether the game has the mouse. If not, it's paused. */
  playing = false;
  supported = true;
  day = 1;
  clock = "";
  /** What the E key does right now. */
  prompt = "";
  message = "";
  viewfinder = false;
  /** Lens and focus, which the viewfinder of the A-1 doesn't show, but the lens does. */
  lens = "";
  focus = "";
  /** Where the camera is, if it isn't in the player's hands. */
  tripod = "";
  /** The text that the player is reading. */
  note = "";
  /** Slowly fades to black when the day ends. */
  asleep = false;
  lastPhoto: Photo | undefined = undefined;
  photos: Photo[] = [];
}

const STORAGE_KEY = "snap-photos";
const MAX_PHOTOS = 24;

export function loadPhotos(): Photo[] {
  try {
    const photos = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(photos) ? photos : [];
  } catch {
    return [];
  }
}

/** Keeps the newest photos in this browser, as many as fit. */
export function storePhotos(photos: Photo[]) {
  for (let count = Math.min(photos.length, MAX_PHOTOS); count >= 0; count = count > 1 ? Math.floor(count / 2) : count - 1) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(photos.slice(0, count)));
      return;
    } catch {
      // there's no room for this many
    }
  }
}
