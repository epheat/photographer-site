import { GameState, TowerBuff, TowerInstance } from "@/phaser/battletd/model/GameState";
import { GameRules } from "@/phaser/battletd/model/GameRules";
import { EnemyRank } from "@/phaser/battletd/model/Enemies";
import { GROWTH_MAX_ROUNDS, SynergyBonuses, synergyBonuses } from "@/phaser/battletd/model/Synergies";
import {
    HEARTWOOD_GROWTH, HEARTWOOD_MAX_ROUNDS, AXE_THRESHOLD, BOOK_DAMAGE_PER_LEVEL, CROWN_DAMAGE, ECHO_CHANCE, FLAK_DAMAGE, CUP_DAMAGE_PER_GOLD, CUP_MAX_GOLD,
    HEART_BURN, HOURGLASS_DURATION, HOURGLASS_SLOW, CANDLE_REACH, PHALANX_DAMAGE, PHALANX_MAX_NEIGHBORS, PRISM_DAMAGE, TWIN_ARROW_DAMAGE, RelicId,
    SPYGLASS_DAMAGE, SPYGLASS_RANGE, STORM_JUMPS, TRIDENT_DAMAGE, WHETSTONE_DAMAGE, WOLF_DAMAGE
} from "@/phaser/battletd/model/Relics";
import { defaultModifiers, Modifiers } from "@/phaser/battletd/model/DailyRules";
import { TILE_SIZE } from "@/phaser/battletd/model/Common";
import { getTowerCard, RarityType, towerCost } from "@/phaser/battletd/model/Cards";
import { AttackTowerDefinition, Aura, AURA_REACH, isSupport, SlowEffect, Surge, SynergyId, towerDefinitions, TowerId } from "@/phaser/battletd/model/Towers";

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
    // what it kills outright doesn't depend on its damage, so it has to do that more often
    [TowerId.GoldenPyramid]: [{ damage: 1 }, { damage: 2.2, fireRate: 1.6 }, { damage: 6, fireRate: 2.7 }],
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
    [EnemyRank.RaidLeader]: 7,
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
 * --- SUPPORT TOWERS ---
 */

const AURA_BY_STARS = [1, 1.4, 2];
const INCOME_BY_STARS = [1, 3, 9];
const AURA_PER_LEVEL = 0.02;
/** They can't get any kills, so they earn experience by standing on the map. */
export const SUPPORT_XP_PER_ROUND = 12;

/** What a support tower does for each of the towers around it. */
export function auraOf(tower: TowerInstance, tile: string | undefined, gameState: GameState): Required<Aura> {
    const definition = towerDefinitions[tower.towerId];
    const { damage = 0, fireRate = 0, range = 0 } = isSupport(definition) ? definition.aura : {};
    const { modifiers } = gameState.rules;
    const strength = AURA_BY_STARS[tower.stars - 1]
        * (1 + AURA_PER_LEVEL * (levelForXp(tower.xp) - 1))
        * (tile != undefined && gameState.mapState.plots.includes(tile) ? modifiers.plotBonus : 1)
        * lightStrength(tower.towerId, gameState);
    return { damage: damage * strength, fireRate: fireRate * strength, range: range * strength };
}

/** Light makes everything stronger that its towers do for others. */
export function lightStrength(towerId: TowerId, gameState: GameState): number {
    return 1 + (towerDefinitions[towerId].synergies.includes(SynergyId.Light) ? synergyBonuses(gameState)[SynergyId.Light] : 0);
}

const rarityOrder = Object.values(RarityType);

/** The one with the most stars, then the highest rarity, then the oldest. Only counts towers that attack. */
export function strongestTower({ mapState }: GameState): TowerInstance | undefined {
    const rank = ({ towerId }: TowerInstance) => rarityOrder.indexOf(getTowerCard(towerId)!.rarity);
    return Object.values(mapState.towers)
        .filter(({ towerId }) => !isSupport(towerDefinitions[towerId]))
        .sort((a, b) => b.stars - a.stars || rank(b) - rank(a) || a.id - b.id)[0];
}

