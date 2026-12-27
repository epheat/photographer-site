import { MersenneTwister } from "@/utils/mersenne-twister";
import {GameState, WavePhase} from "@/phaser/battletd/model/GameState";
import {TowerId} from "@/phaser/battletd/model/Towers";
import {getTowerCard, towerCards} from "@/phaser/battletd/model/Cards";
import { EnemyDefinition, enemyDefinitions, EnemyRank, EnemyType } from "@/phaser/battletd/model/Enemies";

/**
 * The rules of the game: phases, gold, the shop and the bench. Every change to gold goes through here, so nothing can
 * be bought that the player can't afford.
 */
export class BattleTDGameSimulator {
    public static readonly FIRST_BUY_PHASE_TIME_MILLIS: number = 30_000;
    public static readonly BUY_PHASE_TIME_MILLIS: number = 15_000;
    public static readonly PRE_BATTLE_PHASE_TIME_MILLIS: number = 3_000;

    public static readonly SHOP_SIZE: number = 4; // TODO: shop size based on player level
    public static readonly BENCH_SIZE: number = 8;
    public static readonly REFRESH_COST: number = 1;

    private static readonly WAVE_INCOME: number = 3;
    private static readonly GOLD_PER_INTEREST: number = 10;
    private static readonly MAX_INTEREST: number = 5;
    private static readonly ENEMY_HP_GROWTH: number = 1.18;

    private static readonly ENEMIES = [EnemyType.Orc1, EnemyType.Orc2, EnemyType.Orc3, EnemyType.Orc4];

    private random: MersenneTwister;
    public gameState: GameState;

    constructor(gameState: GameState) {
        this.random = new MersenneTwister(gameState.seed);
        this.gameState = gameState;
    }

    public get isGameOver(): boolean {
        return this.gameState.playerState.castle.hp <= 0;
    }

    /** Enemies get tougher every wave, otherwise a growing set of towers would never be threatened. */
    public get enemyHpMultiplier(): number {
        return Math.pow(BattleTDGameSimulator.ENEMY_HP_GROWTH, this.gameState.waveState.waveNumber - 1);
    }

    public update(time: number, delta: number) {
        if (this.isGameOver) {
            return;
        }
        const waveState = this.gameState.waveState;
        if (waveState.phase == WavePhase.BattlePhase) {
            // battles have no time limit, they end when every enemy is dealt with
            if (waveState.enemiesRemaining <= 0) {
                this.payWaveIncome();
                this.startBuyPhase();
            }
            return;
        }
        waveState.phaseTimeRemainingMillis -= delta;
        if (waveState.phaseTimeRemainingMillis <= 0) {
            if (waveState.phase == WavePhase.BuyPhase) {
                this.startPreBattlePhase();
            } else {
                waveState.phase = WavePhase.BattlePhase;
            }
        }
    }

    public enemyKilled() {
        this.gameState.waveState.enemiesRemaining--;
    }

    public enemyReachedCastle(damage: number) {
        this.gameState.waveState.enemiesRemaining--;
        const castle = this.gameState.playerState.castle;
        castle.hp = Math.max(0, castle.hp - damage);
    }

    public buyCard(shopIndex: number): boolean {
        const { playerState, shopState } = this.gameState;
        const towerId = shopState.offerings[shopIndex];
        const card = towerId && getTowerCard(towerId);
        if (!card || playerState.bench.length >= BattleTDGameSimulator.BENCH_SIZE || !this.spend(card.cost)) {
            return false;
        }
        shopState.offerings[shopIndex] = null;
        playerState.bench.push(card.towerId);
        return true;
    }

    public buyShopRefresh(): boolean {
        if (!this.spend(BattleTDGameSimulator.REFRESH_COST)) {
            return false;
        }
        this.gameState.shopState.offerings = this.rollShop();
        return true;
    }

    public toggleShopLock() {
        this.gameState.shopState.lock = !this.gameState.shopState.lock;
    }

    /** Moves the selected card from the bench to the given map tile. The caller checks that the tile is buildable. */
    public placeSelectedCard(tile: string): TowerId | undefined {
        const { playerState, mapState } = this.gameState;
        if (playerState.selectedCard == undefined || mapState.towers[tile]) {
            return undefined;
        }
        const [towerId] = playerState.bench.splice(playerState.selectedCard, 1);
        playerState.selectedCard = undefined;
        mapState.towers[tile] = towerId;
        return towerId;
    }

    private spend(cost: number): boolean {
        if (this.isGameOver || this.gameState.playerState.gold < cost) {
            return false;
        }
        this.gameState.playerState.gold -= cost;
        return true;
    }

    private payWaveIncome() {
        const { playerState, waveState } = this.gameState;
        if (waveState.waveNumber == 0) {
            return; // nothing has been fought yet, this is the start of the game
        }
        const interest = Math.min(
            BattleTDGameSimulator.MAX_INTEREST,
            Math.floor(playerState.gold / BattleTDGameSimulator.GOLD_PER_INTEREST)
        );
        waveState.lastIncome = BattleTDGameSimulator.WAVE_INCOME + interest;
        playerState.gold += waveState.lastIncome;
    }

    private startBuyPhase() {
        const { shopState, waveState } = this.gameState;
        waveState.phase = WavePhase.BuyPhase;
        waveState.phaseTime = waveState.waveNumber == 0
            ? BattleTDGameSimulator.FIRST_BUY_PHASE_TIME_MILLIS
            : BattleTDGameSimulator.BUY_PHASE_TIME_MILLIS;
        waveState.phaseTimeRemainingMillis = waveState.phaseTime;
        if (!shopState.lock) {
            shopState.offerings = this.rollShop();
        }
    }

    private startPreBattlePhase() {
        const waveState = this.gameState.waveState;
        waveState.phase = WavePhase.PreBattlePhase;
        waveState.phaseTime = BattleTDGameSimulator.PRE_BATTLE_PHASE_TIME_MILLIS;
        waveState.phaseTimeRemainingMillis = waveState.phaseTime;
        waveState.waveNumber++;
        // ease in: each of the first few waves unlocks one more, tougher, enemy
        const unlocked = BattleTDGameSimulator.ENEMIES.slice(0, waveState.waveNumber);
        waveState.enemyType = unlocked[this.nextInt(unlocked.length)];
        waveState.enemyCount = this.getEnemyCount(waveState.enemyType, waveState.waveNumber);
        waveState.enemiesRemaining = waveState.enemyCount;
    }

    private rollShop(): TowerId[] {
        const offerings = [];
        for (let i=0; i<BattleTDGameSimulator.SHOP_SIZE; i++) {
            offerings.push(towerCards[this.nextInt(towerCards.length)].towerId);
        }
        return offerings;
    }

    private getEnemyCount(enemyType: EnemyType, waveNumber: number): number {
        const def: EnemyDefinition = enemyDefinitions[enemyType];
        return Math.ceil(enemyRankScaling[def.rank] * waveNumber / 10);
    }

    private nextInt(maxExclusive: number) {
        return Math.floor(this.random.random() * maxExclusive);
    }
}

const enemyRankScaling: { [key in EnemyRank]: number } = {
    [EnemyRank.Soldier]: 10,
    [EnemyRank.Commander]: 6,
    [EnemyRank.Leader]: 3,
    [EnemyRank.Elite]: 2,
    [EnemyRank.Boss]: 1,
}
