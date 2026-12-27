import { GameState } from "@/phaser/battletd/model/GameState";
import { playerProgress } from "@/phaser/battletd/model/PlayerLevel";

/** Permanent bonuses. The player picks one after every boss. relics.png has their icons in this order. */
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
}

export const RELIC_CHOICES = 3;

export const SPYGLASS_RANGE = 0.25;
export const SPYGLASS_DAMAGE = 0.25;
export const SEAL_FREE_REFRESHES = 2;
export const BANNER_TOWERS = 3;
export const FEATHER_HEAL = 3;
export const STORM_JUMPS = 4;
export const HOURGLASS_FIRE_RATE = 0.2;
export const AXE_THRESHOLD = 0.25;
export const TRIDENT_DAMAGE = 0.5;
export const BOOK_DAMAGE_PER_LEVEL = 0.04;
export const ECHO_CHANCE = 0.2;
export const WOLF_DAMAGE = 0.6;
export const PHALANX_DAMAGE = 0.08;
export const PHALANX_MAX_NEIGHBORS = 5;
export const PRISM_DAMAGE = 0.08;

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

export const relicDescriptions: { [key in RelicId]: string } = {
    [RelicId.CinderShells]: "Blasts leave burning ground behind",
    [RelicId.Spyglass]: `Towers have ${percent(SPYGLASS_RANGE)} more range, and deal ${percent(SPYGLASS_DAMAGE)} more damage to enemies that are far away`,
    [RelicId.MerchantsSeal]: `The first ${SEAL_FREE_REFRESHES} refreshes of every round are free`,
    [RelicId.GoldenGoose]: "Clearing a wave pays twice as much gold",
    [RelicId.WarBanner]: `Place ${BANNER_TOWERS} more towers`,
    [RelicId.Warhammer]: "Attacks go right through armor and shields",
    [RelicId.PhoenixFeather]: `The castle heals ${FEATHER_HEAL} after every round`,
    [RelicId.BottledStorm]: `Lightning jumps to ${STORM_JUMPS} more enemies`,
    [RelicId.Hourglass]: `Towers attack ${percent(HOURGLASS_FIRE_RATE)} faster`,
    [RelicId.HeadsmansAxe]: `Hits finish off enemies below ${percent(AXE_THRESHOLD)} health, except bosses`,
    [RelicId.TidalTrident]: `Slowed enemies take ${percent(TRIDENT_DAMAGE)} more damage`,
    [RelicId.ApprenticeBook]: "Towers earn twice the experience, and every level makes them even stronger",
    [RelicId.EchoCrystal]: `Attacks have a ${percent(ECHO_CHANCE)} chance to repeat`,
    [RelicId.LoneWolf]: `Towers with no other tower within 2 tiles deal ${percent(WOLF_DAMAGE)} more damage`,
    [RelicId.Phalanx]: `Towers deal ${percent(PHALANX_DAMAGE)} more damage for each tower within 2 tiles, up to ${PHALANX_MAX_NEIGHBORS}`,
    [RelicId.Prism]: `Towers deal ${percent(PRISM_DAMAGE)} more damage for each active synergy`,
}

/** How many towers can stand on the map at once. */
export function towerLimit({ playerState: { xp, relics }, rules }: GameState): number {
    return playerProgress(xp).towerLimit + rules.modifiers.towerSlots + (relics.includes(RelicId.WarBanner) ? BANNER_TOWERS : 0);
}
