import {SpriteInfo} from "@/phaser/battletd/model/Common";

/**
 * --- IDENTIFIERS ---
 */

export enum TowerId {
    RustyCannon = "Rusty Cannon",
    BlastMortar = "Blast Mortar",
    PelletGun = "Pellet Gun",
    CompoundBow = "Compound Bow",
    Catapult = "Catapult",
    TeslaCoil = "Tesla Coil",
    Flamethrower = "Flamethrower",
    ReactorCore = "Reactor Core",
}
export enum ProjectileType {
    Cannonball = "cannonball",
    Arrow = "arrow",
    Pellet = "pellet",
    Fire = "fire",
    Plasma = "plasma",
    Shell = "shell",
    Lightning = "lightning",
}

/**
 * --- PROJECTILES ---
 */

export interface TowerProjectile {
    readonly type: ProjectileType,
    readonly size: number,
    readonly speed: number,
    readonly impactDamage: number,
    readonly lifespan?: number,
    readonly drag?: number,
    readonly growth?: number,
    /** Shell only: everything within this many pixels of the landing point takes damage. */
    readonly splashRadius?: number,
    /** Lightning only: how the bolt arcs onward after hitting its first target. */
    readonly chain?: ChainEffect,
    /** Keep flying after a hit, damaging each enemy at most once. */
    readonly pierce?: boolean,
}

export interface ChainEffect {
    readonly jumps: number,
    readonly jumpRange: number,
    /** Damage multiplier applied on each successive jump. */
    readonly falloff: number,
}

export const projectileSpriteInfos: { [key in ProjectileType]: SpriteInfo } = {
    [ProjectileType.Cannonball]: { texture: 'bomb' },
    [ProjectileType.Arrow]: { texture: 'bullet' },
    [ProjectileType.Pellet]: { texture: 'pellet' },
    [ProjectileType.Fire]: { texture: 'fire', animationKey: 'fireAnim' },
    [ProjectileType.Plasma]: { texture: 'blueFire', animationKey: 'blueFireAnim' },
    [ProjectileType.Shell]: { texture: 'bomb' },
    [ProjectileType.Lightning]: { texture: 'spark' },
}

/**
 * --- TOWERS ---
 */

/** Multiplier on range and damage for towers built on one of the map's marked plots. */
export const PLOT_BONUS = 1.15;

export interface TowerDefinition {
    readonly towerId: TowerId,
    readonly description: string,
    readonly reloadTime: number,
    readonly range: number,
    readonly projectile: TowerProjectile,
    // TODO: sprite, etc.
}

export interface TowerSpriteInfo extends SpriteInfo {
    readonly towerId: TowerId,
}

export const towerDefinitions: { [key in TowerId]: TowerDefinition } = {
    [TowerId.RustyCannon]: {
        towerId: TowerId.RustyCannon,
        description: "Cheap and reliable",
        reloadTime: 750,
        range: 120,
        projectile: {
            type: ProjectileType.Cannonball,
            size: 3,
            speed: 200,
            impactDamage: 35,
        },
    },
    [TowerId.BlastMortar]: {
        towerId: TowerId.BlastMortar,
        description: "Long range, small blast",
        reloadTime: 1200,
        range: 400,
        projectile: {
            type: ProjectileType.Shell,
            size: 4,
            speed: 150,
            impactDamage: 50,
            splashRadius: 28,
        },
    },
    [TowerId.PelletGun]: {
        towerId: TowerId.PelletGun,
        description: "Very fast, light hits",
        reloadTime: 110,
        range: 150,
        projectile: {
            type: ProjectileType.Pellet,
            size: 3,
            speed: 380,
            impactDamage: 4,
        },
    },
    [TowerId.Catapult]: {
        towerId: TowerId.Catapult,
        description: "Slow, heavy blast",
        reloadTime: 2000,
        range: 400,
        projectile: {
            type: ProjectileType.Shell,
            size: 7,
            speed: 100,
            impactDamage: 70,
            splashRadius: 44,
        },

    },
    [TowerId.CompoundBow]: {
        towerId: TowerId.CompoundBow,
        description: "Fast, long-range arrows",
        reloadTime: 780,
        range: 260,
        projectile: {
            type: ProjectileType.Arrow,
            size: 3,
            speed: 410,
            impactDamage: 22,
        },

    },
    [TowerId.Flamethrower]: {
        towerId: TowerId.Flamethrower,
        description: "Burns at close range",
        reloadTime: 40,
        range: 80,
        projectile: {
            type: ProjectileType.Fire,
            size: 4,
            speed: 100,
            impactDamage: 8,
            drag: 0.4,
            lifespan: 1200,
            growth: 2.5,
        },

    },
    [TowerId.ReactorCore]: {
        towerId: TowerId.ReactorCore,
        description: "Plasma pierces enemies",
        reloadTime: 3000,
        range: 600,
        projectile: {
            type: ProjectileType.Plasma,
            size: 8,
            speed: 200,
            impactDamage: 90,
            pierce: true,
        },

    },
    [TowerId.TeslaCoil]: {
        towerId: TowerId.TeslaCoil,
        description: "Lightning chains to 3 more",
        reloadTime: 2600,
        range: 150,
        projectile: {
            type: ProjectileType.Lightning,
            size: 8,
            speed: 200,
            impactDamage: 100,
            chain: { jumps: 3, jumpRange: 70, falloff: 0.7 },
        },
    },
}

export const towerSpriteInfos: { [key in TowerId]: SpriteInfo } = {
    [TowerId.RustyCannon]: { texture: 'buildings_sprites', frame: 526 },
    [TowerId.BlastMortar]: { texture: 'buildings_sprites', frame: 65 },
    [TowerId.PelletGun]: { texture: 'buildings_sprites', frame: 6 },
    [TowerId.Catapult]: { texture: 'buildings_sprites', frame: 1570 },
    [TowerId.CompoundBow]: { texture: 'buildings_sprites', frame: 1882 },
    [TowerId.Flamethrower]: { texture: 'buildings_sprites', frame: 614 },
    [TowerId.ReactorCore]: { texture: 'buildings_sprites', frame: 807 },
    [TowerId.TeslaCoil]: { texture: 'buildings_sprites', frame: 546 },
}
