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
    readonly describe: (percent: number) => string,
}

export const synergyDefinitions: { [key in SynergyId]: SynergyDefinition } = {
    [SynergyId.Archery]: {
        tiers: [{ count: 2, bonus: 0.15 }, { count: 4, bonus: 0.4 }, { count: 6, bonus: 0.8 }],
        describe: percent => `+${percent}% fire rate`,
    },
    [SynergyId.Artillery]: {
        tiers: [{ count: 2, bonus: 0.2 }, { count: 4, bonus: 0.5 }, { count: 6, bonus: 1 }],
        describe: percent => `+${percent}% damage`,
    },
    [SynergyId.Fire]: {
        tiers: [{ count: 2, bonus: 0.25 }, { count: 3, bonus: 0.6 }, { count: 5, bonus: 1.2 }],
        describe: percent => `Hits burn for ${percent}% extra`,
    },
    [SynergyId.Magic]: {
        tiers: [{ count: 2, bonus: 0.15 }, { count: 4, bonus: 0.35 }, { count: 6, bonus: 0.7 }],
        describe: percent => `${percent}% chance to attack twice`,
    },
    [SynergyId.Nature]: {
        tiers: [{ count: 2, bonus: 0.06 }, { count: 3, bonus: 0.12 }, { count: 5, bonus: 0.25 }],
        describe: percent => `${percent}% chance to root`,
    },
    [SynergyId.Water]: {
        tiers: [{ count: 2, bonus: 0.1 }, { count: 3, bonus: 0.2 }, { count: 5, bonus: 0.35 }],
        describe: percent => `Slows ${percent}% more`,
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
