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
    Boar = "Boar",
    GreenSlimelet = "GreenSlimelet",
    GreenSlime = "GreenSlime",
    GreenSlimeKing = "GreenSlimeKing",
    BlueSlimelet = "BlueSlimelet",
    BlueSlime = "BlueSlime",
    BlueSlimeKing = "BlueSlimeKing",
    Viking = "Viking",
    Nomad = "Nomad",
    SkeletonGuard = "SkeletonGuard",
    Mercenary = "Mercenary",
    Necromancer = "Necromancer",
    Fish = "Fish",
    Pirate = "Pirate",
    Turtle = "Turtle",
    PirateGunner = "PirateGunner",
    Crab = "Crab",
    PirateCaptain = "PirateCaptain",
    Ninja = "Ninja",
    Ronin = "Ronin",
    GoblinBlade = "GoblinBlade",
    Samurai = "Samurai",
    GoblinChief = "GoblinChief",

    // flying
    Bat = "Bat",
    FrostBat = "FrostBat",
    Bee = "Bee",
    WingedSerpent = "WingedSerpent",

    // raid leaders
    ShieldBearer = "ShieldBearer",
    HornBlower = "HornBlower",
    Cleric = "Cleric",
    FrostMage = "FrostMage",
    Warder = "Warder",

    // bosses
    GreenDragon = "GreenDragon",
    BlueDragon = "BlueDragon",
    RedDragon = "RedDragon",
    PurpleDragon = "PurpleDragon",
    BlackDragon = "BlackDragon",
    TanDragon = "TanDragon",
    BronzeDragon = "BronzeDragon",
    WhiteDragon = "WhiteDragon",
    KingCrab = "KingCrab",
    LichKing = "LichKing",
    Shogun = "Shogun",
    OrcShaman = "OrcShaman",
    DemonLord = "DemonLord",
    MinotaurLord = "MinotaurLord",
    YetiKing = "YetiKing",
    DreadPirate = "DreadPirate",
}

export enum EnemyRank {
    Soldier = 0,
    Commander = 1,
    Leader = 2,
    Elite = 3,
    /** Leads a normal wave. A boss in small. */
    RaidLeader = 4,
    Boss = 5,
}

/** Whether this is a raid leader or a boss, rather than one of the many. */
export function isLeader(rank: EnemyRank): boolean {
    return rank >= EnemyRank.RaidLeader;
}

export enum EnemyTrait {
    Armored = "Armored",
    Shielded = "Shielded",
    Swift = "Swift",
    Leaping = "Leaping",
}

export const traitDescriptions: { [key in EnemyTrait]: string } = {
    [EnemyTrait.Armored]: "Takes little damage from small hits. Burning ignores armor.",
    [EnemyTrait.Shielded]: "Blocks the first few hits, however big they are.",
    [EnemyTrait.Swift]: "Can't be slowed or rooted.",
    [EnemyTrait.Leaping]: "Leaps once, to a later part of the path.",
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
    /** Artillery and anything that happens on the ground can't hurt it. */
    readonly flying?: boolean,
}

export const FLYING_DESCRIPTION = "Out of reach for artillery and burning ground.";

/** The enemies that can show up in a game. */
export interface Roster {
    /** The first wave that each enemy can appear in. */
    readonly unlockWaves: { readonly [key in EnemyType]?: number },
    /** In the order that they appear in. They have rounds of their own, see bossesForWave(). */
    readonly bosses: EnemyType[],
}

export const classicRoster: Roster = {
    unlockWaves: {
        [EnemyType.Skeleton]: 1,
        [EnemyType.Orc1]: 1,
        [EnemyType.Orc2]: 2,
        [EnemyType.Demon1]: 3,
        [EnemyType.Orc3]: 4,
        [EnemyType.Bat]: 4,
        [EnemyType.Demon2]: 5,
        [EnemyType.Woolly]: 6,
        [EnemyType.Demon3]: 7,
        [EnemyType.Orc4]: 8,
        [EnemyType.Elk]: 9,
        [EnemyType.WingedSerpent]: 9,
        [EnemyType.Yeti]: 10,
        [EnemyType.Minotaur]: 12,
    },
    bosses: [
        EnemyType.LichKing,
        EnemyType.GreenDragon,
        EnemyType.MinotaurLord,
        EnemyType.RedDragon,
        EnemyType.BlackDragon,
    ],
}

