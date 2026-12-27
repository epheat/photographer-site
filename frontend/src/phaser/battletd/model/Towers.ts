import {SpriteInfo} from "@/phaser/battletd/model/Common";

/**
 * --- IDENTIFIERS ---
 */

export enum TowerId {
    RustyCannon = "Rusty Cannon",
    BlastMortar = "Blast Mortar",
    PelletGun = "Pellet Gun",
    CompoundBow = "Compound Bow",
    Catapult = "Catapult",
    TeslaCoil = "Tesla Coil",
    Flamethrower = "Flamethrower",
    ReactorCore = "Reactor Core",
    HuntingBow = "Hunting Bow",
    LeafSlinger = "Leaf Slinger",
    WaterUrn = "Water Urn",
    EmberCandles = "Ember Candles",
    SpinyCactus = "Spiny Cactus",
    IceCrystal = "Ice Crystal",
    SparkTotem = "Spark Totem",
    Ballista = "Ballista",
    FrostBow = "Frost Bow",
    SporePot = "Spore Pot",
    StormBow = "Storm Bow",
    TidePalm = "Tide Palm",
    ElderTree = "Elder Tree",
    AuroraDome = "Aurora Dome",
    ArcaneCandles = "Arcane Candles",
    LavaPot = "Lava Pot",
    SunShrine = "Sun Shrine",
    MarketStall = "Market Stall",
    MoneyChanger = "Money Changer",
    Goldsmith = "Goldsmith",
    GoldenIdol = "Golden Idol",
    GoldenPyramid = "Golden Pyramid",
    Beacon = "Beacon",
    WarBell = "War Bell",
    Watchtower = "Watchtower",
    Sanctum = "Sanctum",
}

/** Towers that share a synergy strengthen each other, see Synergies.ts. */
export enum SynergyId {
    Archery = "Archery",
    Artillery = "Artillery",
    Fire = "Fire",
    Light = "Light",
    Magic = "Magic",
    Nature = "Nature",
    Trade = "Trade",
    Water = "Water",
}

export enum ProjectileType {
    Cannonball = "cannonball",
    Arrow = "arrow",
    Pellet = "pellet",
    Fire = "fire",
    Plasma = "plasma",
    Shell = "shell",
    Lightning = "lightning",
    Leaf = "leaf",
    Thorn = "thorn",
    Water = "water",
    Ice = "ice",
    Bolt = "bolt",
    Wave = "wave",
    Spore = "spore",
    Arcane = "arcane",
    Coin = "coin",
    MoltenGold = "molten-gold",
}

/**
 * --- PROJECTILES ---
 */

export interface TowerProjectile {
    readonly type: ProjectileType,
    readonly size: number,
    readonly speed: number,
    readonly impactDamage: number,
    readonly lifespan?: number,
    readonly drag?: number,
    readonly growth?: number,
    /** Lobbed projectiles only: everything within this many pixels of the landing point takes damage. */
    readonly splashRadius?: number,
    /** How lightning arcs onward from the first enemy hit. */
    readonly chain?: ChainEffect,
    /** Keep flying after a hit, damaging each enemy at most once. */
    readonly pierce?: boolean,
    /** Fires several projectiles at once, fanned out over this many degrees. */
    readonly volley?: { readonly count: number, readonly spread: number },
    /** Slows whatever it hits by a fraction of its speed, for a duration in milliseconds. */
    readonly slow?: SlowEffect,
    /** Chance to stop an enemy in its tracks for a moment. */
    readonly rootChance?: number,
}

export interface SlowEffect {
    readonly factor: number,
    readonly duration: number,
}

export interface ChainEffect {
    readonly jumps: number,
    readonly jumpRange: number,
    /** Damage multiplier applied on each successive jump. */
    readonly falloff: number,
}

export const projectileSpriteInfos: { [key in ProjectileType]: SpriteInfo } = {
    [ProjectileType.Cannonball]: { texture: 'bomb' },
    [ProjectileType.Arrow]: { texture: 'arrow', orientation: 'forward' },
    [ProjectileType.Pellet]: { texture: 'pellet' },
    [ProjectileType.Fire]: { texture: 'fire', animationKey: 'fireAnim' },
    [ProjectileType.Plasma]: { texture: 'blueFire', animationKey: 'blueFireAnim' },
    [ProjectileType.Shell]: { texture: 'bomb' },
    [ProjectileType.Lightning]: { texture: 'spark' },
    [ProjectileType.Leaf]: { texture: 'leaf', orientation: 'spin' },
    [ProjectileType.Thorn]: { texture: 'thorn', orientation: 'forward' },
    [ProjectileType.Water]: { texture: 'water' },
    [ProjectileType.Ice]: { texture: 'ice', orientation: 'forward' },
    [ProjectileType.Bolt]: { texture: 'bolt', orientation: 'forward' },
    [ProjectileType.Wave]: { texture: 'wave', orientation: 'forward' },
    [ProjectileType.Spore]: { texture: 'spore' },
    [ProjectileType.Arcane]: { texture: 'arcane' },
    [ProjectileType.Coin]: { texture: 'coin', orientation: 'spin' },
    [ProjectileType.MoltenGold]: { texture: 'molten-gold' },
}

