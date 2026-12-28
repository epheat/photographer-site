import { GameState } from "@/phaser/battletd/model/GameState";
import { SynergyId } from "@/phaser/battletd/model/Towers";
import { playerProgress } from "@/phaser/battletd/model/PlayerLevel";

/** Permanent bonuses. Most of them ask for a certain build, see relicSynergies. The player picks one after every boss. relics.png has their icons in this order. */
export enum RelicId {
    CinderShells = "Cinder Shells",
    Spyglass = "Spyglass",
    MerchantsSeal = "Merchant's Seal",
    GoldenGoose = "Golden Goose",
    WarBanner = "War Banner",
    Warhammer = "Warhammer",
    PhoenixFeather = "Phoenix Feather",
    BottledStorm = "Bottled Storm",
    Hourglass = "Hourglass",
    HeadsmansAxe = "Headsman's Axe",
    TidalTrident = "Tidal Trident",
    ApprenticeBook = "Apprentice's Book",
    EchoCrystal = "Echo Crystal",
    LoneWolf = "Lone Wolf",
    Phalanx = "Phalanx",
    Prism = "Prism",
    EmberHeart = "Ember Heart",
    Heartwood = "Heartwood",
    TwinArrow = "Twin Arrow",
    FlakShells = "Flak Shells",
    Shatterstone = "Shatterstone",
    MidasCup = "Midas Cup",
    VigilCandle = "Vigil Candle",
    Whetstone = "Whetstone",
    ManaWell = "Mana Well",
    FallenCrown = "Fallen Crown",
}

export const RELIC_CHOICES = 3;

export const SPYGLASS_RANGE = 0.25;
export const SPYGLASS_DAMAGE = 0.5;
export const SEAL_FREE_REFRESHES = 2;
export const GOOSE_INCOME = 5;
export const BANNER_TOWERS = 3;
export const FEATHER_HEAL = 3;
export const STORM_JUMPS = 4;
export const HOURGLASS_SLOW = 1.5;
export const HOURGLASS_DURATION = 2;
export const AXE_THRESHOLD = 0.25;
export const TRIDENT_DAMAGE = 0.5;
export const BOOK_DAMAGE_PER_LEVEL = 0.04;
export const ECHO_CHANCE = 0.35;
export const WOLF_DAMAGE = 0.6;
export const PHALANX_DAMAGE = 0.08;
export const PHALANX_MAX_NEIGHBORS = 5;
export const PRISM_DAMAGE = 0.08;
export const HEART_BURN = 0.6;
export const HEARTWOOD_GROWTH = 0.04;
export const HEARTWOOD_MAX_ROUNDS = 30;
export const TWIN_ARROW_DAMAGE = 0.5;
export const FLAK_DAMAGE = 0.5;
export const SHATTER_DAMAGE = 0.15;
export const CUP_DAMAGE_PER_GOLD = 0.015;
export const CUP_MAX_GOLD = 50;
export const CANDLE_REACH = 1;
export const WHETSTONE_DAMAGE = 0.2;
export const WHETSTONE_MAX_ENEMIES = 5;
export const WELL_DISCOUNT = 0.4;
export const CROWN_DAMAGE = 0.5;

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