/** How the walking frames are laid out in an enemy's spritesheet. */
export interface EnemySheet {
    /** Width and height of a frame. */
    readonly frameSize: number,
    readonly columns: number,
    /** Column where the walk cycle starts. */
    readonly walkStart: number,
    /** Length of the walk cycle. */
    readonly walkFrames: number,
    /** The direction that each row faces, from top to bottom. */
    readonly rows: Direction[],
}

const standardRows = [Direction.DOWN, Direction.UP, Direction.RIGHT, Direction.LEFT];
const standardSheet: EnemySheet = { frameSize: 16, columns: 5, walkStart: 1, walkFrames: 4, rows: standardRows };

const leftBeforeRightRows = [Direction.DOWN, Direction.UP, Direction.LEFT, Direction.RIGHT];
const leftFirstRows = [Direction.DOWN, Direction.LEFT, Direction.RIGHT, Direction.UP];

/** A sheet with nothing but the walk cycle in it. */
function walkOnly(walkFrames: number, frameSize: number = 16, rows: Direction[] = standardRows): EnemySheet {
    return { frameSize, columns: walkFrames, walkStart: 0, walkFrames, rows };
}

export function getEnemySheet(enemyType: EnemyType): EnemySheet {
    switch (enemyType) {
        case EnemyType.Elk:
            return { frameSize: 16, columns: 4, walkStart: 0, walkFrames: 4, rows: standardRows };
        case EnemyType.Minotaur:
        case EnemyType.MinotaurLord: // has no row facing left, so the right one is mirrored
            return { frameSize: 16, columns: 4, walkStart: 0, walkFrames: 4, rows: [Direction.DOWN, Direction.UP, Direction.RIGHT] };
        case EnemyType.Woolly:
            return { frameSize: 16, columns: 4, walkStart: 0, walkFrames: 4, rows: [Direction.RIGHT, Direction.LEFT, Direction.DOWN, Direction.UP] };
        case EnemyType.GreenDragon:
        case EnemyType.BlueDragon:
        case EnemyType.RedDragon:
        case EnemyType.PurpleDragon:
        case EnemyType.BlackDragon:
        case EnemyType.TanDragon:
        case EnemyType.BronzeDragon:
        case EnemyType.WhiteDragon:
            return { frameSize: 32, columns: 4, walkStart: 0, walkFrames: 4, rows: leftBeforeRightRows };
        case EnemyType.GreenSlimelet:
        case EnemyType.GreenSlime:
        case EnemyType.GreenSlimeKing:
        case EnemyType.BlueSlimelet:
        case EnemyType.BlueSlime:
        case EnemyType.BlueSlimeKing:
            return walkOnly(6);
        case EnemyType.Crab:
        case EnemyType.KingCrab:
            return walkOnly(3, 16, [Direction.UP, Direction.DOWN, Direction.LEFT, Direction.RIGHT]);
        case EnemyType.Turtle:
            return walkOnly(2);
        case EnemyType.Fish:
            return walkOnly(1);
        case EnemyType.Viking:
        case EnemyType.Ronin:
        case EnemyType.HornBlower:
            return walkOnly(4, 16, leftBeforeRightRows);
        case EnemyType.Orc1:
        case EnemyType.Orc2:
        case EnemyType.Orc3:
        case EnemyType.Orc4:
        case EnemyType.Demon1:
        case EnemyType.Demon2:
        case EnemyType.Demon3:
        case EnemyType.Skeleton:
        case EnemyType.Yeti:
        case EnemyType.YetiKing:
        case EnemyType.OrcShaman:
        case EnemyType.DemonLord:
            return standardSheet;
        case EnemyType.Bat:
        case EnemyType.FrostBat:
        case EnemyType.Bee:
        case EnemyType.WingedSerpent:
            return walkOnly(2, 16, leftFirstRows);
        default:
            return walkOnly(4);
    }
}

