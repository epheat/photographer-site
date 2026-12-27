import { GameState, TowerInstance } from "@/phaser/battletd/model/GameState";
import { EnemyRank } from "@/phaser/battletd/model/Enemies";
import { GROWTH_MAX_ROUNDS, SynergyBonuses, synergyBonuses } from "@/phaser/battletd/model/Synergies";
import {
    AXE_THRESHOLD, BOOK_DAMAGE_PER_LEVEL, TRIDENT_DAMAGE, ECHO_CHANCE, HOURGLASS_FIRE_RATE, PHALANX_DAMAGE, PHALANX_MAX_NEIGHBORS, PRISM_DAMAGE,
    RelicId, SPYGLASS_DAMAGE, SPYGLASS_RANGE, STORM_JUMPS, WOLF_DAMAGE
} from "@/phaser/battletd/model/Relics";
import { getTowerCard } from "@/phaser/battletd/model/Cards";
import { PLOT_BONUS, SlowEffect, SynergyId, towerDefinitions, TowerId } from "@/phaser/battletd/model/Towers";

/**
 * --- STARS --- three of the same tower combine into one with an extra star
 */

export const COPIES_TO_COMBINE = 3;
export const MAX_STARS = 3;

/** How a tower's stats compare to its 1-star version. Anything left out doesn't change. */
export interface StarUpgrade {
    readonly damage: number,
    readonly fireRate?: number,
    readonly range?: number,
    readonly extraJumps?: number,
}

// A combined tower has to clearly beat the three (or nine) towers that went into it, even with room to place them all.
const defaultStarUpgrades: StarUpgrade[] = [{ damage: 1 }, { damage: 3.5 }, { damage: 16 }];

const starUpgrades: { [key in TowerId]?: StarUpgrade[] } = {
    [TowerId.PelletGun]: [{ damage: 1 }, { damage: 2, fireRate: 1.8 }, { damage: 6, fireRate: 2.7 }],
    [TowerId.CompoundBow]: [{ damage: 1 }, { damage: 2.4, fireRate: 1.5 }, { damage: 7, fireRate: 2.4 }],
    [TowerId.Flamethrower]: [{ damage: 1 }, { damage: 3.2, range: 1.25 }, { damage: 14, range: 1.6 }],
    [TowerId.TeslaCoil]: [{ damage: 1 }, { damage: 3, extraJumps: 2 }, { damage: 12, extraJumps: 5 }],
}

export function starUpgrade({ towerId, stars }: TowerInstance): StarUpgrade {
    return (starUpgrades[towerId] ?? defaultStarUpgrades)[stars - 1];
}

/**
 * --- LEVELS --- earned by landing killing blows
 */

export const MAX_LEVEL = 10;
const DAMAGE_PER_LEVEL = 0.08;
const XP_FACTOR = 4;

export const killXp: { [key in EnemyRank]: number } = {
    [EnemyRank.Soldier]: 1,
    [EnemyRank.Commander]: 2,
    [EnemyRank.Leader]: 3,
    [EnemyRank.Elite]: 5,
    [EnemyRank.Boss]: 10,
}

/** Total experience needed to reach a level: 0, 4, 16, 36, 64... */
export function xpForLevel(level: number): number {
    return XP_FACTOR * (level - 1) ** 2;
}

export function levelForXp(xp: number): number {
    return Math.min(MAX_LEVEL, Math.floor(Math.sqrt(xp / XP_FACTOR)) + 1);
}

/**
 * --- COMBINED STATS ---
 */

export interface TowerStats {
    readonly damage: number,
    readonly reloadTime: number,
    readonly range: number,
    readonly minRange: number,
    readonly jumps: number,
    readonly slow?: SlowEffect,
    /** Extra damage to the enemy that was aimed at, as opposed to the ones caught in a blast or behind it. */
    readonly directBonus: number,
    /** Extra damage for each earlier hit on the same enemy. */
    readonly focusBonus: number,
    /** Extra damage that enemies take after a hit, from any tower. */
    readonly soak: number,
    /** Extra damage dealt over time, as a fraction of each hit. */
    readonly burn: number,
    /** Extra damage to enemies in the outer half of its range. */
    readonly distantBonus: number,
    /** Speed of its shots, compared to normal. They have to be faster to hit anything from further away. */
    readonly shotSpeed: number,
    /** Extra damage to enemies that are slowed. */
    readonly slowedBonus: number,
    /** Chance for an attack to be followed by a second one right away. */
    readonly doubleChance: number,
    /** Enemies with a smaller fraction of their health left die right away. */
    readonly executeBelow: number,
    /** Whether armor and shields are no use against it. */
    readonly piercesDefense: boolean,
    readonly leavesFire: boolean,
    readonly xpMultiplier: number,
}

/** Everything around a tower that affects its stats. */
export interface TowerContext {
    readonly bonuses: SynergyBonuses,
    readonly relics: RelicId[],
    /** Towers within two tiles. */
    readonly neighbors: number,
}

const NEIGHBOR_DISTANCE = 2;

/** Without a tile, for a tower that isn't on the map, it counts as having no neighbors but doesn't count as alone. */
export function towerContext({ mapState, playerState }: GameState, tile?: string): TowerContext {
    const [col, row] = tile?.split(",").map(Number) ?? [];
    const neighbors = Object.keys(mapState.towers).filter(other => {
        const [otherCol, otherRow] = other.split(",").map(Number);
        return other != tile
            && Math.max(Math.abs(otherCol - col), Math.abs(otherRow - row)) <= NEIGHBOR_DISTANCE;
    }).length;
    return { bonuses: synergyBonuses(mapState), relics: playerState.relics, neighbors: tile ? neighbors : -1 };
}

