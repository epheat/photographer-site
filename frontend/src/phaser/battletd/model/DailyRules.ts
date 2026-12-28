import { enemyDefinitions, EnemyRank, EnemyTrait, EnemyType } from "@/phaser/battletd/model/Enemies";

/** Numbers that the rules of a day can change. */
export interface Modifiers {
    /** Added to the number of towers that a level allows. */
    readonly towerSlots: number,
    /** These multiply a stat of every tower. */
    readonly damage: number,
    readonly range: number,
    readonly towerXp: number,
    readonly plotBonus: number,
    /** Added to what clearing a wave pays. */
    readonly income: number,
    /** How much banked gold earns 1 gold of interest. */
    readonly goldPerInterest: number,
    /** How much more each refresh costs than the one before it. */
    readonly refreshRaise: number,
    /** Taken off the price of every tower. */
    readonly discount: number,
    readonly waveSize: number,
    readonly enemyHp: number,
    /** Each wave's enemies have this many times the health of the ones before. */
    readonly enemyHpGrowth: number,
    readonly wavesPerBoss: number,
    /** A trait for the weaker enemies that don't have one of their own. */
    readonly weakEnemyTrait?: EnemyTrait,
    readonly startsWithRelic: boolean,
    /** Whether towers on the map can go to another tile between waves. */
    readonly movableTowers: boolean,
}

export const defaultModifiers: Modifiers = {
    towerSlots: 0,
    damage: 1,
    range: 1,
    towerXp: 1,
    plotBonus: 1.15,
    income: 0,
    goldPerInterest: 10,
    refreshRaise: 1,
    discount: 0,
    waveSize: 1,
    enemyHp: 1,
    enemyHpGrowth: 1.13,
    wavesPerBoss: 5,
    startsWithRelic: false,
    movableTowers: true,
};

/** The generated maps are smaller than the classic one, so towers reach more of the path. Tougher enemies make up for it. */
const dailyModifiers: Modifiers = { ...defaultModifiers, enemyHpGrowth: 1.16 };

export enum DailyRuleId {
    FullHouse = "Full house",
    ChosenFew = "Chosen few",
    Fog = "Fog",
    ClearSkies = "Clear skies",
    PrimeSpots = "Prime spots",
    Veterans = "Veterans",
    SetInStone = "Set in stone",
    WindowShopping = "Window shopping",
    Bankers = "Bankers",
    PayDay = "Payday",
    Sale = "Sale",
    Horde = "Horde",
    Giants = "Giants",
    IronRanks = "Iron ranks",
    Bubbles = "Bubbles",
    Stampede = "Stampede",
    DragonSeason = "Dragon season",
    Heirloom = "Heirloom",
}

/** Two rules of the same kind are never active on the same day. */
export type DailyRuleKind = "slots" | "range" | "plots" | "shop" | "gold" | "waves" | "traits" | "relics" | "moving";

export interface DailyRule {
    readonly description: string,
    readonly kind: DailyRuleKind,
    readonly changes: Partial<Modifiers>,
    /** The first day that can have this rule. A new rule would change the challenges of all the days before it otherwise. */
    readonly since?: string,
}

export const dailyRules: { [key in DailyRuleId]: DailyRule } = {
    [DailyRuleId.FullHouse]: {
        description: "3 more towers allowed, but they deal 15% less damage",
        kind: "slots",
        changes: { towerSlots: 3, damage: 0.85 },
    },
    [DailyRuleId.ChosenFew]: {
        description: "1 fewer tower allowed, but they deal 30% more damage",
        kind: "slots",
        changes: { towerSlots: -1, damage: 1.3 },
    },
    [DailyRuleId.Fog]: {
        description: "Towers have 25% less range, but earn twice the experience",
        kind: "range",
        changes: { range: 0.75, towerXp: 2 },
    },
    [DailyRuleId.ClearSkies]: {
        description: "Towers have 30% more range",
        kind: "range",
        changes: { range: 1.3 },
    },
    [DailyRuleId.PrimeSpots]: {
        description: "Marked plots give 50% more damage and range",
        kind: "plots",
        changes: { plotBonus: 1.5 },
    },
    [DailyRuleId.Veterans]: {
        description: "Towers earn three times the experience",
        kind: "range",
        changes: { towerXp: 3 },
    },
    [DailyRuleId.WindowShopping]: {
        description: "Refreshing the shop always costs 1",
        kind: "shop",
        changes: { refreshRaise: 0 },
    },
    [DailyRuleId.Bankers]: {
        description: "Interest is 1 for every 5 gold you keep",
        kind: "gold",
        changes: { goldPerInterest: 5 },
    },
    [DailyRuleId.PayDay]: {
        description: "Waves pay 4 more gold, but there is no interest",
        kind: "gold",
        changes: { income: 4, goldPerInterest: Infinity },
    },
    [DailyRuleId.Sale]: {
        description: "Every tower costs 1 gold less",
        kind: "shop",
        changes: { discount: 1 },
    },
    [DailyRuleId.Horde]: {
        description: "50% more enemies, with a third less health",
        kind: "waves",
        changes: { waveSize: 1.5, enemyHp: 0.67 },
    },
    [DailyRuleId.Giants]: {
        description: "Half as many enemies, with twice the health",
        kind: "waves",
        changes: { waveSize: 0.5, enemyHp: 2 },
    },
    [DailyRuleId.IronRanks]: {
        description: "The weaker enemies are armored too",
        kind: "traits",
        changes: { weakEnemyTrait: EnemyTrait.Armored },
    },
    [DailyRuleId.Bubbles]: {
        description: "The weaker enemies are shielded too",
        kind: "traits",
        changes: { weakEnemyTrait: EnemyTrait.Shielded },
    },
    [DailyRuleId.Stampede]: {
        description: "The weaker enemies are swift too",
        kind: "traits",
        changes: { weakEnemyTrait: EnemyTrait.Swift },
    },
    [DailyRuleId.DragonSeason]: {
        description: "A boss every 4 waves, and a relic with it",
        kind: "relics",
        changes: { wavesPerBoss: 4 },
    },
    [DailyRuleId.Heirloom]: {
        description: "Pick a relic before the first wave",
        kind: "relics",
        changes: { startsWithRelic: true },
    },
    [DailyRuleId.SetInStone]: {
        description: "Towers can't be moved once they are on the map",
        kind: "moving",
        changes: { movableTowers: false },
        since: "2026-12-30",
    },
}

/** Rules of different kinds never change the same number, so there is nothing to add up. */
export function combineRules(rules: DailyRuleId[]): Modifiers {
    return rules.reduce((combined, id) => ({ ...combined, ...dailyRules[id].changes }), dailyModifiers);
}

export function enemyTrait(enemyType: EnemyType, { weakEnemyTrait }: Modifiers): EnemyTrait | undefined {
    const { trait, rank } = enemyDefinitions[enemyType];
    return trait ?? (rank <= EnemyRank.Commander ? weakEnemyTrait : undefined);
}