/** Before it is multiplied by the size of the wave, see bossHpMultiplier. */
const BOSS_BASE_HP = 115;
/** The same goes for this one. */
const RAID_LEADER_BASE_HP = 24;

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
        trait: EnemyTrait.Leaping,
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
        flying: true,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.BlueDragon]: {
        enemyType: EnemyType.BlueDragon,
        flying: true,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.RedDragon]: {
        enemyType: EnemyType.RedDragon,
        flying: true,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.PurpleDragon]: {
        enemyType: EnemyType.PurpleDragon,
        flying: true,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.BlackDragon]: {
        enemyType: EnemyType.BlackDragon,
        flying: true,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.Boar]: {
        enemyType: EnemyType.Boar,
        baseHp: 130,
        baseSpeed: 95,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
        trait: EnemyTrait.Swift,
    },
    [EnemyType.GreenSlimelet]: {
        enemyType: EnemyType.GreenSlimelet,
        baseHp: 110,
        baseSpeed: 75,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
    },
    [EnemyType.GreenSlime]: {
        enemyType: EnemyType.GreenSlime,
        baseHp: 280,
        baseSpeed: 50,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Commander,
        castleDamage: 1,
        trait: EnemyTrait.Leaping,
    },
    [EnemyType.GreenSlimeKing]: {
        enemyType: EnemyType.GreenSlimeKing,
        baseHp: 800,
        baseSpeed: 32,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Elite,
        castleDamage: 2,
    },
    [EnemyType.BlueSlimelet]: {
        enemyType: EnemyType.BlueSlimelet,
        baseHp: 120,
        baseSpeed: 70,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
    },
    [EnemyType.BlueSlime]: {
        enemyType: EnemyType.BlueSlime,
        baseHp: 290,
        baseSpeed: 48,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Commander,
        castleDamage: 1,
        trait: EnemyTrait.Leaping,
    },
    [EnemyType.BlueSlimeKing]: {
        enemyType: EnemyType.BlueSlimeKing,
        baseHp: 800,
        baseSpeed: 32,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Elite,
        castleDamage: 2,
    },
    [EnemyType.Viking]: {
        enemyType: EnemyType.Viking,
        baseHp: 240,
        baseSpeed: 58,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Commander,
        castleDamage: 1,
        trait: EnemyTrait.Armored,
    },
    [EnemyType.Nomad]: {
        enemyType: EnemyType.Nomad,
        baseHp: 190,
        baseSpeed: 52,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
    },
    [EnemyType.SkeletonGuard]: {
        enemyType: EnemyType.SkeletonGuard,
        baseHp: 230,
        baseSpeed: 60,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Commander,
        castleDamage: 1,
        trait: EnemyTrait.Shielded,
    },
    [EnemyType.Mercenary]: {
        enemyType: EnemyType.Mercenary,
        baseHp: 380,
        baseSpeed: 65,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Leader,
        castleDamage: 1,
        trait: EnemyTrait.Leaping,
    },
    [EnemyType.Necromancer]: {
        enemyType: EnemyType.Necromancer,
        baseHp: 550,
        baseSpeed: 42,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Elite,
        castleDamage: 2,
        trait: EnemyTrait.Shielded,
    },
    [EnemyType.Fish]: {
        enemyType: EnemyType.Fish,
        baseHp: 90,
        baseSpeed: 100,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
        trait: EnemyTrait.Swift,
    },
    [EnemyType.Pirate]: {
        enemyType: EnemyType.Pirate,
        baseHp: 200,
        baseSpeed: 52,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
    },
    [EnemyType.Turtle]: {
        enemyType: EnemyType.Turtle,
        baseHp: 260,
        baseSpeed: 38,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Commander,
        castleDamage: 1,
        trait: EnemyTrait.Armored,
    },
    [EnemyType.PirateGunner]: {
        enemyType: EnemyType.PirateGunner,
        baseHp: 330,
        baseSpeed: 62,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Leader,
        castleDamage: 1,
        trait: EnemyTrait.Shielded,
    },
    [EnemyType.Crab]: {
        enemyType: EnemyType.Crab,
        baseHp: 420,
        baseSpeed: 48,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Leader,
        castleDamage: 1,
        trait: EnemyTrait.Armored,
    },
    [EnemyType.PirateCaptain]: {
        enemyType: EnemyType.PirateCaptain,
        baseHp: 650,
        baseSpeed: 42,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Elite,
        castleDamage: 2,
        trait: EnemyTrait.Leaping,
    },
    [EnemyType.Ninja]: {
        enemyType: EnemyType.Ninja,
        baseHp: 110,
        baseSpeed: 95,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
        trait: EnemyTrait.Swift,
    },
    [EnemyType.Ronin]: {
        enemyType: EnemyType.Ronin,
        baseHp: 230,
        baseSpeed: 55,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Commander,
        castleDamage: 1,
    },
    [EnemyType.GoblinBlade]: {
        enemyType: EnemyType.GoblinBlade,
        baseHp: 320,
        baseSpeed: 65,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Leader,
        castleDamage: 1,
        trait: EnemyTrait.Leaping,
    },
    [EnemyType.Samurai]: {
        enemyType: EnemyType.Samurai,
        baseHp: 380,
        baseSpeed: 55,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Leader,
        castleDamage: 1,
        trait: EnemyTrait.Armored,
    },
    [EnemyType.GoblinChief]: {
        enemyType: EnemyType.GoblinChief,
        baseHp: 620,
        baseSpeed: 42,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Elite,
        castleDamage: 2,
    },
    [EnemyType.TanDragon]: {
        enemyType: EnemyType.TanDragon,
        flying: true,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.BronzeDragon]: {
        enemyType: EnemyType.BronzeDragon,
        flying: true,
        baseHp: 0.8 * BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
        trait: EnemyTrait.Armored,
    },
    [EnemyType.WhiteDragon]: {
        enemyType: EnemyType.WhiteDragon,
        flying: true,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.KingCrab]: {
        enemyType: EnemyType.KingCrab,
        baseHp: 0.9 * BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
        trait: EnemyTrait.Shielded,
    },
    [EnemyType.Bat]: {
        enemyType: EnemyType.Bat,
        flying: true,
        baseHp: 120,
        baseSpeed: 75,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
    },
    [EnemyType.FrostBat]: {
        enemyType: EnemyType.FrostBat,
        flying: true,
        baseHp: 140,
        baseSpeed: 70,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
    },
    [EnemyType.Bee]: {
        enemyType: EnemyType.Bee,
        flying: true,
        baseHp: 100,
        baseSpeed: 85,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Soldier,
        castleDamage: 1,
    },
    [EnemyType.WingedSerpent]: {
        enemyType: EnemyType.WingedSerpent,
        flying: true,
        baseHp: 320,
        baseSpeed: 60,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Leader,
        castleDamage: 1,
    },
    [EnemyType.ShieldBearer]: {
        enemyType: EnemyType.ShieldBearer,
        baseHp: 1.25 * RAID_LEADER_BASE_HP,
        baseSpeed: 42,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.RaidLeader,
        castleDamage: 3,
    },
    [EnemyType.HornBlower]: {
        enemyType: EnemyType.HornBlower,
        baseHp: RAID_LEADER_BASE_HP,
        baseSpeed: 42,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.RaidLeader,
        castleDamage: 3,
    },
    [EnemyType.Cleric]: {
        enemyType: EnemyType.Cleric,
        baseHp: RAID_LEADER_BASE_HP,
        baseSpeed: 42,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.RaidLeader,
        castleDamage: 3,
    },
    [EnemyType.FrostMage]: {
        enemyType: EnemyType.FrostMage,
        baseHp: RAID_LEADER_BASE_HP,
        baseSpeed: 42,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.RaidLeader,
        castleDamage: 3,
    },
    [EnemyType.Warder]: {
        enemyType: EnemyType.Warder,
        baseHp: RAID_LEADER_BASE_HP,
        baseSpeed: 42,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.RaidLeader,
        castleDamage: 3,
    },
    [EnemyType.LichKing]: {
        enemyType: EnemyType.LichKing,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.Shogun]: {
        enemyType: EnemyType.Shogun,
        baseHp: 0.9 * BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.OrcShaman]: {
        enemyType: EnemyType.OrcShaman,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 26,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.DemonLord]: {
        enemyType: EnemyType.DemonLord,
        baseHp: 0.8 * BOSS_BASE_HP,
        baseSpeed: 30,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
        trait: EnemyTrait.Armored,
    },
    [EnemyType.MinotaurLord]: {
        enemyType: EnemyType.MinotaurLord,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.YetiKing]: {
        enemyType: EnemyType.YetiKing,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.DreadPirate]: {
        enemyType: EnemyType.DreadPirate,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
}

