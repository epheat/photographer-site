import { TowerId } from "@/phaser/battletd/model/Towers";
import { EnemyType } from "@/phaser/battletd/model/Enemies";

export class BattleTDGameState implements GameState {

    version: string;
    seed: number;
    playerState: PlayerState;
    mapState: MapState;
    shopState: ShopState;
    waveState: WaveState;

    constructor() {
        this.version = "1.0";
        this.seed = Date.now();
        this.playerState = {
            gold: 10,
            xp: 0,
            bench: [],
            selectedCard: undefined,
            castle: {
                hp: 20,
                maxHp: 20,
            },
        }
        this.mapState = {
            towers: {}
        };
        this.shopState = {
            offerings: [],
            lock: false,
        };
        this.waveState = {
            phase: WavePhase.BattlePhase,
            waveNumber: 0,
            phaseTime: 0,
            phaseTimeRemainingMillis: 0,
            enemiesRemaining: 0,
            lastIncome: 0,
            enemyType: EnemyType.Orc1,
            enemyCount: 0,
        }
    }

    // TODO: static constructor from JSON save file
}

export interface GameState {
    version: string,
    seed: number,
    playerState: PlayerState,
    mapState: MapState,
    shopState: ShopState,
    waveState: WaveState,
}

export function tileKey(col: number, row: number): string {
    return `${col},${row}`;
}

export interface PlayerState {
    castle: {
        hp: number;
        maxHp: number;
    },
    gold: number,
    xp: number,
    bench: TowerId[],
    selectedCard: number | undefined,
}

export interface MapState {
    towers: {
        /** Keyed by map tile, see tileKey(). */
        [tile: string]: TowerId,
    }
}

export interface ShopState {
    /** null marks a slot that has been bought. */
    offerings: (TowerId | null)[],
    lock: boolean,
}

export interface WaveState {
    phase: WavePhase,
    waveNumber: number,
    phaseTime: number,
    phaseTimeRemainingMillis: number,
    /** Enemies in the current wave that have not been killed or reached the castle yet. */
    enemiesRemaining: number,
    /** Gold paid out for clearing the previous wave. */
    lastIncome: number,

    // TODO: more details about enemy troops, including enemy type, number of enemies.
    // Should be flexible enough to support waves with multiple enemy types.
    enemyType: EnemyType,
    enemyCount: number,
}

export enum WavePhase {
    BuyPhase = "BuyPhase",
    PreBattlePhase = "PreBattlePhase",
    BattlePhase = "BattlePhase",
}