export const relicDescriptions: { [key in RelicId]: string } = {
    [RelicId.CinderShells]: "Blasts leave burning ground behind",
    [RelicId.Spyglass]: `Archery towers have ${percent(SPYGLASS_RANGE)} more range, and deal ${percent(SPYGLASS_DAMAGE)} more damage to enemies that are far away`,
    [RelicId.MerchantsSeal]: `The first ${SEAL_FREE_REFRESHES} refreshes of every round are free`,
    [RelicId.GoldenGoose]: `Clearing a wave pays ${GOOSE_INCOME} more gold`,
    [RelicId.WarBanner]: `Place ${BANNER_TOWERS} more towers`,
    [RelicId.Warhammer]: "Attacks go right through armor and shields",
    [RelicId.PhoenixFeather]: `The castle heals ${FEATHER_HEAL} after every round`,
    [RelicId.BottledStorm]: `Lightning jumps to ${STORM_JUMPS} more enemies`,
    [RelicId.Hourglass]: `Slows are ${percent(HOURGLASS_SLOW - 1)} stronger and last twice as long`,
    [RelicId.HeadsmansAxe]: `Hits finish off enemies below ${percent(AXE_THRESHOLD)} health, except bosses`,
    [RelicId.TidalTrident]: `Slowed enemies take ${percent(TRIDENT_DAMAGE)} more damage`,
    [RelicId.ApprenticeBook]: "Towers earn twice the experience, and every level makes them even stronger",
    [RelicId.EchoCrystal]: `Magic towers have a ${percent(ECHO_CHANCE)} chance to attack twice`,
    [RelicId.LoneWolf]: `Towers with no other tower within 2 tiles deal ${percent(WOLF_DAMAGE)} more damage`,
    [RelicId.Phalanx]: `Towers deal ${percent(PHALANX_DAMAGE)} more damage for each tower within 2 tiles, up to ${PHALANX_MAX_NEIGHBORS}`,
    [RelicId.Prism]: `Towers deal ${percent(PRISM_DAMAGE)} more damage for each active synergy`,
    [RelicId.EmberHeart]: `Fire towers burn enemies for ${percent(HEART_BURN)} extra damage`,
    [RelicId.Heartwood]: `Nature towers deal ${percent(HEARTWOOD_GROWTH)} more damage for each round they've stood, and grow for up to ${HEARTWOOD_MAX_ROUNDS} rounds`,
    [RelicId.TwinArrow]: `Archery towers shoot at a second enemy too, for ${percent(TWIN_ARROW_DAMAGE)} of the damage`,
    [RelicId.FlakShells]: `Artillery can hit flying enemies, and deals ${percent(FLAK_DAMAGE)} more damage to them`,
    [RelicId.Shatterstone]: `Slowed enemies shatter when they die, for ${percent(SHATTER_DAMAGE)} of their health to everything around them`,
    [RelicId.MidasCup]: `Trade towers deal 1.5% more damage for each gold you hold, up to ${CUP_MAX_GOLD} gold`,
    [RelicId.VigilCandle]: "Light towers reach 1 tile further",
    [RelicId.Whetstone]: `Piercing shots and saws deal ${percent(WHETSTONE_DAMAGE)} more damage for each enemy they have already hit, up to ${WHETSTONE_MAX_ENEMIES}`,
    [RelicId.ManaWell]: `The Magic spell takes ${percent(WELL_DISCOUNT)} fewer kills to charge`,
    [RelicId.FallenCrown]: `Towers deal ${percent(CROWN_DAMAGE)} more damage to bosses and raid leaders`,
}

/** The synergy that a relic is made for. It is only offered when that is in the game. The others go with any towers. */
export const relicSynergies: { [key in RelicId]?: SynergyId } = {
    [RelicId.CinderShells]: SynergyId.Artillery,
    [RelicId.FlakShells]: SynergyId.Artillery,
    [RelicId.Spyglass]: SynergyId.Archery,
    [RelicId.TwinArrow]: SynergyId.Archery,
    [RelicId.BottledStorm]: SynergyId.Magic,
    [RelicId.EchoCrystal]: SynergyId.Magic,
    [RelicId.ManaWell]: SynergyId.Magic,
    [RelicId.Hourglass]: SynergyId.Water,
    [RelicId.TidalTrident]: SynergyId.Water,
    [RelicId.Shatterstone]: SynergyId.Water,
    [RelicId.EmberHeart]: SynergyId.Fire,
    [RelicId.Heartwood]: SynergyId.Nature,
    [RelicId.MidasCup]: SynergyId.Trade,
    [RelicId.VigilCandle]: SynergyId.Light,
}

/** How many towers can stand on the map at once. */
export function towerLimit({ playerState: { xp, relics }, rules }: GameState): number {
    return playerProgress(xp).towerLimit + rules.modifiers.towerSlots + (relics.includes(RelicId.WarBanner) ? BANNER_TOWERS : 0);
}