/**
 * --- TOWERS ---
 */

/** How a support tower strengthens the towers around it, as fractions of their own stats. */
export interface Aura {
    readonly damage?: number,
    readonly fireRate?: number,
    readonly range?: number,
}

/** Support towers reach this many tiles in every direction, including diagonally. */
export const AURA_REACH = 2;

export interface TowerDefinitionBase {
    readonly towerId: TowerId,
    readonly description: string,
    readonly synergies: SynergyId[],
}

/** A tower that attacks. */
export interface AttackTowerDefinition extends TowerDefinitionBase {
    readonly reloadTime: number,
    readonly range: number,
    /** Enemies closer than this are out of reach. */
    readonly minRange?: number,
    readonly projectile: TowerProjectile,
}

/** A tower that doesn't attack, but makes others better at it. */
export interface SupportTowerDefinition extends TowerDefinitionBase {
    readonly aura: Aura,
    /** Gold that it pays after every round. */
    readonly income?: number,
}

export type TowerDefinition = AttackTowerDefinition | SupportTowerDefinition;

export function isSupport(definition: TowerDefinition): definition is SupportTowerDefinition {
    return "aura" in definition;
}

export interface TowerSpriteInfo extends SpriteInfo {
    readonly towerId: TowerId,
}

export const towerDefinitions: { [key in TowerId]: TowerDefinition } = {
    [TowerId.RustyCannon]: {
        towerId: TowerId.RustyCannon,
        description: "Cheap and reliable",
        synergies: [SynergyId.Artillery],
        reloadTime: 750,
        range: 120,
        projectile: {
            type: ProjectileType.Cannonball,
            size: 3,
            speed: 200,
            impactDamage: 25,
        },
    },
    [TowerId.BlastMortar]: {
        towerId: TowerId.BlastMortar,
        description: "Long range, small blast",
        synergies: [SynergyId.Artillery],
        reloadTime: 1200,
        range: 400,
        minRange: 60,
        projectile: {
            type: ProjectileType.Shell,
            size: 4,
            speed: 150,
            impactDamage: 50,
            splashRadius: 28,
        },
    },
    [TowerId.PelletGun]: {
        towerId: TowerId.PelletGun,
        description: "Very fast, light hits",
        synergies: [SynergyId.Artillery],
        reloadTime: 110,
        range: 150,
        projectile: {
            type: ProjectileType.Pellet,
            size: 3,
            speed: 380,
            impactDamage: 4,
        },
    },
    [TowerId.Catapult]: {
        towerId: TowerId.Catapult,
        description: "Slow, heavy blast",
        synergies: [SynergyId.Artillery],
        reloadTime: 2000,
        range: 400,
        minRange: 80,
        projectile: {
            type: ProjectileType.Shell,
            size: 7,
            speed: 100,
            impactDamage: 80,
            splashRadius: 44,
        },

    },
    [TowerId.CompoundBow]: {
        towerId: TowerId.CompoundBow,
        description: "Fast, long-range arrows",
        synergies: [SynergyId.Archery],
        reloadTime: 780,
        range: 260,
        projectile: {
            type: ProjectileType.Arrow,
            size: 3,
            speed: 410,
            impactDamage: 27,
        },

    },
    [TowerId.Flamethrower]: {
        towerId: TowerId.Flamethrower,
        description: "Burns at close range",
        synergies: [SynergyId.Fire],
        reloadTime: 40,
        range: 80,
        projectile: {
            type: ProjectileType.Fire,
            size: 4,
            speed: 100,
            impactDamage: 10,
            pierce: true,
            drag: 0.4,
            lifespan: 1200,
            growth: 2.5,
        },

    },
    [TowerId.ReactorCore]: {
        towerId: TowerId.ReactorCore,
        description: "Plasma pierces enemies",
        synergies: [SynergyId.Fire, SynergyId.Artillery],
        reloadTime: 2200,
        range: 600,
        projectile: {
            type: ProjectileType.Plasma,
            size: 8,
            speed: 200,
            impactDamage: 260,
            pierce: true,
        },

    },
    [TowerId.TeslaCoil]: {
        towerId: TowerId.TeslaCoil,
        description: "Lightning chains to 3 more",
        synergies: [SynergyId.Magic],
        reloadTime: 2600,
        range: 150,
        projectile: {
            type: ProjectileType.Lightning,
            size: 8,
            speed: 200,
            impactDamage: 130,
            chain: { jumps: 3, jumpRange: 70, falloff: 0.7 },
        },
    },
    [TowerId.HuntingBow]: {
        towerId: TowerId.HuntingBow,
        description: "Simple, steady arrows",
        synergies: [SynergyId.Archery],
        reloadTime: 800,
        range: 200,
        projectile: {
            type: ProjectileType.Arrow,
            size: 4,
            speed: 400,
            impactDamage: 20,
        },
    },
    [TowerId.LeafSlinger]: {
        towerId: TowerId.LeafSlinger,
        description: "Quick leaves that may root",
        synergies: [SynergyId.Nature],
        reloadTime: 350,
        range: 140,
        projectile: {
            type: ProjectileType.Leaf,
            size: 4,
            speed: 260,
            impactDamage: 12,
            rootChance: 0.08,
        },
    },
    [TowerId.WaterUrn]: {
        towerId: TowerId.WaterUrn,
        description: "Splashes slow enemies",
        synergies: [SynergyId.Water],
        reloadTime: 700,
        range: 150,
        projectile: {
            type: ProjectileType.Water,
            size: 4,
            speed: 240,
            impactDamage: 24,
            slow: { factor: 0.2, duration: 1000 },
        },
    },
    [TowerId.EmberCandles]: {
        towerId: TowerId.EmberCandles,
        description: "Spits small flames",
        synergies: [SynergyId.Fire],
        reloadTime: 450,
        range: 130,
        projectile: {
            type: ProjectileType.Fire,
            size: 4,
            speed: 220,
            impactDamage: 16,
        },
    },
    [TowerId.SpinyCactus]: {
        towerId: TowerId.SpinyCactus,
        description: "Spikes in all directions",
        synergies: [SynergyId.Nature],
        reloadTime: 1300,
        range: 110,
        projectile: {
            type: ProjectileType.Thorn,
            size: 4,
            speed: 300,
            impactDamage: 16,
            volley: { count: 8, spread: 360 },
        },
    },
    [TowerId.IceCrystal]: {
        towerId: TowerId.IceCrystal,
        description: "Ice shards slow a lot",
        synergies: [SynergyId.Water],
        reloadTime: 1100,
        range: 160,
        projectile: {
            type: ProjectileType.Ice,
            size: 4,
            speed: 300,
            impactDamage: 38,
            slow: { factor: 0.4, duration: 1500 },
        },
    },
    [TowerId.SparkTotem]: {
        towerId: TowerId.SparkTotem,
        description: "A short lightning zap",
        synergies: [SynergyId.Magic],
        reloadTime: 1500,
        range: 120,
        projectile: {
            type: ProjectileType.Lightning,
            size: 4,
            speed: 0,
            impactDamage: 52,
            chain: { jumps: 1, jumpRange: 60, falloff: 0.7 },
        },
    },
    [TowerId.Ballista]: {
        towerId: TowerId.Ballista,
        description: "Heavy bolts pierce",
        synergies: [SynergyId.Archery, SynergyId.Artillery],
        reloadTime: 1800,
        range: 280,
        projectile: {
            type: ProjectileType.Bolt,
            size: 6,
            speed: 500,
            impactDamage: 48,
            pierce: true,
        },
    },
    [TowerId.FrostBow]: {
        towerId: TowerId.FrostBow,
        description: "Icy arrows slow enemies",
        synergies: [SynergyId.Archery, SynergyId.Water],
        reloadTime: 700,
        range: 230,
        projectile: {
            type: ProjectileType.Ice,
            size: 4,
            speed: 420,
            impactDamage: 42,
            slow: { factor: 0.3, duration: 1200 },
        },
    },
    [TowerId.SporePot]: {
        towerId: TowerId.SporePot,
        description: "Lobs slowing spores",
        synergies: [SynergyId.Nature, SynergyId.Artillery],
        reloadTime: 1600,
        range: 260,
        minRange: 50,
        projectile: {
            type: ProjectileType.Spore,
            size: 5,
            speed: 160,
            impactDamage: 55,
            splashRadius: 34,
            slow: { factor: 0.25, duration: 2000 },
        },
    },
    [TowerId.StormBow]: {
        towerId: TowerId.StormBow,
        description: "Arrows burst into lightning",
        synergies: [SynergyId.Archery, SynergyId.Magic],
        reloadTime: 800,
        range: 260,
        projectile: {
            type: ProjectileType.Arrow,
            size: 4,
            speed: 480,
            impactDamage: 80,
            chain: { jumps: 3, jumpRange: 70, falloff: 0.6 },
        },
    },
    [TowerId.TidePalm]: {
        towerId: TowerId.TidePalm,
        description: "Waves pierce and slow",
        synergies: [SynergyId.Water, SynergyId.Nature],
        reloadTime: 2200,
        range: 220,
        projectile: {
            type: ProjectileType.Wave,
            size: 12,
            speed: 140,
            impactDamage: 80,
            pierce: true,
            slow: { factor: 0.45, duration: 1500 },
        },
    },
    [TowerId.ElderTree]: {
        towerId: TowerId.ElderTree,
        description: "A storm of piercing leaves",
        synergies: [SynergyId.Nature, SynergyId.Archery],
        reloadTime: 1100,
        range: 260,
        projectile: {
            type: ProjectileType.Leaf,
            size: 5,
            speed: 300,
            impactDamage: 30,
            pierce: true,
            volley: { count: 7, spread: 50 },
        },
    },
    [TowerId.AuroraDome]: {
        towerId: TowerId.AuroraDome,
        description: "Freezing chain lightning",
        synergies: [SynergyId.Magic, SynergyId.Water],
        reloadTime: 1300,
        range: 260,
        projectile: {
            type: ProjectileType.Lightning,
            size: 4,
            speed: 0,
            impactDamage: 90,
            chain: { jumps: 6, jumpRange: 80, falloff: 0.85 },
            slow: { factor: 0.35, duration: 1200 },
        },
    },
    [TowerId.ArcaneCandles]: {
        towerId: TowerId.ArcaneCandles,
        description: "Fires bolts of raw magic",
        synergies: [SynergyId.Magic],
        reloadTime: 500,
        range: 160,
        projectile: {
            type: ProjectileType.Arcane,
            size: 5,
            speed: 260,
            impactDamage: 18,
        },
    },
    [TowerId.LavaPot]: {
        towerId: TowerId.LavaPot,
        description: "Lobs bursts of lava",
        synergies: [SynergyId.Fire],
        reloadTime: 1500,
        range: 220,
        projectile: {
            type: ProjectileType.Shell,
            size: 4,
            speed: 150,
            impactDamage: 32,
            splashRadius: 36,
        },
    },
    [TowerId.SunShrine]: {
        towerId: TowerId.SunShrine,
        description: "Growing, piercing fireballs",
        synergies: [SynergyId.Fire, SynergyId.Magic],
        reloadTime: 1100,
        range: 240,
        projectile: {
            type: ProjectileType.Fire,
            size: 4,
            speed: 200,
            impactDamage: 36,
            growth: 3,
            pierce: true,
            volley: { count: 3, spread: 30 },
        },
    },
    [TowerId.MarketStall]: {
        towerId: TowerId.MarketStall,
        description: "Throws spare change",
        synergies: [SynergyId.Trade],
        reloadTime: 480,
        range: 150,
        projectile: {
            type: ProjectileType.Coin,
            size: 4,
            speed: 280,
            impactDamage: 13,
        },
    },
    [TowerId.MoneyChanger]: {
        towerId: TowerId.MoneyChanger,
        description: "Three coins at a time",
        synergies: [SynergyId.Trade],
        reloadTime: 850,
        range: 150,
        projectile: {
            type: ProjectileType.Coin,
            size: 4,
            speed: 300,
            impactDamage: 17,
            volley: { count: 3, spread: 24 },
        },
    },
    [TowerId.Goldsmith]: {
        towerId: TowerId.Goldsmith,
        description: "Lobs molten gold",
        synergies: [SynergyId.Trade, SynergyId.Fire],
        reloadTime: 1500,
        range: 220,
        projectile: {
            type: ProjectileType.MoltenGold,
            size: 5,
            speed: 170,
            impactDamage: 80,
            splashRadius: 36,
        },
    },
    [TowerId.GoldenIdol]: {
        towerId: TowerId.GoldenIdol,
        description: "Pays 2 gold a round",
        synergies: [SynergyId.Trade, SynergyId.Light],
        aura: { damage: 0.25 },
        income: 2,
    },
    [TowerId.GoldenPyramid]: {
        towerId: TowerId.GoldenPyramid,
        description: "Showers of piercing coins",
        synergies: [SynergyId.Trade, SynergyId.Artillery],
        reloadTime: 900,
        range: 260,
        projectile: {
            type: ProjectileType.Coin,
            size: 6,
            speed: 280,
            impactDamage: 26,
            pierce: true,
            volley: { count: 6, spread: 45 },
        },
    },
    [TowerId.Beacon]: {
        towerId: TowerId.Beacon,
        description: "Strengthens towers nearby",
        synergies: [SynergyId.Light],
        aura: { damage: 0.2 },
    },
    [TowerId.WarBell]: {
        towerId: TowerId.WarBell,
        description: "Speeds up towers nearby",
        synergies: [SynergyId.Light],
        aura: { fireRate: 0.25 },
    },
    [TowerId.Watchtower]: {
        towerId: TowerId.Watchtower,
        description: "Guides the towers nearby",
        synergies: [SynergyId.Light, SynergyId.Archery],
        aura: { range: 0.2, damage: 0.2 },
    },
    [TowerId.Sanctum]: {
        towerId: TowerId.Sanctum,
        description: "Blesses towers nearby",
        synergies: [SynergyId.Light, SynergyId.Magic],
        aura: { damage: 0.35, fireRate: 0.35 },
    },
}