/** Extra damage for the strongest tower, from the best of the towers that grant that. */
export function championBonus(gameState: GameState): number {
    return Math.max(0, ...Object.values(gameState.mapState.towers).map(({ towerId, stars }) => {
        const definition = towerDefinitions[towerId];
        const bonus = isSupport(definition) ? definition.champion ?? 0 : 0;
        return bonus && bonus * AURA_BY_STARS[stars - 1] * lightStrength(towerId, gameState);
    }));
}

/** Chance for a tower in the shop to be one that the player owns. Only the best tower that helps with that counts. */
export function shopForesight({ mapState }: GameState): number {
    return Math.max(0, ...Object.values(mapState.towers)
        .map(({ towerId, stars }) => (towerDefinitions[towerId].foresight ?? 0) * AURA_BY_STARS[stars - 1]));
}

export function surgeOf({ towerId, stars }: TowerInstance): Surge | undefined {
    const definition = towerDefinitions[towerId];
    const surge = isSupport(definition) ? definition.surge : undefined;
    return surge && { ...surge, fireRate: surge.fireRate * AURA_BY_STARS[stars - 1] };
}

/** How many tiles support towers reach. */
function auraReach(relics: RelicId[]): number {
    return AURA_REACH + (relics.includes(RelicId.VigilCandle) ? CANDLE_REACH : 0);
}

/** Everything that the support towers around a tile add up to. Of several copies of a tower, only the best one counts. */
function aurasAround(gameState: GameState, tile: string): Required<Aura> {
    const best = new Map<TowerId, Required<Aura>>();
    const reach = auraReach(gameState.playerState.relics);
    Object.entries(gameState.mapState.towers).forEach(([other, tower]) => {
        if (!isSupport(towerDefinitions[tower.towerId]) || other == tile || tileDistance(other, tile) > reach) {
            return;
        }
        const aura = auraOf(tower, other, gameState);
        const current = best.get(tower.towerId) ?? noAura;
        best.set(tower.towerId, {
            damage: Math.max(aura.damage, current.damage),
            fireRate: Math.max(aura.fireRate, current.fireRate),
            range: Math.max(aura.range, current.range),
        });
    });
    return [...best.values()].reduce((total, aura) => ({
        damage: total.damage + aura.damage,
        fireRate: total.fireRate + aura.fireRate,
        range: total.range + aura.range,
    }), noAura);
}

const noAura: Required<Aura> = { damage: 0, fireRate: 0, range: 0 };

/** Gold that a tower pays after every round. */
export function incomeOf({ towerId, stars }: TowerInstance): number {
    const definition = towerDefinitions[towerId];
    return isSupport(definition) ? (definition.income ?? 0) * INCOME_BY_STARS[stars - 1] : 0;
}

/** Counting diagonal steps as one. */
function tileDistance(a: string, b: string): number {
    const [colA, rowA] = a.split(",").map(Number);
    const [colB, rowB] = b.split(",").map(Number);
    return Math.max(Math.abs(colA - colB), Math.abs(rowA - rowB));
}

/**
 * --- BUFFS --- from playing other towers, see OnPlay.ts
 */

/** Buffs that end at the same time become one, so that there are never many of them. */
export function mergeBuffs(buffs: TowerBuff[]): TowerBuff[] {
    return [...new Set(buffs.map(({ rounds }) => rounds))].map(rounds => ({
        ...sumBuffs(buffs.filter(buff => buff.rounds == rounds)),
        ...(rounds != undefined && { rounds }),
    }));
}

function sumBuffs(buffs: TowerBuff[]): Required<Aura> {
    return buffs.reduce<Required<Aura>>((total, { damage = 0, fireRate = 0, range = 0 }) => ({
        damage: total.damage + damage,
        fireRate: total.fireRate + fireRate,
        range: total.range + range,
    }), noAura);
}

export function totalBuff({ buffs = [] }: TowerInstance): Required<Aura> {
    return sumBuffs(buffs);
}

