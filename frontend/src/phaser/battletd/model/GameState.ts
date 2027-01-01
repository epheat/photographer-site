import { TowerId } from "@/phaser/battletd/model/Towers";
import { RelicId } from "@/phaser/battletd/model/Relics";
import { Score } from "@/phaser/battletd/model/Score";
import { GameRules } from "@/phaser/battletd/model/GameRules";
import { EnemyType } from "@/phaser/battletd/model/Enemies";

/** Bump these when a change to the game makes older saves impossible to continue, like removing a tower or moving the path. */
const CLASSIC_SAVE_VERSION = "1.0";
const DAILY_SAVE_VERSION = "1.1";

function saveVersion(isDaily: boolean): string {
    return isDaily ? DAILY_SAVE_VERSION : CLASSIC_SAVE_VERSION;
}

export class BattleTDGameState implements GameState {

    version: string;
    seed: number;
    waveSeed: number;
    rules: GameRules;
    started: boolean;
    battleSpeed: number = 1;
    playerState: PlayerState;
    mapState: MapState;
    shopState: ShopState;
    waveState: WaveState;

    constructor(rules: GameRules, started: boolean = false) {
        this.version = saveVersion(rules.daily != undefined);
        this.seed = Date.now();
        this.waveSeed = rules.daily?.seed ?? this.seed + 1;
        this.rules = rules;
        this.started = started;
        this.playerState = {
            gold: 10,
            xp: 0,
            bench: [],
            selectedCard: undefined,
            selectedTile: undefined,
            movingTile: undefined,
            relics: [],
            relicOffer: undefined,
            mana: 0,
            tradeProgress: 0,
            aimingSpell: false,
            score: { kills: 0, bosses: 0, waves: 0, flawless: 0 },
            castle: {
                hp: 20,
                maxHp: 20,
            },
        }
        this.mapState = {
            towers: {},
            plots: [],
        };
        this.shopState = {
            offerings: [],
            lock: false,
            refreshes: 0,
        };
        this.waveState = {
            phase: WavePhase.BattlePhase,
            waveNumber: 0,
            phaseTime: 0,
            phaseTimeRemainingMillis: 0,
            enemiesRemaining: 0,
            lastIncome: 0,
            lastInterest: 0,
            nextWave: [],
            spawnQueue: [],
            bosses: [],
            enemyCount: 0,
            leaked: false,
        }
    }

    /** Goes back to the start of the shopping break. The rules aren't in there, because they follow from the day. */
    public toSave(): string {
        const { version, seed, waveSeed, playerState, mapState: { towers }, shopState, waveState } = this;
        return JSON.stringify({
            version,
            seed,
            waveSeed,
            playerState: { ...playerState, selectedCard: undefined, selectedTile: undefined, movingTile: undefined, aimingSpell: false },
            towers,
            shopState,
            waveState: { ...waveState, phaseTimeRemainingMillis: waveState.phaseTime },
        });
    }

    public static canLoad(save: string, isDaily: boolean): boolean {
        return JSON.parse(save).version == saveVersion(isDaily);
    }

    public static fromSave(save: string, rules: GameRules): BattleTDGameState {
        const { seed, waveSeed, playerState, towers, shopState, waveState } = JSON.parse(save);
        const state = new BattleTDGameState(rules, true);
        state.seed = seed;
        state.waveSeed = waveSeed;
        state.mapState.towers = towers;
        Object.assign(state.playerState, playerState);
        // there is no button to unlock the shop at the moment
        Object.assign(state.shopState, shopState, { lock: false });
        Object.assign(state.waveState, waveState);
        return state;
    }
}

export interface GameState {
    version: string,
    /** Decides what the shop offers, which is different every time. */
    seed: number,
    /** Decides what the waves are made of. A daily challenge has the same ones for everyone, whatever they buy. */
    waveSeed: number,
    rules: GameRules,
    /** Nothing happens until the player starts the game. */
    started: boolean,
    /** Compared to normal, while the player fast-forwards. */
    battleSpeed: number,
    playerState: PlayerState,
    mapState: MapState,
    shopState: ShopState,
    waveState: WaveState,
}

/** A tower that the player owns. It keeps its stars and experience as it moves between the bench and the map. */
export interface TowerInstance {
    readonly id: number,
    readonly towerId: TowerId,
    readonly stars: number,
    xp: number,
    /** Rounds that it has stood on the map for. */
    roundsSurvived: number,
    /** What it got from other towers when they were played. */
    buffs?: TowerBuff[],
    /** The mines that it has on the path, for a tower that lays them. */
    mines?: { x: number, y: number }[],
}

/** The numbers are fractions. */
export interface TowerBuff {
    readonly damage?: number,
    readonly fireRate?: number,
    readonly range?: number,
    /** Battles that it still lasts for. Forever, if left out. */
    readonly rounds?: number,
}

export interface PlayerState {
    castle: {
        hp: number;
        maxHp: number;
    },
    gold: number,
    /** Total experience, see playerProgress(). */
    xp: number,
    bench: TowerInstance[],
    /** The selected tower: an index on the bench, or a tile on the map. At most one of them is set. */
    selectedCard: number | undefined,
    selectedTile: string | undefined,
    /** Where the tower stands that is being dragged to another place on the map. */
    movingTile: string | undefined,
    relics: RelicId[],
    /** The relics to pick one from. The game waits for that. */
    relicOffer: RelicId[] | undefined,
    /** Collected by killing enemies while the Magic synergy is active, see BattleTDGameSimulator.spellCost(). */
    mana: number,
    /** What the Trade towers have earned towards their next piece of gold, as a fraction. */
    tradeProgress: number,
    /** Whether the player is aiming the spell. */
    aimingSpell: boolean,
    score: Score,
}

export interface MapState {
    towers: {
        /** Keyed by map tile, see tileKey(). */
        [tile: string]: TowerInstance,
    },
    /** The marked tiles, see TowerPlot. */
    plots: string[],
}

export interface ShopState {
    /** null marks a slot that has been bought. */
    offerings: (TowerId | null)[],
    lock: boolean,
    /** Times the shop has been refreshed this round. */
    refreshes: number,
}

export interface WaveState {
    phase: WavePhase,
    waveNumber: number,
    phaseTime: number,
    phaseTimeRemainingMillis: number,
    /** Enemies in the current wave that have not been killed or reached the castle yet. */
    enemiesRemaining: number,
    /** Gold paid out for clearing the previous wave, and the interest on top of it. */
    lastIncome: number,
    lastInterest: number,

    /** What the next wave will be made of, so that the player can prepare for it. */
    nextWave: EnemyType[],
    /** Enemies of the current wave that are yet to appear, in order. */
    spawnQueue: EnemyType[],
    /** The bosses that are on the map right now. */
    bosses: { enemyType: EnemyType, hpPercent: number }[],
    enemyCount: number,
    /** Whether any enemy of the current wave has reached the castle. */
    leaked: boolean,
}

export enum WavePhase {
    BuyPhase = "BuyPhase",
    PreBattlePhase = "PreBattlePhase",
    BattlePhase = "BattlePhase",
}
