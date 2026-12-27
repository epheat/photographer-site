import { MersenneTwister } from "@/utils/mersenne-twister";
import {GameState, ShopState, TowerInstance, WavePhase} from "@/phaser/battletd/model/GameState";
import {TowerId} from "@/phaser/battletd/model/Towers";
import {playerProgress, PlayerProgress} from "@/phaser/battletd/model/PlayerLevel";
import {COPIES_TO_COMBINE, hasBenchRoom, MAX_STARS, sellValue} from "@/phaser/battletd/model/Upgrades";
import {getTowerCard, RarityType, towerCards} from "@/phaser/battletd/model/Cards";
import { bossesForWave, enemyDefinitions, EnemyRank, EnemyType, enemyUnlockWaves } from "@/phaser/battletd/model/Enemies";

/**
 * The rules of the game: phases, gold, the shop and the bench. Every change to gold goes through here, so nothing can
 * be bought that the player can't afford.
 */
export class BattleTDGameSimulator {
    public static readonly FIRST_BUY_PHASE_TIME_MILLIS: number = 30_000;
    public static readonly BUY_PHASE_TIME_MILLIS: number = 15_000;
    public static readonly PRE_BATTLE_PHASE_TIME_MILLIS: number = 3_000;

    public static readonly BENCH_SIZE: number = 8;
    public static readonly BASE_REFRESH_COST: number = 1;
    public static readonly XP_COST: number = 4;
    public static readonly XP_PER_PURCHASE: number = 4;

    private static readonly XP_PER_WAVE: number = 4;
    private static readonly BASE_INCOME: number = 5;
    private static readonly WAVES_PER_INCOME_RAISE: number = 2;
    private static readonly GOLD_PER_INTEREST: number = 10;
    private static readonly ENEMY_HP_GROWTH: number = 1.18;

    // individual enemies are frail, the threat is in their numbers
    private static readonly ENEMY_HP_SCALE: number = 0.43;
    // beyond this size, waves get tougher enemies instead of more of them, to keep the game running smoothly
    private static readonly MAX_WAVE_SIZE: number = 70;
    private static readonly MAX_SQUADS: number = 3;
    /** Size of a wave that comes with a boss, compared to a normal one. */
    private static readonly ESCORT_SIZE: number = 0.5;
    private static readonly BOSS_BOUNTY: number = 5;

    private random: MersenneTwister;
    private nextTowerId: number = 1;
    public gameState: GameState;

    constructor(gameState: GameState) {
        this.random = new MersenneTwister(gameState.seed);
        this.gameState = gameState;
    }

    public get isGameOver(): boolean {
        return this.gameState.playerState.castle.hp <= 0;
    }

    public get playerLevel(): PlayerProgress {
        return playerProgress(this.gameState.playerState.xp);
    }

    /** Each refresh within a round costs one more than the last. */
    public static refreshCost(shopState: ShopState): number {
        return BattleTDGameSimulator.BASE_REFRESH_COST + shopState.refreshes;
    }

    public get atTowerLimit(): boolean {
        return Object.keys(this.gameState.mapState.towers).length >= this.playerLevel.towerLimit;
    }

    /** Enemies get tougher every wave, otherwise a growing set of towers would never be threatened. */
    public get enemyHpMultiplier(): number {
        const { waveNumber } = this.gameState.waveState;
        return this.hpGrowth * Math.max(1, this.uncappedWaveSize(waveNumber) / BattleTDGameSimulator.MAX_WAVE_SIZE);
    }

    /** A boss stands in for a good part of its wave. When there are two, each has a bit less health. */
    public get bossHpMultiplier(): number {
        const { waveNumber } = this.gameState.waveState;
        return this.hpGrowth * this.uncappedWaveSize(waveNumber) / Math.sqrt(bossesForWave(waveNumber).length);
    }

    private get hpGrowth(): number {
        return BattleTDGameSimulator.ENEMY_HP_SCALE
            * Math.pow(BattleTDGameSimulator.ENEMY_HP_GROWTH, this.gameState.waveState.waveNumber - 1);
    }

    /** Later waves arrive in a thicker stream. */
    public get spawnIntervalMillis(): number {
        return Math.max(200, 900 - 35 * this.gameState.waveState.waveNumber);
    }