/** What is left of them after another battle. */
export function buffsAfterRound(buffs: TowerBuff[]): TowerBuff[] {
    return buffs
        .map(buff => buff.rounds == undefined ? buff : { ...buff, rounds: buff.rounds - 1 })
        .filter(({ rounds }) => rounds != 0);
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
    /** Gold for each enemy it kills, as a fraction. */
    readonly goldPerKill: number,
    readonly xpMultiplier: number,
    readonly hitsFlying: boolean,
    /** Extra damage to flying enemies. */
    readonly flyingBonus: number,
    /** Damage of the shot at a second enemy, compared to the first one. 0 if there is none. */
    readonly secondShot: number,
    /** Extra damage for each enemy that a piercing shot has already hit. */
    readonly pierceBonus: number,
    /** Extra damage to bosses and raid leaders. */
    readonly leaderBonus: number,
}

/** Everything around a tower that affects its stats. */
export interface TowerContext {
    readonly bonuses: SynergyBonuses,
    readonly relics: RelicId[],
    /** Towers within two tiles. */
    readonly neighbors: number,
    /** What the support towers around it add. */
    readonly aura: Required<Aura>,
    readonly modifiers: Modifiers,
    /** The ones that are in the game. */
    readonly synergies: SynergyId[],
    readonly gold: number,
    /** Extra damage for the strongest tower on the map, which has this id. */
    readonly champion?: { readonly id: number, readonly bonus: number },
}

const NEIGHBOR_DISTANCE = 2;

/** Artillery can only aim at the ground. On days without that synergy, its towers don't have this weakness either. */
export function hitsFlying(towerId: TowerId, synergies: SynergyId[] = Object.values(SynergyId)): boolean {
    return !(synergies.includes(SynergyId.Artillery) && towerDefinitions[towerId].synergies.includes(SynergyId.Artillery));
}

