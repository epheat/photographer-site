import { TILE_SIZE } from "@/phaser/battletd/model/Common";

interface Point {
    readonly x: number,
    readonly y: number,
}

/** Two places on the path that are close to each other, but far apart for anyone who walks. */
export interface Shortcut {
    readonly from: Point,
    readonly to: Point,
    /** Where those are along the path, normalized between 0 and 1. */
    readonly fromProgress: number,
    readonly toProgress: number,
}

/** In pixels. Enough to get from one lane to the next, or around a crossing. */
const LEAP_LENGTH = { min: 2.5 * TILE_SIZE, max: 7.5 * TILE_SIZE };
/** How much of the whole path a leap can save. */
const SKIPPED = { min: 0.12, max: 0.3 };
/** Nobody leaps before they are well on the map, or right in front of the castle. */
const FIRST_TAKEOFF = 0.08;
const LAST_LANDING = 0.85;
/** In pixels. */
const STEP = TILE_SIZE / 2;
/** A longer leap has to save at least this much more of the path, in pixels for each pixel. */
const LENGTH_COST = 2;
const MAX_SHORTCUTS = 2;

/** The best places to leave the path with these corners, in the order that enemies get to them. They never overlap. */
export function findShortcuts(corners: Point[]): Shortcut[] {
    const { points, length } = spacedPoints(corners);
    const candidates: { shortcut: Shortcut, value: number }[] = [];
    points.forEach((from, i) => points.slice(i + 1).forEach(to => {
        const leap = Math.hypot(to.x - from.x, to.y - from.y);
        const [fromProgress, toProgress] = [from.distance / length, to.distance / length];
        const skipped = toProgress - fromProgress;
        if (leap >= LEAP_LENGTH.min && leap <= LEAP_LENGTH.max && skipped >= SKIPPED.min && skipped <= SKIPPED.max
            && fromProgress >= FIRST_TAKEOFF && toProgress <= LAST_LANDING) {
            candidates.push({
                shortcut: { from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, fromProgress, toProgress },
                value: skipped * length - LENGTH_COST * leap,
            });
        }
    }));

    const shortcuts: Shortcut[] = [];
    candidates.sort((a, b) => b.value - a.value).forEach(({ shortcut }) => {
        const isApart = shortcuts.every(other =>
            shortcut.fromProgress >= other.toProgress || shortcut.toProgress <= other.fromProgress);
        if (shortcuts.length < MAX_SHORTCUTS && isApart) {
            shortcuts.push(shortcut);
        }
    });
    return shortcuts.sort((a, b) => a.fromProgress - b.fromProgress);
}

/** Points all along the path, with how far each of them is from its start. */
function spacedPoints(corners: Point[]) {
    const points: (Point & { distance: number })[] = [];
    let length = 0;
    corners.slice(1).forEach((to, i) => {
        const from = corners[i];
        const stretch = Math.hypot(to.x - from.x, to.y - from.y);
        for (let along = 0; along < stretch; along += STEP) {
            const t = along / stretch;
            points.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, distance: length + along });
        }
        length += stretch;
    });
    return { points, length };
}