/**
 * --- BOSSES AND RAID LEADERS ---
 */

export interface LeaderDefinition {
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
    /** Speeds up the enemies around it every now and then. */
    readonly hastens?: boolean,
    /** Gives the enemies around it a shield every now and then. */
    readonly shieldsOthers?: boolean,
    /** Its shield grows back every now and then, and blocks this many hits. */
    readonly shell?: number,
    /** Storms ahead for a moment every now and then. */
    readonly charges?: boolean,
    /** Heals the enemies around it every now and then. */
    readonly healsOthers?: boolean,
    /** Piercing shots stop at it, so they don't reach whatever is behind it. */
    readonly stopsPiercing?: boolean,
}

export const bossDefinitions: { [key in EnemyType]?: LeaderDefinition } = {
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
    [EnemyType.TanDragon]: { name: "Dune Dragon", description: "Speeds up nearby enemies", hastens: true },
    [EnemyType.BronzeDragon]: { name: "Stone Dragon", description: "Armored" },
    [EnemyType.WhiteDragon]: { name: "Blizzard Dragon", description: "Shields nearby enemies", shieldsOthers: true },
    [EnemyType.LichKing]: { name: "Lich King", description: "Summons skeletons", summons: EnemyType.Skeleton },
    [EnemyType.Shogun]: { name: "Shogun", description: "Speeds up when hurt", enrages: true },
    [EnemyType.OrcShaman]: { name: "Orc Shaman", description: "Heals nearby enemies", healsOthers: true },
    [EnemyType.DemonLord]: { name: "Demon Lord", description: "Armored, summons demons", summons: EnemyType.Demon1 },
    [EnemyType.MinotaurLord]: { name: "Minotaur Lord", description: "Charges ahead now and then", charges: true },
    [EnemyType.YetiKing]: { name: "Yeti King", description: "Freezes nearby towers", freezesTowers: true },
    [EnemyType.DreadPirate]: { name: "Dread Pirate", description: "Speeds up nearby enemies", hastens: true },
    [EnemyType.KingCrab]: { name: "King Crab", description: "Its shield keeps growing back", shell: 12 },
}

