export interface SpriteInfo {
    texture: string,
    frame?: number,
    animationKey?: string,
    /** How a projectile turns as it flies. Its texture should point to the right. */
    orientation?: 'forward' | 'spin',
}

export enum Direction {
    UP = "U",
    DOWN = "D",
    LEFT = "L",
    RIGHT = "R",
}

/** Width and height of a map tile in pixels. */
export const TILE_SIZE = 16;

/** Identifies a tile of the map. */
export function tileKey(col: number, row: number): string {
    return `${col},${row}`;
}

/** The direction that something faces when it moves like this. */
export function directionOf({ x, y }: { x: number, y: number }): Direction {
    if (Math.abs(x) > Math.abs(y)) {
        return x < 0 ? Direction.LEFT : Direction.RIGHT;
    }
    return y < 0 ? Direction.UP : Direction.DOWN;
}
