import {TowerId} from "@/phaser/battletd/model/Towers";

export enum RarityType {
    Common = "common",
    Uncommon = "uncommon",
    Rare = "rare",
    Epic = "epic",
    Legendary = "legendary",
}

export interface TowerCard {
    readonly towerId: TowerId;
    readonly rarity: RarityType;
    readonly cost: number;
}

const rarityCosts: { [key in RarityType]: number } = {
    [RarityType.Common]: 2,
    [RarityType.Uncommon]: 3,
    [RarityType.Rare]: 4,
    [RarityType.Epic]: 5,
    [RarityType.Legendary]: 6,
}

const towersByRarity: { [key in RarityType]: TowerId[] } = {
    [RarityType.Common]: [
        TowerId.RustyCannon,
        TowerId.BlastMortar,
        TowerId.PelletGun,
        TowerId.HuntingBow,
        TowerId.LeafSlinger,
        TowerId.WaterUrn,
        TowerId.EmberCandles,
        TowerId.ArcaneCandles,
    ],
    [RarityType.Uncommon]: [
        TowerId.CompoundBow,
        TowerId.Catapult,
        TowerId.SpinyCactus,
        TowerId.IceCrystal,
        TowerId.SparkTotem,
        TowerId.LavaPot,
    ],
    [RarityType.Rare]: [
        TowerId.TeslaCoil,
        TowerId.Flamethrower,
        TowerId.Ballista,
        TowerId.FrostBow,
        TowerId.SporePot,
    ],
    [RarityType.Epic]: [
        TowerId.ReactorCore,
        TowerId.StormBow,
        TowerId.TidePalm,
        TowerId.SunShrine,
    ],
    [RarityType.Legendary]: [
        TowerId.ElderTree,
        TowerId.AuroraDome,
    ],
}

export const towerCards: TowerCard[] = Object.values(RarityType).flatMap(rarity =>
    towersByRarity[rarity].map(towerId => ({ towerId, rarity, cost: rarityCosts[rarity] })));

export function getTowerCard(towerId: TowerId): TowerCard | undefined {
    return towerCards.find(card => card.towerId == towerId);
}