    /** Gold that a player would earn at the end of a round for having this much banked. */
    public static interestOn(gold: number): number {
        return Math.floor(gold / BattleTDGameSimulator.GOLD_PER_INTEREST);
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

    /** Go straight from the shopping break into battle. */
    public skipCooldown() {
        const waveState = this.gameState.waveState;
        if (this.isGameOver || waveState.phase == WavePhase.BattlePhase) {
            return;
        }
        if (waveState.phase == WavePhase.BuyPhase) {
            this.startPreBattlePhase();
        }
        waveState.phase = WavePhase.BattlePhase;
    }

    public enemyKilled(enemyType: EnemyType) {
        this.gameState.waveState.enemiesRemaining--;
        if (enemyDefinitions[enemyType].rank == EnemyRank.Boss) {
            this.gameState.playerState.gold += BattleTDGameSimulator.BOSS_BOUNTY;
        }
    }

    /** Enemies that a boss called in, on top of the ones that the wave started with. */
    public enemiesSummoned(count: number) {
        this.gameState.waveState.enemiesRemaining += count;
        this.gameState.waveState.enemyCount += count;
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
        if (!card || !hasBenchRoom(this.gameState, card.towerId, BattleTDGameSimulator.BENCH_SIZE) || !this.spend(card.cost)) {
            return false;
        }
        shopState.offerings[shopIndex] = null;
        this.addToBench(card.towerId, 1, 0);
        return true;
    }

    /** Adds a tower to the bench. If that completes a set of three, they are all replaced by one with an extra star. */
    private addToBench(towerId: TowerId, stars: number, xp: number) {
        const { playerState, mapState } = this.gameState;
        playerState.bench.push({ id: this.nextTowerId++, towerId, stars, xp });

        const isCopy = (tower: TowerInstance) => tower.towerId == towerId && tower.stars == stars;
        const placed = Object.entries(mapState.towers).filter(([, tower]) => isCopy(tower));
        const copies = [...playerState.bench.filter(isCopy), ...placed.map(([, tower]) => tower)];
        if (stars >= MAX_STARS || copies.length < COPIES_TO_COMBINE) {
            return;
        }
        // the bench is about to be reordered, and the selected tower may be one of the copies
        playerState.selectedCard = undefined;
        playerState.selectedTile = undefined;
        playerState.bench = playerState.bench.filter(tower => !isCopy(tower));
        placed.forEach(([tile]) => delete mapState.towers[tile]);
        this.addToBench(towerId, stars + 1, copies.reduce((total, tower) => total + tower.xp, 0));
    }

    public buyShopRefresh(): boolean {
        if (!this.spend(BattleTDGameSimulator.refreshCost(this.gameState.shopState))) {
            return false;
        }
        this.gameState.shopState.refreshes++;
        this.gameState.shopState.offerings = this.rollShop();
        return true;
    }

    public buyXp(): boolean {
        if (this.playerLevel.xpToNext == undefined || !this.spend(BattleTDGameSimulator.XP_COST)) {
            return false;
        }
        this.gainXp(BattleTDGameSimulator.XP_PER_PURCHASE);
        return true;
    }

    public sellSelected() {
        const tower = this.isGameOver ? undefined : this.takeSelected();
        if (tower) {
            this.gameState.playerState.gold += sellValue(tower);
        }
    }

    /** Removes the selected tower from wherever it is. */
    private takeSelected(): TowerInstance | undefined {
        const { playerState, mapState } = this.gameState;
        const { selectedCard, selectedTile } = playerState;
        playerState.selectedCard = undefined;
        playerState.selectedTile = undefined;
        if (selectedCard != undefined) {
            return playerState.bench.splice(selectedCard, 1)[0];
        }
        if (selectedTile != undefined) {
            const tower = mapState.towers[selectedTile];
            delete mapState.towers[selectedTile];
            return tower;
        }
        return undefined;
    }

    public toggleShopLock() {
        this.gameState.shopState.lock = !this.gameState.shopState.lock;
    }

    /** Moves the selected card from the bench to the given map tile. The caller checks that the tile is buildable. */
    public placeSelectedCard(tile: string): TowerInstance | undefined {
        const { playerState, mapState } = this.gameState;
        if (playerState.selectedCard == undefined || mapState.towers[tile] || this.atTowerLimit) {
            return undefined;
        }
        const [tower] = playerState.bench.splice(playerState.selectedCard, 1);
        playerState.selectedCard = undefined;
        mapState.towers[tile] = tower;
        return mapState.towers[tile];
    }

    private spend(cost: number): boolean {
        if (this.isGameOver || this.gameState.playerState.gold < cost) {
            return false;
        }
        this.gameState.playerState.gold -= cost;
        return true;
    }

    private gainXp(xp: number) {
        const { playerState, shopState } = this.gameState;
        playerState.xp += xp;
        // a shop slot that was just unlocked has something in it right away
        while (shopState.offerings.length < this.playerLevel.shopSize) {
            shopState.offerings.push(this.rollTower());
        }
    }

    private payWaveIncome() {
        const { playerState, waveState } = this.gameState;
        if (waveState.waveNumber == 0) {
            return; // nothing has been fought yet, this is the start of the game
        }
        waveState.lastIncome = BattleTDGameSimulator.BASE_INCOME
            + Math.floor(waveState.waveNumber / BattleTDGameSimulator.WAVES_PER_INCOME_RAISE);
        waveState.lastInterest = BattleTDGameSimulator.interestOn(playerState.gold);
        this.gainXp(BattleTDGameSimulator.XP_PER_WAVE);
        playerState.gold += waveState.lastIncome + waveState.lastInterest;
    }

    private startBuyPhase() {
        const { shopState, waveState } = this.gameState;
        waveState.phase = WavePhase.BuyPhase;
        waveState.phaseTime = waveState.waveNumber == 0
            ? BattleTDGameSimulator.FIRST_BUY_PHASE_TIME_MILLIS
            : BattleTDGameSimulator.BUY_PHASE_TIME_MILLIS;
        waveState.phaseTimeRemainingMillis = waveState.phaseTime;
        shopState.refreshes = 0;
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
        waveState.spawnQueue = this.rollWave(waveState.waveNumber);
        waveState.enemyCount = waveState.spawnQueue.length;
        waveState.enemiesRemaining = waveState.enemyCount;
    }

    private rollShop(): TowerId[] {
        return Array.from({ length: this.playerLevel.shopSize }, () => this.rollTower());
    }

    private rollTower(): TowerId {
        const rarity = this.rollRarity();
        const cards = towerCards.filter(card => card.rarity == rarity);
        return cards[this.nextInt(cards.length)].towerId;
    }

    private rollRarity(): RarityType {
        let roll = this.nextInt(100);
        const { odds } = this.playerLevel;
        return Object.values(RarityType).find(rarity => (roll -= odds[rarity]) < 0) ?? RarityType.Common;
    }

    private uncappedWaveSize(waveNumber: number): number {
        const warmUp = Math.min(1, 0.3 + 0.12 * waveNumber); // the first five waves are smaller
        return (8 + 3.5 * waveNumber) * warmUp;
    }

    /** A few squads of different enemies, shuffled together. There is always one squad of weaker ones to swarm the path. */
    private rollWave(waveNumber: number): EnemyType[] {
        const unlocked = this.shuffle(Object.values(EnemyType).filter(type => enemyUnlockWaves[type] <= waveNumber));
        const fodder = unlocked.find(type => enemyDefinitions[type].rank <= EnemyRank.Commander)!;
        const squadCount = Math.min(BattleTDGameSimulator.MAX_SQUADS, unlocked.length, 1 + Math.floor(waveNumber / 2));
        const squads = [fodder, ...unlocked.filter(type => type != fodder)].slice(0, squadCount);
        const bosses = bossesForWave(waveNumber);
        const waveSize = Math.min(BattleTDGameSimulator.MAX_WAVE_SIZE, this.uncappedWaveSize(waveNumber))
            * (bosses.length > 0 ? BattleTDGameSimulator.ESCORT_SIZE : 1);
        const squadSize = waveSize / squadCount;
        const troops = this.shuffle(squads.flatMap(type => {
            const count = Math.ceil(squadSize * squadSizeByRank[enemyDefinitions[type].rank]);
            return new Array<EnemyType>(count).fill(type);
        }));
        return [...bosses, ...troops];
    }

    private shuffle<T>(items: T[]): T[] {
        for (let i = items.length - 1; i > 0; i--) {
            const j = this.nextInt(i + 1);
            [items[i], items[j]] = [items[j], items[i]];
        }
        return items;
    }

    private nextInt(maxExclusive: number) {
        return Math.floor(this.random.random() * maxExclusive);
    }
}

const squadSizeByRank: { [key in EnemyRank]: number } = {
    [EnemyRank.Soldier]: 1,
    [EnemyRank.Commander]: 0.7,
    [EnemyRank.Leader]: 0.35,
    [EnemyRank.Elite]: 0.2,
    [EnemyRank.Boss]: 0.02,
}