export const raidLeaderDefinitions: { [key in EnemyType]?: LeaderDefinition } = {
    [EnemyType.ShieldBearer]: { name: "Shield Bearer", description: "Stops piercing shots", stopsPiercing: true },
    [EnemyType.HornBlower]: { name: "Horn Blower", description: "Speeds up nearby enemies", hastens: true },
    [EnemyType.Cleric]: { name: "Cleric", description: "Heals nearby enemies", healsOthers: true },
    [EnemyType.FrostMage]: { name: "Frost Mage", description: "Freezes the nearest tower", freezesTowers: true },
    [EnemyType.Warder]: { name: "Warder", description: "Shields nearby enemies", shieldsOthers: true },
}

/** How strong the abilities are that affect everything around a leader. */
export interface AbilityStrength {
    /** Milliseconds between two uses. */
    readonly interval: number,
    readonly radius: number,
    readonly freezeMillis: number,
    /** Only the nearest ones freeze. */
    readonly maxFrozenTowers: number,
    readonly haste: Haste,
    readonly shieldHits: number,
    /** Fraction of the full health. */
    readonly heal: number,
}

export interface Haste {
    readonly factor: number,
    readonly millis: number,
}

const bossStrength: AbilityStrength = {
    interval: 5000,
    radius: 110,
    freezeMillis: 2000,
    maxFrozenTowers: Infinity,
    haste: { factor: 1.7, millis: 3000 },
    shieldHits: 3,
    heal: 0.2,
};

const raidLeaderStrength: AbilityStrength = {
    interval: 5000,
    radius: 75,
    freezeMillis: 1500,
    maxFrozenTowers: 1,
    haste: { factor: 1.4, millis: 2500 },
    shieldHits: 1,
    heal: 0.1,
};

export function abilityStrength(rank: EnemyRank): AbilityStrength {
    return rank == EnemyRank.Boss ? bossStrength : raidLeaderStrength;
}

/** The first wave that each raid leader can appear in. */
export const raidLeaderUnlockWaves: { readonly [key in EnemyType]?: number } = {
    [EnemyType.ShieldBearer]: 4,
    [EnemyType.HornBlower]: 4,
    [EnemyType.Cleric]: 7,
    [EnemyType.FrostMage]: 9,
    [EnemyType.Warder]: 12,
}

const WAVES_PER_EXTRA_RAID_LEADER = 15;
const MAX_RAID_LEADERS = 3;

/** How many raid leaders a wave without a boss has, once they have started to appear. */
export function raidLeaderCount(waveNumber: number): number {
    return Math.min(MAX_RAID_LEADERS, 1 + Math.floor(waveNumber / WAVES_PER_EXTRA_RAID_LEADER));
}

/** Every so many waves there is a boss. Once all of them have been met, they start coming in pairs. */
export function bossesForWave(waveNumber: number, bosses: EnemyType[], wavesPerBoss: number): EnemyType[] {
    if (waveNumber == 0 || waveNumber % wavesPerBoss != 0) {
        return [];
    }
    const index = waveNumber / wavesPerBoss - 1;
    const boss = bosses[index % bosses.length];
    return index < bosses.length ? [boss] : [boss, bosses[(index + 1) % bosses.length]];
}
