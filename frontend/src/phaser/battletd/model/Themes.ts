import { EnemyType, Roster } from "@/phaser/battletd/model/Enemies";

export enum ThemeId {
    Meadow = "Meadow",
    Desert = "Desert",
    Ocean = "Ocean",
    Winter = "Winter",
    Volcano = "Volcano",
    Autumn = "Autumn",
}

/**
 * A kind of ground in terrain.png. It is named by the frame of its top left corner. The other frames of the 3x3 blob and
 * its inner corners are at fixed distances from there.
 */
export interface Terrain {
    readonly corner: number,
    /** Frames that can stand in for the plain one: pebbles, tufts of grass, ripples. */
    readonly details: number[],
}

const terrains = {
    paleSand: { corner: 0, details: [67, 68] },
    sand: { corner: 11, details: [16, 48, 17, 49] },
    limeGrass: { corner: 107, details: [174, 175, 112, 144] },
    grass: { corner: 203, details: [270, 271, 208, 240] },
    deepGrass: { corner: 18, details: [85, 86, 23, 55] },
    ice: { corner: 24, details: [91, 92, 29, 61] },
    snow: { corner: 210, details: [277, 278, 215, 247] },
    clay: { corner: 120, details: [187, 188, 125, 157] },
    earth: { corner: 216, details: [283, 284, 221, 253] },
    shallows: { corner: 96, details: [163, 164] },
    water: { corner: 192, details: [259, 260] },
    pond: { corner: 198, details: [259, 260] },
    oasis: { corner: 102, details: [163, 164] },
    lava: { corner: 960, details: [1027, 1028] },
} satisfies { [name: string]: Terrain };

/** Single trees and bushes in nature.png. */
const treeRow = (row: number) => [23, 24, 25, 26].map(column => row * 32 + column);
const bushRow = (row: number) => [28, 29, 30].map(column => row * 32 + column);
const palms = [413, 414, 445, 446];
const cacti = [317, 318, 348, 349, 350, 380, 381, 382];
const [amberTree, amberSnowTree, clayTree, claySnowTree, darkTree] = [477, 478, 509, 510, 541];

export interface ThemeDefinition {
    readonly name: string,
    readonly ground: Terrain,
    /** Patches of another ground that break up the first one. */
    readonly patch: Terrain,
    readonly path: Terrain,
    /** Covers whatever can't be built on. */
    readonly lake: Terrain,
    /** The top left frame of a peak in terrain.png, which is 2x2 tiles. */
    readonly peak: number,
    /** Frames in nature.png. The ones that are listed more often are more common. */
    readonly plants: number[],
    /** Share of the free ground with a plant on it. */
    readonly plantDensity: number,
    readonly roster: Roster,
}

