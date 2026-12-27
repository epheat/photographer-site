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
