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
    FireSkull = "FireSkull",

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
    BoneKing = "BoneKing",
    PumpkinKing = "PumpkinKing",
    ToadstoolKing = "ToadstoolKing",
    InfernalKnight = "InfernalKnight",
    MinotaurLord = "MinotaurLord",
    YetiKing = "YetiKing",
    DreadPirate = "DreadPirate",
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
        EnemyType.BoneKing,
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
            return { frameSize: 32, columns: 4, walkStart: 0, walkFrames: 4, rows: [Direction.DOWN, Direction.UP, Direction.LEFT, Direction.RIGHT] };
        case EnemyType.GreenSlimelet:
        case EnemyType.GreenSlime:
        case EnemyType.GreenSlimeKing:
        case EnemyType.BlueSlimelet:
        case EnemyType.BlueSlime:
        case EnemyType.BlueSlimeKing:
            return walkOnly(6);
        case EnemyType.Crab:
        case EnemyType.KingCrab:
            return walkOnly(3);
        case EnemyType.Turtle:
            return walkOnly(2);
        case EnemyType.Fish:
            return walkOnly(1);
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
            return standardSheet;
        case EnemyType.Bat:
        case EnemyType.FrostBat:
        case EnemyType.Bee:
        case EnemyType.WingedSerpent:
            return walkOnly(2, 16, leftFirstRows);
        case EnemyType.FireSkull: // looks the same from the front and from the sides
            return walkOnly(8, 28, [Direction.DOWN, Direction.UP]);
        case EnemyType.BoneKing:
        case EnemyType.PumpkinKing:
        case EnemyType.ToadstoolKing:
            return walkOnly(3, 48, leftFirstRows);
        case EnemyType.InfernalKnight:
            return walkOnly(3, 32, [Direction.UP, Direction.RIGHT, Direction.DOWN, Direction.LEFT]);
        default:
            return walkOnly(4);
    }
}

/** Before it is multiplied by the size of the wave, see bossHpMultiplier. */
const BOSS_BASE_HP = 115;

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
        trait: EnemyTrait.Armored,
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
        trait: EnemyTrait.Shielded,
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
    [EnemyType.FireSkull]: {
        enemyType: EnemyType.FireSkull,
        flying: true,
        baseHp: 220,
        baseSpeed: 62,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Commander,
        castleDamage: 1,
    },
    [EnemyType.BoneKing]: {
        enemyType: EnemyType.BoneKing,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.PumpkinKing]: {
        enemyType: EnemyType.PumpkinKing,
        baseHp: 0.9 * BOSS_BASE_HP,
        baseSpeed: 28,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.ToadstoolKing]: {
        enemyType: EnemyType.ToadstoolKing,
        baseHp: BOSS_BASE_HP,
        baseSpeed: 26,
        baseResistances: [ ],
        baseWeaknesses: [ ],
        rank: EnemyRank.Boss,
        castleDamage: 8,
    },
    [EnemyType.InfernalKnight]: {
        enemyType: EnemyType.InfernalKnight,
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
 * --- BOSSES ---
 */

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
    [EnemyType.TanDragon]: { name: "Dune Dragon", description: "Speeds up nearby enemies", hastens: true },
    [EnemyType.BronzeDragon]: { name: "Stone Dragon", description: "Armored" },
    [EnemyType.WhiteDragon]: { name: "Blizzard Dragon", description: "Shields nearby enemies", shieldsOthers: true },
    [EnemyType.BoneKing]: { name: "Bone King", description: "Summons skeletons", summons: EnemyType.Skeleton },
    [EnemyType.PumpkinKing]: { name: "Pumpkin King", description: "Speeds up when hurt", enrages: true },
    [EnemyType.ToadstoolKing]: { name: "Toadstool King", description: "Heals nearby enemies", healsOthers: true },
    [EnemyType.InfernalKnight]: { name: "Infernal Knight", description: "Armored, summons demons", summons: EnemyType.Demon1 },
    [EnemyType.MinotaurLord]: { name: "Minotaur Lord", description: "Charges ahead now and then", charges: true },
    [EnemyType.YetiKing]: { name: "Yeti King", description: "Freezes nearby towers", freezesTowers: true },
    [EnemyType.DreadPirate]: { name: "Dread Pirate", description: "Speeds up nearby enemies", hastens: true },
    [EnemyType.KingCrab]: { name: "King Crab", description: "Its shield keeps growing back", shell: 12 },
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