/** Without a tile, for a tower that isn't on the map, it counts as having no neighbors but doesn't count as alone. */
export function towerContext(gameState: GameState, tile?: string): TowerContext {
    const { mapState, playerState, rules } = gameState;
    const strongest = strongestTower(gameState);
    return {
        bonuses: synergyBonuses(gameState),
        relics: playerState.relics,
        neighbors: tile == undefined ? -1 : Object.keys(mapState.towers)
            .filter(other => other != tile && tileDistance(other, tile) <= NEIGHBOR_DISTANCE).length,
        aura: tile == undefined ? noAura : aurasAround(gameState, tile),
        modifiers: rules.modifiers,
        synergies: rules.synergies,
        gold: playerState.gold,
        champion: strongest && { id: strongest.id, bonus: championBonus(gameState) },
    };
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
    const { aura = noAura, modifiers = defaultModifiers } = context ?? {};
    // a support tower doesn't attack, so nothing but its reach matters
    const { projectile, reloadTime, range, minRange, leaderBonus = 0, goldPerKill = 0, burn = 0 }: Partial<AttackTowerDefinition> & { reloadTime: number, range: number }
        = isSupport(definition)
        ? { projectile: undefined, reloadTime: Infinity, range: (auraReach(context?.relics ?? []) + 0.5) * TILE_SIZE, minRange: 0 }
        : definition;
    const buffs = totalBuff(tower);
    const champion = context?.champion?.id == tower.id ? context.champion.bonus : 0;
    const upgrade = starUpgrade(tower);
    const plotBonus = boosted ? modifiers.plotBonus : 1;
    const belongsTo = (id: SynergyId) => definition.synergies.includes(id) && (context?.synergies.includes(id) ?? true);
    const synergy = (id: SynergyId) => belongsTo(id) ? context?.bonuses[id] ?? 0 : 0;
    const has = (relic: RelicId) => context?.relics.includes(relic) ?? false;
    /** For relics that only work for the towers of one synergy. */
    const hasFor = (relic: RelicId, id: SynergyId) => has(relic) && belongsTo(id);
    const spyglass = hasFor(RelicId.Spyglass, SynergyId.Archery);
    const heartwood = hasFor(RelicId.Heartwood, SynergyId.Nature);
    const flak = hasFor(RelicId.FlakShells, SynergyId.Artillery);
    const damagePerLevel = DAMAGE_PER_LEVEL + (has(RelicId.ApprenticeBook) ? BOOK_DAMAGE_PER_LEVEL : 0);
    const levelBonus = 1 + damagePerLevel * (levelForXp(tower.xp) - 1);
    const growth = 1 + (synergy(SynergyId.Nature) + (heartwood ? HEARTWOOD_GROWTH : 0))
        * Math.min(heartwood ? HEARTWOOD_MAX_ROUNDS : GROWTH_MAX_ROUNDS, tower.roundsSurvived);
    const wealth = 1 + (hasFor(RelicId.MidasCup, SynergyId.Trade)
        ? CUP_DAMAGE_PER_GOLD * Math.min(CUP_MAX_GOLD, context?.gold ?? 0)
        : 0);
    const slow = projectile?.slow;
    return {
        damage: (projectile?.impactDamage ?? 0) * upgrade.damage * levelBonus * plotBonus * growth * wealth
            * (1 + aura.damage) * (1 + buffs.damage) * (1 + champion) * modifiers.damage * (context ? relicDamage(context) : 1),
        reloadTime: reloadTime / (upgrade.fireRate ?? 1) / (1 + aura.fireRate) / (1 + buffs.fireRate),
        range: isSupport(definition) ? range : range * (upgrade.range ?? 1) * plotBonus
            * (1 + aura.range) * (1 + buffs.range) * modifiers.range * (spyglass ? 1 + SPYGLASS_RANGE : 1),
        minRange: minRange ?? 0,
        jumps: (projectile?.chain?.jumps ?? 0) + (upgrade.extraJumps ?? 0)
            + (projectile?.chain && has(RelicId.BottledStorm) ? STORM_JUMPS : 0),
        slow: slow && has(RelicId.Hourglass)
            ? { factor: slow.factor * HOURGLASS_SLOW, duration: slow.duration * HOURGLASS_DURATION }
            : slow,
        directBonus: synergy(SynergyId.Artillery),
        focusBonus: synergy(SynergyId.Archery),
        soak: synergy(SynergyId.Water),
        burn: burn + synergy(SynergyId.Fire) + (hasFor(RelicId.EmberHeart, SynergyId.Fire) ? HEART_BURN : 0),
        distantBonus: spyglass ? SPYGLASS_DAMAGE : 0,
        shotSpeed: spyglass ? 1 + 2 * SPYGLASS_RANGE : 1,
        slowedBonus: has(RelicId.TidalTrident) ? TRIDENT_DAMAGE : 0,
        doubleChance: hasFor(RelicId.EchoCrystal, SynergyId.Magic) ? ECHO_CHANCE : 0,
        executeBelow: has(RelicId.HeadsmansAxe) ? AXE_THRESHOLD : 0,
        piercesDefense: has(RelicId.Warhammer),
        leavesFire: has(RelicId.CinderShells),
        goldPerKill: goldPerKill + synergy(SynergyId.Trade),
        xpMultiplier: modifiers.towerXp * (has(RelicId.ApprenticeBook) ? 2 : 1),
        hitsFlying: flak || hitsFlying(tower.towerId, context?.synergies),
        flyingBonus: flak ? FLAK_DAMAGE : 0,
        secondShot: hasFor(RelicId.TwinArrow, SynergyId.Archery) ? TWIN_ARROW_DAMAGE : 0,
        pierceBonus: has(RelicId.Whetstone) ? WHETSTONE_DAMAGE : 0,
        leaderBonus: leaderBonus + (has(RelicId.FallenCrown) ? CROWN_DAMAGE : 0),
    };
}

/**
 * --- OWNED TOWERS ---
 */

const SELL_FRACTION = 0.75;

/** A bit less than what all of its copies cost, plus a bonus for the experience it has earned, and for having ripened. */
export function sellValue({ towerId, stars, xp, roundsSurvived }: TowerInstance, rules: GameRules): number {
    const paid = towerCost(towerId, rules) * COPIES_TO_COMBINE ** (stars - 1);
    return Math.max(1, Math.floor(paid * SELL_FRACTION)) + Math.floor((levelForXp(xp) - 1) / 2)
        + Math.floor((towerDefinitions[towerId].ripening ?? 0) * roundsSurvived);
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
