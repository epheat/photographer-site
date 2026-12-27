import { RarityType } from "@/phaser/battletd/model/Cards";

export interface PlayerLevel {
    /** Experience needed to go from this level to the next. */
    readonly xpToNext?: number,
    /** How many towers can stand on the map at once. */
    readonly towerLimit: number,
    /** How many towers the shop offers. */
    readonly shopSize: number,
    /** Percent chance of each rarity in the shop. Adds up to 100. */
    readonly odds: { readonly [key in RarityType]: number },
}

function odds(common: number, uncommon: number, rare: number, epic: number, legendary: number): PlayerLevel["odds"] {
    return {
        [RarityType.Common]: common,
        [RarityType.Uncommon]: uncommon,
        [RarityType.Rare]: rare,
        [RarityType.Epic]: epic,
        [RarityType.Legendary]: legendary,
    };
}

export const playerLevels: PlayerLevel[] = [
    { xpToNext: 4, towerLimit: 5, shopSize: 3, odds: odds(80, 20, 0, 0, 0) },
    { xpToNext: 6, towerLimit: 6, shopSize: 3, odds: odds(70, 27, 3, 0, 0) },
    { xpToNext: 10, towerLimit: 8, shopSize: 3, odds: odds(58, 32, 10, 0, 0) },
    { xpToNext: 14, towerLimit: 9, shopSize: 3, odds: odds(47, 35, 17, 1, 0) },
    { xpToNext: 20, towerLimit: 11, shopSize: 4, odds: odds(37, 35, 23, 5, 0) },
    { xpToNext: 26, towerLimit: 13, shopSize: 4, odds: odds(28, 33, 28, 10, 1) },
    { xpToNext: 32, towerLimit: 15, shopSize: 4, odds: odds(21, 29, 32, 15, 3) },
    { xpToNext: 40, towerLimit: 16, shopSize: 4, odds: odds(16, 24, 33, 21, 6) },
    { xpToNext: 48, towerLimit: 18, shopSize: 4, odds: odds(12, 20, 31, 27, 10) },
    { towerLimit: 20, shopSize: 4, odds: odds(9, 16, 28, 32, 15) },
];

export interface PlayerProgress extends PlayerLevel {
    readonly level: number,
    /** Experience gained since reaching this level. */
    readonly xpIntoLevel: number,
}

export function playerProgress(xp: number): PlayerProgress {
    let index = 0;
    while (xp >= (playerLevels[index].xpToNext ?? Infinity)) {
        xp -= playerLevels[index].xpToNext!;
        index++;
    }
    return { ...playerLevels[index], level: index + 1, xpIntoLevel: xp };
}

/** The first level where the shop offers this many towers. */
export function levelForShopSize(size: number): number {
    return playerLevels.findIndex(level => level.shopSize >= size) + 1;
}
