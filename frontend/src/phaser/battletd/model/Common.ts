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
