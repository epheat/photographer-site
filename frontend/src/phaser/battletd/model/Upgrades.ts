import { GameState, TowerInstance } from "@/phaser/battletd/model/GameState";
import { EnemyRank } from "@/phaser/battletd/model/Enemies";
import { SynergyBonuses } from "@/phaser/battletd/model/Synergies";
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
    readonly jumps: number,
    readonly slow?: SlowEffect,
    /** Extra damage dealt over time, as a fraction of each hit. */
    readonly burn: number,
    /** Chance for a hit to stop an enemy in its tracks. */
    readonly rootChance: number,
    /** Chance for an attack to be followed by a second one right away. */
    readonly doubleChance: number,
}

const MAX_SLOW = 0.75;

export function towerStats(tower: TowerInstance, boosted: boolean = false, bonuses?: SynergyBonuses): TowerStats {
    const definition = towerDefinitions[tower.towerId];
    const upgrade = starUpgrade(tower);
    const plotBonus = boosted ? PLOT_BONUS : 1;
    const synergy = (id: SynergyId) => definition.synergies.includes(id) ? bonuses?.[id] ?? 0 : 0;
    const { slow } = definition.projectile;
    const levelBonus = 1 + DAMAGE_PER_LEVEL * (levelForXp(tower.xp) - 1);
    return {
        damage: definition.projectile.impactDamage * upgrade.damage * levelBonus * plotBonus
            * (1 + synergy(SynergyId.Artillery)),
        reloadTime: definition.reloadTime / (upgrade.fireRate ?? 1) / (1 + synergy(SynergyId.Archery)),
        range: definition.range * (upgrade.range ?? 1) * plotBonus,
        jumps: (definition.projectile.chain?.jumps ?? 0) + (upgrade.extraJumps ?? 0),
        slow: slow && { ...slow, factor: Math.min(MAX_SLOW, slow.factor + synergy(SynergyId.Water)) },
        burn: synergy(SynergyId.Fire),
        rootChance: synergy(SynergyId.Nature),
        doubleChance: synergy(SynergyId.Magic),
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

export type PurchaseResult = "pair" | "two-star" | "three-star";

/** What buying one more of a tower leads to, if it is anything special. */
export function purchaseResult(gameState: GameState, towerId: TowerId): PurchaseResult | undefined {
    const missing = (stars: number) => COPIES_TO_COMBINE - countCopies(gameState, towerId, stars);
    if (missing(1) == 1) {
        return missing(2) == 1 ? "three-star" : "two-star";
    }
    return missing(1) == 2 ? "pair" : undefined;
}

/** A purchase that completes a set can fit on a full bench, because the copies waiting there make room. */
export function hasBenchRoom(gameState: GameState, towerId: TowerId, benchSize: number): boolean {
    const { bench } = gameState.playerState;
    return bench.length < benchSize
        || (countCopies(gameState, towerId) == COPIES_TO_COMBINE - 1 && bench.some(tower => isCopy(tower, towerId, 1)));
}