export const themeDefinitions: { [key in ThemeId]: ThemeDefinition } = {
    [ThemeId.Meadow]: {
        name: "Meadow",
        ground: terrains.grass,
        patch: terrains.limeGrass,
        path: terrains.sand,
        lake: terrains.pond,
        peak: 455,
        plants: [...treeRow(3), ...treeRow(4), ...bushRow(5)],
        plantDensity: 0.08,
        roster: {
            unlockWaves: {
                [EnemyType.GreenSlimelet]: 1,
                [EnemyType.Orc1]: 1,
                [EnemyType.Boar]: 2,
                [EnemyType.GreenSlime]: 3,
                [EnemyType.Orc2]: 4,
                [EnemyType.Orc3]: 6,
                [EnemyType.GreenSlimeKing]: 8,
                [EnemyType.Orc4]: 10,
                [EnemyType.Bee]: 3,
                [EnemyType.WingedSerpent]: 9,
            },
            bosses: [EnemyType.ToadstoolKing, EnemyType.GreenDragon, EnemyType.MinotaurLord, EnemyType.PurpleDragon, EnemyType.BlackDragon],
        },
    },
    [ThemeId.Desert]: {
        name: "Desert",
        ground: terrains.sand,
        patch: terrains.paleSand,
        path: terrains.clay,
        lake: terrains.oasis,
        peak: 464,
        plants: [...cacti, ...cacti, ...palms, amberTree],
        plantDensity: 0.06,
        roster: {
            unlockWaves: {
                [EnemyType.Skeleton]: 1,
                [EnemyType.Nomad]: 1,
                [EnemyType.SkeletonGuard]: 3,
                [EnemyType.Boar]: 4,
                [EnemyType.Mercenary]: 6,
                [EnemyType.Necromancer]: 8,
                [EnemyType.Minotaur]: 10,
                [EnemyType.WingedSerpent]: 5,
                [EnemyType.Bat]: 9,
            },
            bosses: [EnemyType.BoneKing, EnemyType.TanDragon, EnemyType.MinotaurLord, EnemyType.BronzeDragon, EnemyType.BlackDragon],
        },
    },
    [ThemeId.Ocean]: {
        name: "Ocean",
        ground: terrains.paleSand,
        patch: terrains.limeGrass,
        path: terrains.shallows,
        lake: terrains.water,
        peak: 455,
        plants: [...palms, ...palms, ...bushRow(3)],
        plantDensity: 0.06,
        roster: {
            unlockWaves: {
                [EnemyType.Fish]: 1,
                [EnemyType.Pirate]: 1,
                [EnemyType.Turtle]: 3,
                [EnemyType.PirateGunner]: 5,
                [EnemyType.Crab]: 7,
                [EnemyType.PirateCaptain]: 10,
                [EnemyType.Bat]: 4,
                [EnemyType.WingedSerpent]: 8,
            },
            bosses: [EnemyType.KingCrab, EnemyType.BlueDragon, EnemyType.DreadPirate, EnemyType.GreenDragon, EnemyType.BlackDragon],
        },
    },
    [ThemeId.Winter]: {
        name: "Winter",
        ground: terrains.snow,
        patch: terrains.ice,
        path: terrains.clay,
        lake: terrains.water,
        peak: 455,
        plants: [...treeRow(0), ...treeRow(1), ...bushRow(1), amberSnowTree, claySnowTree],
        plantDensity: 0.08,
        roster: {
            unlockWaves: {
                [EnemyType.BlueSlimelet]: 1,
                [EnemyType.Viking]: 1,
                [EnemyType.BlueSlime]: 3,
                [EnemyType.Woolly]: 5,
                [EnemyType.Elk]: 7,
                [EnemyType.BlueSlimeKing]: 9,
                [EnemyType.Yeti]: 10,
                [EnemyType.FrostBat]: 3,
            },
            bosses: [EnemyType.YetiKing, EnemyType.WhiteDragon, EnemyType.BoneKing, EnemyType.BlueDragon, EnemyType.BlackDragon],
        },
    },
    [ThemeId.Volcano]: {
        name: "Volcano",
        ground: terrains.earth,
        patch: terrains.clay,
        path: terrains.sand,
        lake: terrains.lava,
        peak: 656,
        plants: [darkTree, darkTree, clayTree, 279, 280, 281],
        plantDensity: 0.05,
        roster: {
            unlockWaves: {
                [EnemyType.Demon1]: 1,
                [EnemyType.Skeleton]: 1,
                [EnemyType.Demon2]: 3,
                [EnemyType.SkeletonGuard]: 5,
                [EnemyType.Demon3]: 7,
                [EnemyType.Necromancer]: 8,
                [EnemyType.Minotaur]: 11,
                [EnemyType.FireSkull]: 4,
                [EnemyType.Bat]: 9,
            },
            bosses: [EnemyType.InfernalKnight, EnemyType.RedDragon, EnemyType.MinotaurLord, EnemyType.PurpleDragon, EnemyType.BlackDragon],
        },
    },
    [ThemeId.Autumn]: {
        name: "Autumn woods",
        ground: terrains.deepGrass,
        patch: terrains.clay,
        path: terrains.sand,
        lake: terrains.pond,
        peak: 560,
        plants: [...treeRow(6), ...treeRow(7), ...bushRow(7), ...bushRow(8), amberTree],
        plantDensity: 0.09,
        roster: {
            unlockWaves: {
                [EnemyType.Ninja]: 1,
                [EnemyType.Ronin]: 1,
                [EnemyType.Boar]: 3,
                [EnemyType.GoblinBlade]: 4,
                [EnemyType.Samurai]: 6,
                [EnemyType.GoblinChief]: 9,
                [EnemyType.Bat]: 3,
                [EnemyType.WingedSerpent]: 8,
            },
            bosses: [EnemyType.PumpkinKing, EnemyType.BronzeDragon, EnemyType.ToadstoolKing, EnemyType.RedDragon, EnemyType.BlackDragon],
        },
    },
}