function relicDamage({ relics, neighbors, bonuses }: TowerContext): number {
    const wolf = relics.includes(RelicId.LoneWolf) && neighbors == 0 ? WOLF_DAMAGE : 0;
    const phalanx = relics.includes(RelicId.Phalanx)
        ? PHALANX_DAMAGE * Math.max(0, Math.min(PHALANX_MAX_NEIGHBORS, neighbors))
        : 0;
    const activeSynergies = Object.values(bonuses).filter(bonus => bonus > 0).length;
    const prism = relics.includes(RelicId.Prism) ? PRISM_DAMAGE * activeSynergies : 0;
    return 1 + wolf + phalanx + prism;
}

export function towerStats(tower: TowerInstance, context?: TowerContext, boosted: boolean = false): TowerStats {
    const definition = towerDefinitions[tower.towerId];
    const { projectile } = definition;
    const upgrade = starUpgrade(tower);
    const plotBonus = boosted ? PLOT_BONUS : 1;
    const synergy = (id: SynergyId) => definition.synergies.includes(id) ? context?.bonuses[id] ?? 0 : 0;
    const has = (relic: RelicId) => context?.relics.includes(relic) ?? false;
    const damagePerLevel = DAMAGE_PER_LEVEL + (has(RelicId.ApprenticeBook) ? BOOK_DAMAGE_PER_LEVEL : 0);
    const levelBonus = 1 + damagePerLevel * (levelForXp(tower.xp) - 1);
    const growth = 1 + synergy(SynergyId.Nature) * Math.min(GROWTH_MAX_ROUNDS, tower.roundsSurvived);
    return {
        damage: projectile.impactDamage * upgrade.damage * levelBonus * plotBonus * growth
            * (context ? relicDamage(context) : 1),
        reloadTime: definition.reloadTime / (upgrade.fireRate ?? 1) / (has(RelicId.Hourglass) ? 1 + HOURGLASS_FIRE_RATE : 1),
        range: definition.range * (upgrade.range ?? 1) * plotBonus * (has(RelicId.Spyglass) ? 1 + SPYGLASS_RANGE : 1),
        minRange: definition.minRange ?? 0,
        jumps: (projectile.chain?.jumps ?? 0) + (upgrade.extraJumps ?? 0)
            + (projectile.chain && has(RelicId.BottledStorm) ? STORM_JUMPS : 0),
        slow: projectile.slow,
        directBonus: synergy(SynergyId.Artillery),
        focusBonus: synergy(SynergyId.Archery),
        soak: synergy(SynergyId.Water),
        burn: synergy(SynergyId.Fire),
        distantBonus: has(RelicId.Spyglass) ? SPYGLASS_DAMAGE : 0,
        shotSpeed: has(RelicId.Spyglass) ? 1 + 2 * SPYGLASS_RANGE : 1,
        slowedBonus: has(RelicId.TidalTrident) ? TRIDENT_DAMAGE : 0,
        doubleChance: has(RelicId.EchoCrystal) ? ECHO_CHANCE : 0,
        executeBelow: has(RelicId.HeadsmansAxe) ? AXE_THRESHOLD : 0,
        piercesDefense: has(RelicId.Warhammer),
        leavesFire: has(RelicId.CinderShells),
        xpMultiplier: has(RelicId.ApprenticeBook) ? 2 : 1,
    };
}

/**
 * --- OWNED TOWERS ---
 */

const SELL_FRACTION = 0.75;

/** A bit less than what all of its copies cost, plus a bonus for the experience it has earned. */
export function sellValue({ towerId, stars, xp }: TowerInstance): number {
    const paid = (getTowerCard(towerId)?.cost ?? 0) * COPIES_TO_COMBINE ** (stars - 1);
    return Math.max(1, Math.floor(paid * SELL_FRACTION)) + Math.floor((levelForXp(xp) - 1) / 2);
}

function isCopy(tower: TowerInstance, towerId: TowerId, stars: number): boolean {
    return tower.towerId == towerId && tower.stars == stars;
}

/** How many of a tower the player owns, on the bench and on the map together. */
export function countCopies({ playerState, mapState }: GameState, towerId: TowerId, stars: number = 1): number {
    return [...playerState.bench, ...Object.values(mapState.towers)]
        .filter(tower => isCopy(tower, towerId, stars))
        .length;
}

/** Every copy that went into the player's towers of this kind, so a 2-star tower counts as three. */
export function countOwned(gameState: GameState, towerId: TowerId): number {
    return [1, 2, 3].reduce((total, stars) =>
        total + countCopies(gameState, towerId, stars) * COPIES_TO_COMBINE ** (stars - 1), 0);
}

export type PurchaseResult = "two-star" | "three-star";

/** The star that buying one more of a tower would complete, if any. */
export function purchaseResult(gameState: GameState, towerId: TowerId): PurchaseResult | undefined {
    const missing = (stars: number) => COPIES_TO_COMBINE - countCopies(gameState, towerId, stars);
    if (missing(1) != 1) {
        return undefined;
    }
    return missing(2) == 1 ? "three-star" : "two-star";
}

/** A purchase that completes a set can fit on a full bench, because the copies waiting there make room. */
export function hasBenchRoom(gameState: GameState, towerId: TowerId, benchSize: number): boolean {
    const { bench } = gameState.playerState;
    return bench.length < benchSize
        || (countCopies(gameState, towerId) == COPIES_TO_COMBINE - 1 && bench.some(tower => isCopy(tower, towerId, 1)));
}
