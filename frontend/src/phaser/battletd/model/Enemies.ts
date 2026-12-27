import { Direction } from "@/phaser/battletd/model/Common";
import {
    DamageType,
    elementalDamageTypes,
    physicalDamageTypes,
    specialDamageTypes
} from "@/phaser/battletd/model/Damage";

export enum EnemyType {
    Orc1 = "Orc1",
    Orc2 = "Orc2",
    Orc3 = "Orc3",
    Orc4 = "Orc4",
    Demon1 = "Demon1",
    Demon2 = "Demon2",
    Demon3 = "Demon3",
    Elk = "Elk",
    Minotaur = "Minotaur",
    Skeleton = "Skeleton",
    Woolly = "Woolly",
    Yeti = "Yeti",

    // bosses
    GreenDragon = "GreenDragon",
    BlueDragon = "BlueDragon",
    RedDragon = "RedDragon",
    PurpleDragon = "PurpleDragon",
    BlackDragon = "BlackDragon",
}

export enum EnemyRank {
    Soldier = 0,
    Commander = 1,
    Leader = 2,
    Elite = 3,
    Boss = 4,
}

export enum EnemyTrait {
    Armored = "Armored",
    Shielded = "Shielded",
    Swift = "Swift",
}

export const traitDescriptions: { [key in EnemyTrait]: string } = {
    [EnemyTrait.Armored]: "Takes little damage from small hits. Burning ignores armor.",
    [EnemyTrait.Shielded]: "Blocks the first few hits, however big they are.",
    [EnemyTrait.Swift]: "Can't be slowed or rooted.",
}

export interface EnemyDefinition {
    readonly enemyType: EnemyType,
    readonly baseHp: number,
    readonly baseSpeed: number,
    readonly baseResistances: DamageType[],
    readonly baseWeaknesses: DamageType[],
    readonly rank: EnemyRank,
    readonly castleDamage: number,
    readonly trait?: EnemyTrait,
}

/** The first wave that each enemy can appear in. Bosses have rounds of their own, see bossesForWave(). */
export const enemyUnlockWaves: { [key in EnemyType]: number } = {
    [EnemyType.Skeleton]: 1,
    [EnemyType.Orc1]: 1,
    [EnemyType.Orc2]: 2,
    [EnemyType.Demon1]: 3,
    [EnemyType.Orc3]: 4,
    [EnemyType.Demon2]: 5,
    [EnemyType.Woolly]: 6,
    [EnemyType.Demon3]: 7,
    [EnemyType.Orc4]: 8,
    [EnemyType.Elk]: 9,
    [EnemyType.Yeti]: 10,
    [EnemyType.Minotaur]: 12,
    [EnemyType.GreenDragon]: Infinity,
    [EnemyType.BlueDragon]: Infinity,
    [EnemyType.RedDragon]: Infinity,
    [EnemyType.PurpleDragon]: Infinity,
    [EnemyType.BlackDragon]: Infinity,
}

/** How the walking frames are laid out in an enemy's spritesheet. */
export interface EnemySheet {
    /** Width and height of a frame. */
    readonly frameSize: number,
    readonly columns: number,
    /** Column where the walk cycle starts. */
    readonly walkStart: number,
    /** The direction that each row faces, from top to bottom. */
    readonly rows: Direction[],
}

const standardRows = [Direction.DOWN, Direction.UP, Direction.RIGHT, Direction.LEFT];
const standardSheet: EnemySheet = { frameSize: 16, columns: 5, walkStart: 1, rows: standardRows };

export function getEnemySheet(enemyType: EnemyType): EnemySheet {
    switch (enemyType) {
        case EnemyType.Elk:
            return { frameSize: 16, columns: 4, walkStart: 0, rows: standardRows };
        case EnemyType.Minotaur: // has no row facing left, so the right one is mirrored
            return { frameSize: 16, columns: 4, walkStart: 0, rows: [Direction.DOWN, Direction.UP, Direction.RIGHT] };
        case EnemyType.Woolly:
            return { frameSize: 16, columns: 4, walkStart: 0, rows: [Direction.RIGHT, Direction.LEFT, Direction.DOWN, Direction.UP] };
        case EnemyType.GreenDragon:
        case EnemyType.BlueDragon:
        case EnemyType.RedDragon:
        case EnemyType.PurpleDragon:
        case EnemyType.BlackDragon:
            return { frameSize: 32, columns: 4, walkStart: 0, rows: [Direction.DOWN, Direction.UP, Direction.LEFT, Direction.RIGHT] };
        default:
            return standardSheet;
    }
}

/** Before it is multiplied by the size of the wave, see bossHpMultiplier. */
const BOSS_BASE_HP = 130;