export const towerSpriteInfos: { [key in TowerId]: SpriteInfo } = {
    [TowerId.RustyCannon]: { texture: 'buildings_sprites', frame: 526 },
    [TowerId.BlastMortar]: { texture: 'buildings_sprites', frame: 65 },
    [TowerId.PelletGun]: { texture: 'buildings_sprites', frame: 6 },
    [TowerId.Catapult]: { texture: 'buildings_sprites', frame: 1570 },
    [TowerId.CompoundBow]: { texture: 'buildings_sprites', frame: 1882 },
    [TowerId.Flamethrower]: { texture: 'buildings_sprites', frame: 614 },
    [TowerId.ReactorCore]: { texture: 'buildings_sprites', frame: 807 },
    [TowerId.TeslaCoil]: { texture: 'buildings_sprites', frame: 546 },
    [TowerId.HuntingBow]: { texture: 'buildings_sprites', frame: 1550 },
    [TowerId.LeafSlinger]: { texture: 'nature_sprites', frame: 583 },
    [TowerId.WaterUrn]: { texture: 'things_sprites', frame: 798 },
    [TowerId.EmberCandles]: { texture: 'things_sprites', frame: 885 },
    [TowerId.SpinyCactus]: { texture: 'nature_sprites', frame: 318 },
    [TowerId.IceCrystal]: { texture: 'nature_sprites', frame: 94 },
    [TowerId.SparkTotem]: { texture: 'buildings_sprites', frame: 743 },
    [TowerId.Ballista]: { texture: 'things_sprites', frame: 491 },
    [TowerId.FrostBow]: { texture: 'buildings_sprites', frame: 14 },
    [TowerId.SporePot]: { texture: 'things_sprites', frame: 830 },
    [TowerId.StormBow]: { texture: 'buildings_sprites', frame: 2574 },
    [TowerId.TidePalm]: { texture: 'nature_sprites', frame: 446 },
    [TowerId.ElderTree]: { texture: 'nature_sprites', frame: 401 },
    [TowerId.AuroraDome]: { texture: 'buildings_sprites', frame: 395 },
    [TowerId.ArcaneCandles]: { texture: 'things_sprites', frame: 949 },
    [TowerId.LavaPot]: { texture: 'things_sprites', frame: 926 },
    [TowerId.SunShrine]: { texture: 'buildings_sprites', frame: 2443 },
    [TowerId.MarketStall]: { texture: 'buildings_sprites', frame: 2388 },
    [TowerId.MoneyChanger]: { texture: 'buildings_sprites', frame: 342 },
    [TowerId.Goldsmith]: { texture: 'buildings_sprites', frame: 2390 },
    [TowerId.GoldenIdol]: { texture: 'buildings_sprites', frame: 754 },
    [TowerId.GoldenPyramid]: { texture: 'buildings_sprites', frame: 1921 },
    [TowerId.Beacon]: { texture: 'buildings_sprites', frame: 813 },
    [TowerId.WarBell]: { texture: 'buildings_sprites', frame: 749 },
    [TowerId.Watchtower]: { texture: 'buildings_sprites', frame: 1549 },
    [TowerId.Sanctum]: { texture: 'buildings_sprites', frame: 331 },
}
