import { MapState } from "@/phaser/battletd/model/GameState";
import { SynergyId, towerDefinitions } from "@/phaser/battletd/model/Towers";

export interface SynergyTier {
    /** Different towers of this synergy that have to be on the map. */
    readonly count: number,
    /** Strength of the bonus, as a fraction. What it does depends on the synergy, see towerStats(). */
    readonly bonus: number,
}

export interface SynergyDefinition {
    readonly tiers: SynergyTier[],
    /** What it does for the towers that belong to it. */
    readonly describe: (percent: number) => string,
}

export const FOCUS_MAX_HITS = 10;
export const GROWTH_MAX_ROUNDS = 15;

export const synergyDefinitions: { [key in SynergyId]: SynergyDefinition } = {
    [SynergyId.Archery]: {
        tiers: [{ count: 2, bonus: 0.05 }, { count: 4, bonus: 0.1 }, { count: 6, bonus: 0.18 }],
        describe: percent => `Each hit on an enemy adds ${percent}% to the next ones, up to ${FOCUS_MAX_HITS} times`,
    },
    [SynergyId.Artillery]: {
        tiers: [{ count: 2, bonus: 0.3 }, { count: 4, bonus: 0.7 }, { count: 6, bonus: 1.2 }],
        describe: percent => `Direct hits deal ${percent}% more damage`,
    },
    [SynergyId.Fire]: {
        tiers: [{ count: 2, bonus: 0.3 }, { count: 3, bonus: 0.7 }, { count: 5, bonus: 1.4 }],
        describe: percent => `Hits burn for ${percent}% extra. Fire spreads when an enemy dies`,
    },
    [SynergyId.Magic]: {
        tiers: [{ count: 2, bonus: 0.25 }, { count: 4, bonus: 0.45 }, { count: 6, bonus: 0.7 }],
        describe: percent => `Kills charge a spell that takes ${percent}% of enemies' health`,
    },
    [SynergyId.Nature]: {
        tiers: [{ count: 2, bonus: 0.04 }, { count: 3, bonus: 0.07 }, { count: 5, bonus: 0.12 }],
        describe: percent => `Towers deal ${percent}% more for each round they've stood, up to ${GROWTH_MAX_ROUNDS}`,
    },
    [SynergyId.Water]: {
        tiers: [{ count: 2, bonus: 0.08 }, { count: 3, bonus: 0.14 }, { count: 5, bonus: 0.2 }],
        describe: percent => `Soaks enemies: they take ${percent}% more damage, and lightning gets twice that`,
    },
}

/** The bonus from every synergy, 0 for the ones that aren't active. */
export type SynergyBonuses = { readonly [key in SynergyId]: number };

export interface SynergyProgress {
    readonly count: number,
    readonly active?: SynergyTier,
    readonly next?: SynergyTier,
}

/** Copies of the same tower only count once. */
export function synergyProgress({ towers }: MapState, synergy: SynergyId): SynergyProgress {
    const uniqueTowers = new Set(Object.values(towers).map(tower => tower.towerId));
    const count = [...uniqueTowers].filter(towerId => towerDefinitions[towerId].synergies.includes(synergy)).length;
    const { tiers } = synergyDefinitions[synergy];
    return {
        count,
        active: tiers.filter(tier => tier.count <= count).pop(),
        next: tiers.find(tier => tier.count > count),
    };
}

export function synergyBonuses(mapState: MapState): SynergyBonuses {
    const bonus = (synergy: SynergyId) => synergyProgress(mapState, synergy).active?.bonus ?? 0;
    return {
        [SynergyId.Archery]: bonus(SynergyId.Archery),
        [SynergyId.Artillery]: bonus(SynergyId.Artillery),
        [SynergyId.Fire]: bonus(SynergyId.Fire),
        [SynergyId.Magic]: bonus(SynergyId.Magic),
        [SynergyId.Nature]: bonus(SynergyId.Nature),
        [SynergyId.Water]: bonus(SynergyId.Water),
    };
}