export const enemyDefinitions: { [key in EnemyType]: EnemyDefinition } = {
    [EnemyType.Orc1]: {
        enemyType: EnemyType.Orc1,
        baseHp: 200,
        baseSpeed: 50,
        baseResistances: [],
        baseWeaknesses: [ DamageType.Piercing ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
    },
    [EnemyType.Orc2]: {
        enemyType: EnemyType.Orc2,
        baseHp: 250,
        baseSpeed: 60,
        baseResistances: [ DamageType.Slashing ],
        baseWeaknesses: [ DamageType.Piercing ],
        rank: EnemyRank.Commander,
        castleDamage: 1,
    },
    [EnemyType.Orc3]: {
        enemyType: EnemyType.Orc3,
        baseHp: 300,
        baseSpeed: 75,
        baseResistances: [ ...physicalDamageTypes ],
        baseWeaknesses: [ ...elementalDamageTypes ],
        rank: EnemyRank.Leader,
        castleDamage: 1,
        trait: EnemyTrait.Armored,
    },
    [EnemyType.Orc4]: {
        enemyType: EnemyType.Orc4,
        baseHp: 500,
        baseSpeed: 40,
        baseResistances: [ ...elementalDamageTypes ],
        baseWeaknesses: [ DamageType.Piercing ],
        rank: EnemyRank.Elite,
        castleDamage: 1,
        trait: EnemyTrait.Armored,
    },
    [EnemyType.Demon1]: {
        enemyType: EnemyType.Demon1,
        baseHp: 220,
        baseSpeed: 45,
        baseResistances: [ DamageType.Flame ],
        baseWeaknesses: [ DamageType.Ice, DamageType.Slashing ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
    },
    [EnemyType.Demon2]: {
        enemyType: EnemyType.Demon2,
        baseHp: 240,
        baseSpeed: 60,
        baseResistances: [ DamageType.Flame, DamageType.Piercing ],
        baseWeaknesses: [ DamageType.Ice ],
        rank: EnemyRank.Commander,
        castleDamage: 1,
        trait: EnemyTrait.Shielded,
    },
    [EnemyType.Demon3]: {
        enemyType: EnemyType.Demon3,
        baseHp: 400,
        baseSpeed: 75,
        baseResistances: [ DamageType.Flame, ...physicalDamageTypes ],
        baseWeaknesses: [ DamageType.Ice ],
        rank: EnemyRank.Leader,
        castleDamage: 1,
        trait: EnemyTrait.Shielded,
    },
    [EnemyType.Elk]: {
        enemyType: EnemyType.Elk,
        baseHp: 800,
        baseSpeed: 25,
        baseResistances: [ ...physicalDamageTypes ],
        baseWeaknesses: [ ...elementalDamageTypes ],
        rank: EnemyRank.Leader,
        castleDamage: 2,
        trait: EnemyTrait.Swift,
    },
    [EnemyType.Minotaur]: {
        enemyType: EnemyType.Minotaur,
        baseHp: 600,
        baseSpeed: 40,
        baseResistances: [ ...physicalDamageTypes, ...elementalDamageTypes ],
        baseWeaknesses: [ ...specialDamageTypes ],
        rank: EnemyRank.Elite,
        castleDamage: 2,
        trait: EnemyTrait.Armored,
    },
    [EnemyType.Skeleton]: {
        enemyType: EnemyType.Skeleton,
        baseHp: 100,
        baseSpeed: 100,
        baseResistances: [ ],
        baseWeaknesses: [ ...physicalDamageTypes ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
        trait: EnemyTrait.Swift,
    },
    [EnemyType.Woolly]: {
        enemyType: EnemyType.Woolly,
        baseHp: 500,
        baseSpeed: 50,
        baseResistances: [ DamageType.Ice ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Leader,
        castleDamage: 1,
    },
    [EnemyType.Yeti]: {
        enemyType: EnemyType.Yeti,
        baseHp: 600,
        baseSpeed: 40,
        baseResistances: [ DamageType.Ice, DamageType.Water ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Elite,
        castleDamage: 2,
        trait: EnemyTrait.Shielded,
    },
    [EnemyType.GreenDragon]: {
        enemyType: EnemyType.GreenDragon,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.BlueDragon]: {
        enemyType: EnemyType.BlueDragon,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.RedDragon]: {
        enemyType: EnemyType.RedDragon,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.PurpleDragon]: {
        enemyType: EnemyType.PurpleDragon,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.BlackDragon]: {
        enemyType: EnemyType.BlackDragon,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
}

/**
 * --- BOSSES ---
 */

const WAVES_PER_BOSS = 5;

export interface BossDefinition {
    readonly name: string,
    readonly description: string,
    /** Heals this fraction of its health every second. */
    readonly regeneration?: number,
    /** Stops the towers around it every now and then. */
    readonly freezesTowers?: boolean,
    /** Speeds up once half of its health is gone. */
    readonly enrages?: boolean,
    /** Calls in some of these every now and then. */
    readonly summons?: EnemyType,
}

export const bossDefinitions: { [key in EnemyType]?: BossDefinition } = {
    [EnemyType.GreenDragon]: { name: "Moss Dragon", description: "Heals over time", regeneration: 0.01 },
    [EnemyType.BlueDragon]: { name: "Frost Dragon", description: "Freezes nearby towers", freezesTowers: true },
    [EnemyType.RedDragon]: { name: "Ember Dragon", description: "Speeds up when hurt", enrages: true },
    [EnemyType.PurpleDragon]: { name: "Brood Dragon", description: "Summons skeletons", summons: EnemyType.Skeleton },
    [EnemyType.BlackDragon]: {
        name: "Dread Dragon",
        description: "Freezes towers, summons demons",
        freezesTowers: true,
        summons: EnemyType.Demon1,
    },
}

/** Every fifth wave has a boss. Once all of them have been met, they start coming in pairs. */
export function bossesForWave(waveNumber: number): EnemyType[] {
    if (waveNumber == 0 || waveNumber % WAVES_PER_BOSS != 0) {
        return [];
    }
    const bosses = Object.keys(bossDefinitions) as EnemyType[];
    const index = waveNumber / WAVES_PER_BOSS - 1;
    const boss = bosses[index % bosses.length];
    return index < bosses.length ? [boss] : [boss, bosses[(index + 1) % bosses.length]];
}
