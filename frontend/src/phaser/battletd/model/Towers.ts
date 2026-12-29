import {SpriteInfo} from "@/phaser/battletd/model/Common";

/**
 * --- IDENTIFIERS ---
 */

/** towers.png has their sprites in this order. */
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
    SawLauncher = "Saw Launcher",
    PowderKeg = "Powder Keg",
    DragonNest = "Dragon Nest",
    WheatField = "Wheat Field",
    ScribesQuill = "Scribe's Quill",
    TrainingTarget = "Training Target",
    Signpost = "Signpost",
    StoneWell = "Stone Well",
    TollGate = "Toll Gate",
    SpearTrap = "Spear Trap",
    Campfire = "Campfire",
    FortuneTeller = "Fortune Teller",
    RuneStone = "Rune Stone",
    Windmill = "Windmill",
    Chapel = "Chapel",
    BountyBoard = "Bounty Board",
    SteamBoiler = "Steam Boiler",
    SunkenChest = "Sunken Chest",
    MoonMirror = "Moon Mirror",
    WitchsCauldron = "Witch's Cauldron",
    FireArchers = "Fire Archers",
    WarDrum = "War Drum",
    SwordInTheStone = "Sword in the Stone",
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
    Saw = "saw",
    Mine = "mine",
    Steam = "steam",
}

/** What a legendary tower does instead of shooting, see gameobjects/abilities. */
export enum AbilityId {
    /** Lightning strikes every enemy on the map. */
    Storm = "storm",
    /** Mines on the path, which stay there until something steps on them. */
    Mines = "mines",
    /** Walking trees that hold enemies up. */
    Treants = "treants",
    /** A dragon that goes after the strongest enemy. */
    Dragon = "dragon",
    /** Turns the strongest enemy into gold. */
    GoldenCurse = "golden-curse",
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
    /** Everything within this many pixels of the impact takes damage. Not for piercing or chaining projectiles. */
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
    /** Chance to throw an enemy into the air, where it can't go anywhere. */
    readonly tossChance?: number,
    /** Stays over the path for its whole lifespan, and hurts whatever is inside of it again after this many milliseconds. */
    readonly hoverTick?: number,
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
    [ProjectileType.Saw]: { texture: 'saw', orientation: 'spin' },
    [ProjectileType.Mine]: { texture: 'mine' },
    [ProjectileType.Steam]: { texture: 'steam' },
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
    /** For a tower with an onPlay, the card in the shop shows that instead. */
    readonly description: string,
    /** For an ability that takes more than a few words to explain. */
    readonly details?: string,
    readonly synergies: SynergyId[],
    /** Happens once, when the player puts the tower on the map. */
    readonly onPlay?: OnPlay,
    /** Sells for 1 more gold every few rounds, until it is ripe. */
    readonly ripening?: { readonly roundsPerGold: number, readonly maxGold: number },
    /** Chance for each tower in the shop to be one that the player already owns, on top of the normal one. */
    readonly foresight?: number,
}

/** A lasting gift to other towers. Its numbers are fractions, and get higher with the stars of the tower that gives it. */
export interface OnPlay {
    /** A random tower on the map, if left out. */
    readonly target?: {
        /** Only towers of this synergy. */
        readonly synergy?: SynergyId,
        /** All of them get it, instead of a random one. */
        readonly all?: boolean,
    },
    readonly damage?: number,
    readonly fireRate?: number,
    readonly range?: number,
    /** How many battles the numbers above last for. Forever, if left out. */
    readonly rounds?: number,
    /** Counts as this many extra rounds on the map. */
    readonly growth?: number,
    /** Puts this many copies of a random tower from the bench on the bench. Doesn't do anything for a target. */
    readonly copies?: number,
}

/** A tower that attacks. */
export interface AttackTowerDefinition extends TowerDefinitionBase {
    readonly reloadTime: number,
    /** Infinity for the whole map. */
    readonly range: number,
    /** Enemies closer than this are out of reach. */
    readonly minRange?: number,
    readonly projectile: TowerProjectile,
    /** Used instead of firing the projectile, which then only describes the hits. */
    readonly ability?: AbilityId,
    /** Extra damage to bosses and raid leaders, as a fraction. */
    readonly leaderBonus?: number,
    /** Gold for each enemy it kills, as a fraction. */
    readonly goldPerKill?: number,
    /** Extra damage dealt over time, as a fraction of each hit. */
    readonly burn?: number,
}

