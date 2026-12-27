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
    { xpToNext: 4, towerLimit: 3, shopSize: 2, odds: odds(80, 20, 0, 0, 0) },
    { xpToNext: 7, towerLimit: 4, shopSize: 2, odds: odds(72, 25, 3, 0, 0) },
    { xpToNext: 12, towerLimit: 5, shopSize: 2, odds: odds(62, 29, 9, 0, 0) },
    { xpToNext: 16, towerLimit: 6, shopSize: 2, odds: odds(54, 31, 14, 1, 0) },
    { xpToNext: 23, towerLimit: 8, shopSize: 3, odds: odds(47, 32, 17, 4, 0) },
    { xpToNext: 30, towerLimit: 9, shopSize: 3, odds: odds(42, 31, 20, 6, 1) },
    { xpToNext: 37, towerLimit: 11, shopSize: 3, odds: odds(38, 30, 21, 9, 2) },
    { xpToNext: 46, towerLimit: 12, shopSize: 3, odds: odds(35, 29, 22, 11, 3) },
    { xpToNext: 56, towerLimit: 14, shopSize: 3, odds: odds(32, 28, 23, 13, 4) },
    { towerLimit: 16, shopSize: 4, odds: odds(30, 26, 23, 15, 6) },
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
