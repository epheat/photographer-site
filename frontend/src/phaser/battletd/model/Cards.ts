import { GameRules } from "@/phaser/battletd/model/GameRules";
import { SynergyId, towerDefinitions, TowerId } from "@/phaser/battletd/model/Towers";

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
        TowerId.MarketStall,
        TowerId.Beacon,
        TowerId.WheatField,
        TowerId.ScribesQuill,
        TowerId.TrainingTarget,
        TowerId.Signpost,
    ],
    [RarityType.Uncommon]: [
        TowerId.CompoundBow,
        TowerId.Catapult,
        TowerId.SpinyCactus,
        TowerId.IceCrystal,
        TowerId.SparkTotem,
        TowerId.LavaPot,
        TowerId.MoneyChanger,
        TowerId.WarBell,
        TowerId.StoneWell,
        TowerId.TollGate,
        TowerId.SpearTrap,
        TowerId.Campfire,
        TowerId.FortuneTeller,
    ],
    [RarityType.Rare]: [
        TowerId.TeslaCoil,
        TowerId.Flamethrower,
        TowerId.Ballista,
        TowerId.FrostBow,
        TowerId.SporePot,
        TowerId.SawLauncher,
        TowerId.Goldsmith,
        TowerId.Watchtower,
        TowerId.RuneStone,
        TowerId.Windmill,
        TowerId.Chapel,
        TowerId.BountyBoard,
    ],
    [RarityType.Epic]: [
        TowerId.ReactorCore,
        TowerId.StormBow,
        TowerId.TidePalm,
        TowerId.SunShrine,
        TowerId.GoldenIdol,
        TowerId.SteamBoiler,
        TowerId.SunkenChest,
        TowerId.MoonMirror,
        TowerId.WitchsCauldron,
        TowerId.FireArchers,
        TowerId.WarDrum,
    ],
    [RarityType.Legendary]: [
        TowerId.ElderTree,
        TowerId.AuroraDome,
        TowerId.GoldenPyramid,
        TowerId.Sanctum,
        TowerId.PowderKeg,
        TowerId.DragonNest,
        TowerId.SwordInTheStone,
    ],
}

export const towerCards: TowerCard[] = Object.values(RarityType).flatMap(rarity =>
    towersByRarity[rarity].map(towerId => ({ towerId, rarity, cost: rarityCosts[rarity] })));

export function getTowerCard(towerId: TowerId): TowerCard | undefined {
    return towerCards.find(card => card.towerId == towerId);
}

/** The synergies of a tower that are in this game. */
export function towerSynergies(towerId: TowerId, { synergies }: GameRules): SynergyId[] {
    return towerDefinitions[towerId].synergies.filter(synergy => synergies.includes(synergy));
}

/** The towers that the shop can offer. One of a tower's synergies being in the game is enough. */
export function availableCards(rules: GameRules, rarity: RarityType): TowerCard[] {
    return towerCards.filter(card => card.rarity == rarity && towerSynergies(card.towerId, rules).length > 0);
}

export function towerCost(towerId: TowerId, { modifiers }: GameRules): number {
    return Math.max(1, (getTowerCard(towerId)?.cost ?? 0) - modifiers.discount);
}