/** A tower that doesn't attack, but makes others better at it. */
export interface SupportTowerDefinition extends TowerDefinitionBase {
    readonly aura: Aura,
    /** Gold that it pays after every round. */
    readonly income?: number,
    readonly surge?: Surge,
    /** Extra damage for the strongest tower on the map, as a fraction. */
    readonly champion?: number,
}

/** Every now and then, all towers on the map attack faster for a moment. */
export interface Surge {
    readonly interval: number,
    readonly duration: number,
    /** Extra fire rate, as a fraction. */
    readonly fireRate: number,
}

export type TowerDefinition = AttackTowerDefinition | SupportTowerDefinition;

export function isSupport(definition: TowerDefinition): definition is SupportTowerDefinition {
    return "aura" in definition;
}

export const towerDefinitions: { [key in TowerId]: TowerDefinition } = {
    [TowerId.RustyCannon]: {
        towerId: TowerId.RustyCannon,
        description: "Cheap and reliable",
        synergies: [SynergyId.Artillery],
        reloadTime: 750,
        range: 90,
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
        range: 170,
        minRange: 50,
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
        range: 100,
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
        range: 180,
        minRange: 60,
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
        range: 150,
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
        range: 70,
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
        range: 220,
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
        range: 105,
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
        range: 125,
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
        range: 95,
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
        range: 100,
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
        range: 95,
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
        range: 85,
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
        description: "Ice shards shatter and slow",
        synergies: [SynergyId.Water],
        reloadTime: 1100,
        range: 110,
        projectile: {
            type: ProjectileType.Ice,
            size: 4,
            speed: 300,
            impactDamage: 38,
            splashRadius: 22,
            slow: { factor: 0.4, duration: 1500 },
        },
    },
    [TowerId.SparkTotem]: {
        towerId: TowerId.SparkTotem,
        description: "A short lightning zap",
        synergies: [SynergyId.Magic],
        reloadTime: 1500,
        range: 90,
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
        range: 160,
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
        range: 135,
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
        range: 140,
        minRange: 40,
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
        range: 150,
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
        range: 130,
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
        description: "Its treants hold enemies up",
        details: "Treants fight the enemies in range, and hold up the ones on the ground",
        synergies: [SynergyId.Nature, SynergyId.Archery],
        reloadTime: 7000,
        range: 145,
        ability: AbilityId.Treants,
        projectile: {
            type: ProjectileType.Leaf,
            size: 5,
            speed: 80,
            impactDamage: 110,
            splashRadius: 26,
        },
    },

    [TowerId.AuroraDome]: {
        towerId: TowerId.AuroraDome,
        description: "Lightning strikes all enemies",
        details: "A storm strikes and slows every enemy on the map",
        synergies: [SynergyId.Magic, SynergyId.Water],
        reloadTime: 8000,
        range: Infinity,
        ability: AbilityId.Storm,
        projectile: {
            type: ProjectileType.Lightning,
            size: 4,
            speed: 0,
            impactDamage: 200,
            slow: { factor: 0.35, duration: 2000 },
        },
    },

    [TowerId.ArcaneCandles]: {
        towerId: TowerId.ArcaneCandles,
        description: "Fires bolts of raw magic",
        synergies: [SynergyId.Magic],
        reloadTime: 500,
        range: 105,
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
        range: 130,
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
        range: 135,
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
        range: 100,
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
        range: 100,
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
        range: 130,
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
        description: "Turns the strongest into gold",
        details: "The strongest enemy in range bursts into gold and pays 1. Bosses lose 5% health instead",
        synergies: [SynergyId.Trade, SynergyId.Artillery],
        reloadTime: 6000,
        range: 160,
        ability: AbilityId.GoldenCurse,
        projectile: {
            type: ProjectileType.Coin,
            size: 6,
            speed: 0,
            impactDamage: 900,
            splashRadius: 50,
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
        description: "Bursts of speed for all towers",
        details: "Every 12 seconds, all towers on the map attack much faster for 4 seconds",
        synergies: [SynergyId.Light, SynergyId.Magic],
        aura: { damage: 0.35, fireRate: 0.35 },
        surge: { interval: 12_000, duration: 4000, fireRate: 1 },
    },

    [TowerId.SawLauncher]: {
        towerId: TowerId.SawLauncher,
        description: "Blades hover over the path",
        synergies: [SynergyId.Artillery],
        reloadTime: 4000,
        range: 120,
        projectile: {
            type: ProjectileType.Saw,
            size: 13,
            speed: 170,
            impactDamage: 20,
            lifespan: 5000,
            hoverTick: 250,
        },
    },
    [TowerId.PowderKeg]: {
        towerId: TowerId.PowderKeg,
        description: "Mines that outlast the wave",
        details: "Lays up to 12 mines on the path in range. They stay until something steps on them, even into the next wave",
        synergies: [SynergyId.Artillery, SynergyId.Fire],
        reloadTime: 1500,
        range: 140,
        ability: AbilityId.Mines,
        projectile: {
            type: ProjectileType.Mine,
            size: 9,
            speed: 0,
            impactDamage: 340,
            splashRadius: 42,
        },
    },
    [TowerId.DragonNest]: {
        towerId: TowerId.DragonNest,
        description: "A dragon hunts the strongest",
        details: "The dragon chases the strongest enemy across the whole map",
        synergies: [SynergyId.Fire, SynergyId.Nature],
        reloadTime: 450,
        range: Infinity,
        ability: AbilityId.Dragon,
        projectile: {
            type: ProjectileType.Fire,
            size: 4,
            speed: 130,
            impactDamage: 95,
            splashRadius: 28,
        },
    },

    [TowerId.WheatField]: {
        towerId: TowerId.WheatField,
        description: "Sells for more as it grows",
        details: "Sells for 1 more gold every 2 rounds, up to 4",
        synergies: [SynergyId.Nature, SynergyId.Trade],
        ripening: { roundsPerGold: 2, maxGold: 4 },
        reloadTime: 550,
        range: 95,
        projectile: {
            type: ProjectileType.Leaf,
            size: 4,
            speed: 260,
            impactDamage: 12,
        },
    },
    [TowerId.ScribesQuill]: {
        towerId: TowerId.ScribesQuill,
        description: "Weak bolts of magic",
        synergies: [SynergyId.Magic],
        onPlay: { target: { synergy: SynergyId.Magic }, fireRate: 0.15 },
        reloadTime: 550,
        range: 100,
        projectile: {
            type: ProjectileType.Arcane,
            size: 5,
            speed: 260,
            impactDamage: 15,
        },
    },
    [TowerId.TrainingTarget]: {
        towerId: TowerId.TrainingTarget,
        description: "Slow arrows",
        synergies: [SynergyId.Archery],
        onPlay: { target: { synergy: SynergyId.Archery }, damage: 0.1 },
        reloadTime: 900,
        range: 115,
        projectile: {
            type: ProjectileType.Arrow,
            size: 4,
            speed: 400,
            impactDamage: 18,
        },
    },
    [TowerId.Signpost]: {
        towerId: TowerId.Signpost,
        description: "Extends the range of towers nearby",
        synergies: [SynergyId.Light],
        onPlay: { range: 0.12 },
        aura: { range: 0.12 },
    },
    [TowerId.StoneWell]: {
        towerId: TowerId.StoneWell,
        description: "Splashes slow enemies",
        synergies: [SynergyId.Water],
        onPlay: { target: { synergy: SynergyId.Water }, fireRate: 0.4, rounds: 2 },
        reloadTime: 900,
        range: 100,
        projectile: {
            type: ProjectileType.Water,
            size: 4,
            speed: 240,
            impactDamage: 27,
            slow: { factor: 0.2, duration: 1000 },
        },
    },
    [TowerId.TollGate]: {
        towerId: TowerId.TollGate,
        description: "May knock enemies up",
        synergies: [SynergyId.Trade],
        reloadTime: 800,
        range: 95,
        projectile: {
            type: ProjectileType.Coin,
            size: 4,
            speed: 280,
            impactDamage: 30,
            tossChance: 0.2,
        },
    },
    [TowerId.SpearTrap]: {
        towerId: TowerId.SpearTrap,
        description: "Stabs through enemies up close",
        synergies: [SynergyId.Archery],
        reloadTime: 1100,
        range: 70,
        projectile: {
            type: ProjectileType.Bolt,
            size: 5,
            speed: 320,
            impactDamage: 24,
            lifespan: 250,
            pierce: true,
            volley: { count: 3, spread: 50 },
        },
    },
    [TowerId.Campfire]: {
        towerId: TowerId.Campfire,
        description: "Throws embers",
        synergies: [SynergyId.Light, SynergyId.Fire],
        onPlay: { damage: 0.25, rounds: 3 },
        reloadTime: 650,
        range: 95,
        projectile: {
            type: ProjectileType.Fire,
            size: 4,
            speed: 220,
            impactDamage: 20,
        },
    },
    [TowerId.FortuneTeller]: {
        towerId: TowerId.FortuneTeller,
        description: "Finds more copies of your towers",
        details: "The shop offers towers that you already own more often",
        synergies: [SynergyId.Magic, SynergyId.Trade],
        foresight: 0.25,
        reloadTime: 700,
        range: 105,
        projectile: {
            type: ProjectileType.Arcane,
            size: 5,
            speed: 260,
            impactDamage: 24,
        },
    },
    [TowerId.RuneStone]: {
        towerId: TowerId.RuneStone,
        description: "Big, slow bolts pierce",
        synergies: [SynergyId.Magic],
        reloadTime: 1700,
        range: 130,
        projectile: {
            type: ProjectileType.Arcane,
            size: 6,
            speed: 150,
            impactDamage: 85,
            pierce: true,
            growth: 2.5,
        },
    },
    [TowerId.Windmill]: {
        towerId: TowerId.Windmill,
        description: "Gusts of leaves pierce",
        synergies: [SynergyId.Nature],
        onPlay: { target: { synergy: SynergyId.Nature }, growth: 4 },
        reloadTime: 1300,
        range: 100,
        projectile: {
            type: ProjectileType.Leaf,
            size: 5,
            speed: 200,
            impactDamage: 14,
            pierce: true,
            volley: { count: 5, spread: 60 },
        },
    },
    [TowerId.Chapel]: {
        towerId: TowerId.Chapel,
        description: "Blesses the towers nearby",
        synergies: [SynergyId.Light],
        aura: { damage: 0.2, fireRate: 0.2 },
    },
    [TowerId.BountyBoard]: {
        towerId: TowerId.BountyBoard,
        description: "Double damage to leaders",
        details: "Deals double damage to bosses and raid leaders",
        synergies: [SynergyId.Archery, SynergyId.Trade],
        leaderBonus: 1,
        reloadTime: 800,
        range: 150,
        projectile: {
            type: ProjectileType.Arrow,
            size: 4,
            speed: 440,
            impactDamage: 44,
        },
    },
    [TowerId.SteamBoiler]: {
        towerId: TowerId.SteamBoiler,
        description: "Clouds of steam scald and slow",
        synergies: [SynergyId.Fire, SynergyId.Water],
        reloadTime: 110,
        range: 85,
        projectile: {
            type: ProjectileType.Steam,
            size: 4,
            speed: 120,
            impactDamage: 20,
            slow: { factor: 0.25, duration: 1000 },
            pierce: true,
            drag: 0.4,
            lifespan: 1100,
            growth: 3,
        },
    },
    [TowerId.SunkenChest]: {
        towerId: TowerId.SunkenChest,
        description: "Coin showers, kills pay gold",
        details: "Every 10 kills pay 1 gold. Its wet coins slow enemies",
        synergies: [SynergyId.Water, SynergyId.Trade],
        goldPerKill: 0.1,
        reloadTime: 1100,
        range: 120,
        projectile: {
            type: ProjectileType.Coin,
            size: 4,
            speed: 280,
            impactDamage: 48,
            slow: { factor: 0.25, duration: 1000 },
            volley: { count: 5, spread: 40 },
        },
    },
    [TowerId.MoonMirror]: {
        towerId: TowerId.MoonMirror,
        description: "Moonbeams slow enemies",
        details: "Moonbeams slow enemies. Its copies have 1 star, and it can't copy a Moon Mirror",
        synergies: [SynergyId.Light, SynergyId.Water],
        onPlay: { copies: 1 },
        reloadTime: 1100,
        range: 140,
        projectile: {
            type: ProjectileType.Lightning,
            size: 4,
            speed: 0,
            impactDamage: 125,
            slow: { factor: 0.35, duration: 1500 },
        },
    },
    [TowerId.WitchsCauldron]: {
        towerId: TowerId.WitchsCauldron,
        description: "Lobs a slowing brew",
        synergies: [SynergyId.Magic, SynergyId.Nature],
        onPlay: { damage: 0.3 },
        reloadTime: 1500,
        range: 140,
        minRange: 40,
        projectile: {
            type: ProjectileType.Spore,
            size: 5,
            speed: 160,
            impactDamage: 125,
            splashRadius: 40,
            slow: { factor: 0.3, duration: 2000 },
        },
    },
    [TowerId.FireArchers]: {
        towerId: TowerId.FireArchers,
        description: "Three burning arrows at a time",
        details: "Burns for 40% extra, on top of the Fire synergy",
        synergies: [SynergyId.Archery, SynergyId.Fire],
        burn: 0.4,
        reloadTime: 900,
        range: 145,
        projectile: {
            type: ProjectileType.Arrow,
            size: 4,
            speed: 440,
            impactDamage: 42,
            volley: { count: 3, spread: 14 },
        },
    },
    [TowerId.WarDrum]: {
        towerId: TowerId.WarDrum,
        description: "Speeds up the towers nearby",
        synergies: [SynergyId.Light, SynergyId.Artillery],
        onPlay: { target: { all: true }, fireRate: 0.05 },
        aura: { fireRate: 0.35 },
    },
    [TowerId.SwordInTheStone]: {
        towerId: TowerId.SwordInTheStone,
        description: "Your strongest tower deals double damage",
        details: "Your strongest tower is the one with the most stars, then the highest rarity",
        synergies: [SynergyId.Light, SynergyId.Nature],
        champion: 1,
        aura: { damage: 0.3 },
    },
}

const leaderHunters = [SynergyId.Archery, SynergyId.Magic];

/** Archery and magic towers aim at bosses first, then at raid leaders. The others go for whatever is in front. */
export function targetsLeadersFirst(towerId: TowerId): boolean {
    return towerDefinitions[towerId].synergies.some(synergy => leaderHunters.includes(synergy));
}

const spriteOrder = Object.values(TowerId);

/** The Wheat Field before it is ripe, from bare soil on. These come after the towers in towers.png, one for each gold it can gain. */
const WHEAT_STAGES = 4;
export const TOWER_SPRITES = spriteOrder.length + WHEAT_STAGES;

/** Extra gold that a tower sells for because of how long it has been growing. */
export function ripeGold(towerId: TowerId, roundsSurvived: number): number {
    const { ripening } = towerDefinitions[towerId];
    return ripening ? Math.min(ripening.maxGold, Math.floor(roundsSurvived / ripening.roundsPerGold)) : 0;
}

export function isRipe(towerId: TowerId, roundsSurvived: number): boolean {
    const { ripening } = towerDefinitions[towerId];
    return ripening != undefined && ripeGold(towerId, roundsSurvived) == ripening.maxGold;
}

/** Every tower has a sprite of its own in towers.png, in the order of TowerId. One that grows looks ripe without roundsSurvived. */
export function towerSpriteInfo(towerId: TowerId, roundsSurvived: number = Infinity): SpriteInfo {
    const growing = towerDefinitions[towerId].ripening && !isRipe(towerId, roundsSurvived);
    return { texture: 'towers', frame: growing ? spriteOrder.length + ripeGold(towerId, roundsSurvived) : spriteOrder.indexOf(towerId) };
}
