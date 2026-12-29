import { FEATHER_HEAL, GOOSE_INCOME, RELIC_CHOICES, RelicId, relicSynergies, SEAL_FREE_REFRESHES, towerLimit, WELL_DISCOUNT } from "@/phaser/battletd/model/Relics";
import { FLAWLESS_POINTS_PER_WAVE, killPoints, POINTS_PER_WAVE } from "@/phaser/battletd/model/Score";
import { synergyBonuses } from "@/phaser/battletd/model/Synergies";
import { Random } from "@/phaser/battletd/model/Random";
import { bossesInWave } from "@/phaser/battletd/model/GameRules";
import { Modifiers } from "@/phaser/battletd/model/DailyRules";
import {BattleTDGameState, GameState, PlayerState, TowerBuff, TowerInstance, WavePhase} from "@/phaser/battletd/model/GameState";
import {isSupport, SynergyId, towerDefinitions, TowerId} from "@/phaser/battletd/model/Towers";
import {playerProgress, PlayerProgress} from "@/phaser/battletd/model/PlayerLevel";
import {buffsAfterRound, COPIES_TO_COMBINE, hasBenchRoom, incomeOf, MAX_STARS, mergeBuffs, sellValue, shopForesight, SUPPORT_XP_PER_ROUND} from "@/phaser/battletd/model/Upgrades";
import { pickCopies, playTower } from "@/phaser/battletd/model/OnPlay";
import {availableCards, RarityType, towerCost} from "@/phaser/battletd/model/Cards";
import { enemyDefinitions, EnemyRank, EnemyType, raidLeaderCount, raidLeaderUnlockWaves } from "@/phaser/battletd/model/Enemies";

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
    public static readonly MAX_INTEREST: number = 5;
    public static readonly XP_COST: number = 4;
    public static readonly XP_PER_PURCHASE: number = 4;

    private static readonly XP_PER_WAVE: number = 4;
    private static readonly WAVE_INCOME: number = 3;
    private static readonly BOSS_WAVE_INCOME: number = 10;

    // individual enemies are frail, the threat is in their numbers
    private static readonly ENEMY_HP_SCALE: number = 0.36;
    // after this wave, health grows even faster, or a finished set of towers would have nothing left to fear for a long time
    private static readonly LATE_WAVE: number = 10;
    private static readonly LATE_HP_GROWTH: number = 1.03;
    // beyond this size, waves get tougher enemies instead of more of them, to keep the game running smoothly
    private static readonly MAX_WAVE_SIZE: number = 70;
    private static readonly MAX_SQUADS: number = 3;
    /** Size of a wave that comes with a boss, compared to a normal one. */
    private static readonly ESCORT_SIZE: number = 0.5;

    private static readonly STATUE_GOLD: number = 1;
    private static readonly BASE_SPELL_COST: number = 20;
    private static readonly SPELL_BOSS_FACTOR: number = 0.2;
    private static readonly ARMOR: number = 8;
    private static readonly ARMOR_GROWTH: number = 1.1;

    private random: Random;
    /** Separate, so that the waves don't depend on what the player buys. */
    private readonly waveRandom: Random;
    private nextTowerId: number;
    public gameState: BattleTDGameState;
    /** Called after every wave, and again once the player is done shopping. */
    public onSavePoint?: () => void;
    /** Called when a tower that was just placed has given something to others. */
    public onGift?: (from: string, to: string[], text: string) => void;

    constructor(gameState: BattleTDGameState) {
        this.gameState = gameState;
        this.random = new Random(gameState.seed);
        this.waveRandom = new Random(gameState.waveSeed);
        const { playerState: { bench }, mapState: { towers }, waveState: { waveNumber } } = gameState;
        this.nextTowerId = 1 + Math.max(0, ...[...bench, ...Object.values(towers)].map(({ id }) => id));
        // in a saved game, roll the waves up to the next one again, so that the ones after it are the same as without the break
        for (let wave = 1; waveNumber > 0 && wave <= waveNumber + 1; wave++) {
            this.rollWave(wave);
        }
    }

    /** Only the shopping break after a wave can be saved, because a save doesn't include the enemies on the map. */
    public get canSave(): boolean {
        const { phase, waveNumber } = this.gameState.waveState;
        return phase == WavePhase.BuyPhase && waveNumber > 0;
    }

    public save(): string {
        // Continue from a new seed, both here and in the save. That way, loading it again doesn't change what the shop will offer.
        this.gameState.seed = this.random.nextInt(2 ** 31);
        this.random = new Random(this.gameState.seed);
        return this.gameState.toSave();
    }

    public get isGameOver(): boolean {
        return this.gameState.playerState.castle.hp <= 0;
    }

    public get playerLevel(): PlayerProgress {
        return playerProgress(this.gameState.playerState.xp);
    }

    /** Each refresh within a round costs one more than the last. */
    public static refreshCost({ shopState, playerState, rules }: GameState): number {
        const discount = playerState.relics.includes(RelicId.MerchantsSeal) ? SEAL_FREE_REFRESHES : 0;
        return Math.max(0, BattleTDGameSimulator.BASE_REFRESH_COST + shopState.refreshes * rules.modifiers.refreshRaise - discount);
    }

    /** Kills that it takes to charge the spell. */
    public static spellCost({ relics }: PlayerState): number {
        return BattleTDGameSimulator.BASE_SPELL_COST * (relics.includes(RelicId.ManaWell) ? 1 - WELL_DISCOUNT : 1);
    }

    public get atTowerLimit(): boolean {
        return Object.keys(this.gameState.mapState.towers).length >= towerLimit(this.gameState);
    }

    /** Enemies get tougher every wave, otherwise a growing set of towers would never be threatened. */
    public get enemyHpMultiplier(): number {
        const { waveState: { waveNumber }, rules: { modifiers } } = this.gameState;
        const oversize = this.uncappedWaveSize(waveNumber) / BattleTDGameSimulator.MAX_WAVE_SIZE;
        return this.hpGrowth * modifiers.enemyHp * Math.max(1, oversize);
    }

    /** A boss stands in for a good part of its wave. When there are two, each has a bit less health. */
    public get bossHpMultiplier(): number {
        const { waveNumber } = this.gameState.waveState;
        return this.hpGrowth * this.uncappedWaveSize(waveNumber) / Math.sqrt(this.bossesInWave(waveNumber).length);
    }

    /** Each of them counts for a number of normal enemies, which goes up with the size of the wave. */
    public get raidLeaderHpMultiplier(): number {
        return this.hpGrowth * this.uncappedWaveSize(this.gameState.waveState.waveNumber);
    }

    /** Taken off every hit on an armored enemy. */
    public get armor(): number {
        return BattleTDGameSimulator.ARMOR
            * Math.pow(BattleTDGameSimulator.ARMOR_GROWTH, this.gameState.waveState.waveNumber - 1);
    }

    /** Hits that a shielded enemy blocks. */
    public get shieldHits(): number {
        return 3 + Math.floor(this.gameState.waveState.waveNumber / 8);
    }

    private get hpGrowth(): number {
        const { waveState: { waveNumber }, rules: { modifiers } } = this.gameState;
        return BattleTDGameSimulator.ENEMY_HP_SCALE
            * Math.pow(modifiers.enemyHpGrowth, waveNumber - 1)
            * Math.pow(BattleTDGameSimulator.LATE_HP_GROWTH, Math.max(0, waveNumber - BattleTDGameSimulator.LATE_WAVE));
    }

    /** Later waves arrive in a thicker stream. */
    public get spawnIntervalMillis(): number {
        return Math.max(200, 900 - 35 * this.gameState.waveState.waveNumber);
    }

    /** Gold that a player would earn at the end of a round for having this much banked. */
    public static interestOn(gold: number, { goldPerInterest }: Modifiers): number {
        return Math.min(BattleTDGameSimulator.MAX_INTEREST, Math.floor(gold / goldPerInterest));
    }

    private bossesInWave(waveNumber: number): EnemyType[] {
        return bossesInWave(this.gameState.rules, waveNumber);
    }

    public update(time: number, delta: number) {
        if (!this.gameState.started || this.isGameOver || this.gameState.playerState.relicOffer) {
            return;
        }
        const waveState = this.gameState.waveState;
        if (waveState.phase == WavePhase.BattlePhase) {
            // battles have no time limit, they end when every enemy is dealt with
            if (waveState.enemiesRemaining <= 0) {
                this.payWaveIncome();
                if (this.earnsRelic) {
                    this.offerRelics();
                }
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
        if (this.isGameOver || this.gameState.playerState.relicOffer || waveState.phase == WavePhase.BattlePhase) {
            return;
        }
        if (waveState.phase == WavePhase.BuyPhase) {
            this.startPreBattlePhase();
        }
        waveState.phase = WavePhase.BattlePhase;
    }

    public enemyKilled(enemyType: EnemyType) {
        const { playerState, waveState } = this.gameState;
        const { rank } = enemyDefinitions[enemyType];
        waveState.enemiesRemaining--;
        // whatever dies after the castle has fallen doesn't count
        if (!this.isGameOver) {
            playerState.score[rank == EnemyRank.Boss ? "bosses" : "kills"] += killPoints[rank];
        }
        if (this.spellPower > 0) {
            playerState.mana = Math.min(BattleTDGameSimulator.spellCost(playerState), playerState.mana + 1);
        }
    }

    /** For an enemy killed by a Trade tower. Returns the gold that this pays right now, which most of the time is none. */
    public payForKill(fraction: number): number {
        const { playerState } = this.gameState;
        playerState.tradeProgress += fraction;
        // a bit less than 1, because a third three times doesn't quite add up to it
        if (playerState.tradeProgress < 0.98) {
            return 0;
        }
        playerState.tradeProgress = 0;
        playerState.gold++;
        return 1;
    }

    /** For an enemy that was turned into gold. */
    public payForStatue() {
        this.gameState.playerState.gold += BattleTDGameSimulator.STATUE_GOLD;
    }

    /** The fraction of an enemy's health that the spell takes. */
    private get spellPower(): number {
        return synergyBonuses(this.gameState)[SynergyId.Magic];
    }

    public get canCastSpell(): boolean {
        const { playerState, waveState } = this.gameState;
        return !this.isGameOver
            && this.spellPower > 0
            && waveState.phase == WavePhase.BattlePhase
            && playerState.mana >= BattleTDGameSimulator.spellCost(playerState);
    }

    public toggleSpell() {
        const { playerState } = this.gameState;
        playerState.aimingSpell = !playerState.aimingSpell && this.canCastSpell;
        if (playerState.aimingSpell) {
            playerState.selectedCard = undefined;
            playerState.selectedTile = undefined;
        }
    }

    /** Uses up the mana. Returns the fraction of its health that each kind of enemy loses. */
    public castSpell(): ((rank: EnemyRank) => number) | undefined {
        const { playerState } = this.gameState;
        playerState.aimingSpell = false;
        if (!this.canCastSpell) {
            return undefined;
        }
        playerState.mana = 0;
        const power = this.spellPower;
        return rank => power * (rank == EnemyRank.Boss ? BattleTDGameSimulator.SPELL_BOSS_FACTOR : 1);
    }

    /** After a boss wave, the player gets to pick a relic. On some days there is one to start with. */
    private get earnsRelic(): boolean {
        const { waveState: { waveNumber }, rules: { modifiers } } = this.gameState;
        return waveNumber == 0 ? modifiers.startsWithRelic : this.bossesInWave(waveNumber).length > 0;
    }

    /** At least one of them goes with the towers on the map, if there is one left that does. */
    private offerRelics() {
        const { playerState, mapState, rules } = this.gameState;
        const built = new Set(Object.values(mapState.towers).flatMap(({ towerId }) => towerDefinitions[towerId].synergies));
        const available = this.random.shuffle(Object.values(RelicId).filter(relic => {
            const synergy = relicSynergies[relic];
            return !playerState.relics.includes(relic) && (synergy == undefined || rules.synergies.includes(synergy));
        }));
        const fitting = available.find(relic => built.has(relicSynergies[relic]!));
        const offer = [...(fitting ? [fitting] : []), ...available.filter(relic => relic != fitting)].slice(0, RELIC_CHOICES);
        if (offer.length > 0) {
            playerState.relicOffer = this.random.shuffle(offer);
        }
    }

    public pickRelic(relic: RelicId) {
        const { playerState } = this.gameState;
        if (playerState.relicOffer?.includes(relic)) {
            playerState.relics.push(relic);
            playerState.relicOffer = undefined;
        }
    }

    /** Enemies that a boss called in, on top of the ones that the wave started with. */
    public enemiesSummoned(count: number) {
        this.gameState.waveState.enemiesRemaining += count;
        this.gameState.waveState.enemyCount += count;
    }

    public enemyReachedCastle(damage: number) {
        this.gameState.waveState.enemiesRemaining--;
        this.gameState.waveState.leaked = true;
        const castle = this.gameState.playerState.castle;
        castle.hp = Math.max(0, castle.hp - damage);
    }

    public buyCard(shopIndex: number): boolean {
        const { shopState } = this.gameState;
        const towerId = shopState.offerings[shopIndex];
        if (!towerId || !hasBenchRoom(this.gameState, towerId, BattleTDGameSimulator.BENCH_SIZE)
            || !this.spend(towerCost(towerId, this.gameState.rules))) {
            return false;
        }
        shopState.offerings[shopIndex] = null;
        this.addToBench(towerId);
        return true;
    }

    /** Adds a tower to the bench. If that completes a set of three, they are all replaced by one with an extra star. */
    private addToBench(towerId: TowerId, stars: number = 1, xp: number = 0, roundsSurvived: number = 0, buffs: TowerBuff[] = []) {
        const { playerState, mapState } = this.gameState;
        playerState.bench.push({ id: this.nextTowerId++, towerId, stars, xp, roundsSurvived, buffs });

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
        this.addToBench(
            towerId,
            stars + 1,
            copies.reduce((total, tower) => total + tower.xp, 0),
            Math.max(...copies.map(tower => tower.roundsSurvived)),
            mergeBuffs(copies.flatMap(tower => tower.buffs ?? []))
        );
    }

    public buyShopRefresh(): boolean {
        if (!this.spend(BattleTDGameSimulator.refreshCost(this.gameState))) {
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
            this.gameState.playerState.gold += sellValue(tower, this.gameState.rules);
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

    /** Moves a tower to another place on the bench. The ones in between make room, and the selected one stays selected. */
    public moveCard(from: number, to: number) {
        const { playerState } = this.gameState;
        const { bench } = playerState;
        const target = Math.min(to, bench.length - 1);
        if (!bench[from] || target < 0) {
            return;
        }
        const selected = playerState.selectedCard == undefined ? undefined : bench[playerState.selectedCard];
        bench.splice(target, 0, ...bench.splice(from, 1));
        playerState.selectedCard = selected && bench.findIndex(({ id }) => id == selected.id);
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
        const gift = playTower(this.gameState, tile, this.random);
        if (gift) {
            this.onGift?.(tile, gift.targets, gift.text);
        }
        this.copyFromBench(tile);
        return mapState.towers[tile];
    }

    /** For a tower that copies others when it is played. Copies that don't fit on the bench are lost. */
    private copyFromBench(tile: string) {
        const copies = pickCopies(this.gameState, this.gameState.mapState.towers[tile], this.random);
        if (!copies) {
            return;
        }
        const { towerId, count } = copies;
        let added = 0;
        while (added < count && hasBenchRoom(this.gameState, towerId, BattleTDGameSimulator.BENCH_SIZE)) {
            this.addToBench(towerId);
            added++;
        }
        if (added > 0) {
            this.onGift?.(tile, [tile], `+${added} ${towerId}`);
        }
    }

    /** Towers on the map stay where they are during a battle, and on some days between battles too. */
    public get canMoveTowers(): boolean {
        const { rules, waveState } = this.gameState;
        return !this.isGameOver && rules.modifiers.movableTowers && waveState.phase != WavePhase.BattlePhase;
    }

    /** Moves a tower to another tile. The caller checks that the tile is buildable. */
    public moveTower(from: string, to: string): boolean {
        const { mapState: { towers } } = this.gameState;
        if (!this.canMoveTowers || !towers[from] || towers[to]) {
            return false;
        }
        towers[to] = towers[from];
        delete towers[from];
        return true;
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
        const { mapState, playerState, waveState, rules: { modifiers } } = this.gameState;
        if (waveState.waveNumber == 0) {
            return; // nothing has been fought yet, this is the start of the game
        }
        playerState.score.waves += POINTS_PER_WAVE * waveState.waveNumber;
        if (!waveState.leaked) {
            playerState.score.flawless += FLAWLESS_POINTS_PER_WAVE * waveState.waveNumber;
        }
        const hadBoss = this.bossesInWave(waveState.waveNumber).length > 0;
        waveState.lastIncome = (hadBoss ? BattleTDGameSimulator.BOSS_WAVE_INCOME : BattleTDGameSimulator.WAVE_INCOME)
            + modifiers.income
            + (playerState.relics.includes(RelicId.GoldenGoose) ? GOOSE_INCOME : 0)
            + Object.values(mapState.towers).reduce((total, tower) => total + incomeOf(tower), 0);
        if (playerState.relics.includes(RelicId.PhoenixFeather)) {
            const { castle } = playerState;
            castle.hp = Math.min(castle.maxHp, castle.hp + FEATHER_HEAL);
        }
        Object.values(mapState.towers).forEach(tower => {
            tower.roundsSurvived++;
            tower.buffs = buffsAfterRound(tower.buffs ?? []);
            if (isSupport(towerDefinitions[tower.towerId])) {
                tower.xp += SUPPORT_XP_PER_ROUND * modifiers.towerXp * (playerState.relics.includes(RelicId.ApprenticeBook) ? 2 : 1);
            }
        });
        waveState.lastInterest = BattleTDGameSimulator.interestOn(playerState.gold, modifiers);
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
        waveState.nextWave = this.rollWave(waveState.waveNumber + 1);
        if (!shopState.lock) {
            shopState.offerings = this.rollShop();
        }
        this.reachSavePoint();
    }

    private reachSavePoint() {
        if (this.canSave) {
            this.onSavePoint?.();
        }
    }

    private startPreBattlePhase() {
        this.reachSavePoint();
        const waveState = this.gameState.waveState;
        waveState.phase = WavePhase.PreBattlePhase;
        waveState.phaseTime = BattleTDGameSimulator.PRE_BATTLE_PHASE_TIME_MILLIS;
        waveState.phaseTimeRemainingMillis = waveState.phaseTime;
        waveState.waveNumber++;
        waveState.leaked = false;
        waveState.spawnQueue = waveState.nextWave;
        waveState.nextWave = [];
        waveState.enemyCount = waveState.spawnQueue.length;
        waveState.enemiesRemaining = waveState.enemyCount;
    }

    private rollShop(): TowerId[] {
        return Array.from({ length: this.playerLevel.shopSize }, () => this.rollTower());
    }

    private rollTower(): TowerId {
        const rarity = this.rollRarity();
        const cards = availableCards(this.gameState.rules, rarity);
        const foresight = shopForesight(this.gameState);
        if (foresight > 0 && this.random.next() < foresight) {
            // the rarity stays the same, so that this doesn't make up for a low level
            const { playerState: { bench }, mapState: { towers } } = this.gameState;
            const owned = new Set([...bench, ...Object.values(towers)].filter(({ stars }) => stars < MAX_STARS).map(({ towerId }) => towerId));
            const pairs = cards.filter(({ towerId }) => owned.has(towerId));
            return this.random.pick(pairs.length > 0 ? pairs : cards).towerId;
        }
        return this.random.pick(cards).towerId;
    }

    private rollRarity(): RarityType {
        let roll = this.random.nextInt(100);
        const { odds } = this.playerLevel;
        return Object.values(RarityType).find(rarity => (roll -= odds[rarity]) < 0) ?? RarityType.Common;
    }

    private uncappedWaveSize(waveNumber: number): number {
        const warmUp = Math.min(1, 0.3 + 0.12 * waveNumber); // the first five waves are smaller
        return (8 + 3.5 * waveNumber) * warmUp;
    }

    /** A few squads of different enemies, shuffled together. There is always one squad of weaker ones to swarm the path. */
    private rollWave(waveNumber: number): EnemyType[] {
        const { modifiers, roster: { unlockWaves } } = this.gameState.rules;
        const unlocked = this.waveRandom.shuffle(Object.values(EnemyType).filter(type => (unlockWaves[type] ?? Infinity) <= waveNumber));
        const fodder = unlocked.find(type => enemyDefinitions[type].rank <= EnemyRank.Commander)!;
        const squadCount = Math.min(BattleTDGameSimulator.MAX_SQUADS, unlocked.length, 1 + Math.floor(waveNumber / 2));
        const squads = [fodder, ...unlocked.filter(type => type != fodder)].slice(0, squadCount);
        const bosses = this.bossesInWave(waveNumber);
        const waveSize = Math.min(BattleTDGameSimulator.MAX_WAVE_SIZE, this.uncappedWaveSize(waveNumber))
            * (bosses.length > 0 ? BattleTDGameSimulator.ESCORT_SIZE : 1) * modifiers.waveSize;
        const squadSize = waveSize / squadCount;
        const troops = this.waveRandom.shuffle(squads.flatMap(type => {
            const count = Math.ceil(squadSize * squadSizeByRank[enemyDefinitions[type].rank]);
            return new Array<EnemyType>(count).fill(type);
        }));
        return bosses.length > 0 ? [...bosses, ...troops] : this.addRaidLeaders(troops, waveNumber);
    }

    /** Spreads them out over the wave, so that they always have others around them. */
    private addRaidLeaders(troops: EnemyType[], waveNumber: number): EnemyType[] {
        const unlocked = Object.values(EnemyType).filter(type => (raidLeaderUnlockWaves[type] ?? Infinity) <= waveNumber);
        const leaders = this.waveRandom.shuffle(unlocked).slice(0, raidLeaderCount(waveNumber));
        const groupSize = Math.ceil(troops.length / (leaders.length + 1));
        return [...troops.slice(0, groupSize), ...leaders.flatMap((leader, i) => [leader, ...troops.slice((i + 1) * groupSize, (i + 2) * groupSize)])];
    }
}

const squadSizeByRank: { [key in EnemyRank]: number } = {
    [EnemyRank.Soldier]: 1,
    [EnemyRank.Commander]: 0.7,
    [EnemyRank.Leader]: 0.35,
    [EnemyRank.Elite]: 0.2,
    // these don't come in squads
    [EnemyRank.RaidLeader]: 0,
    [EnemyRank.Boss]: 0,
}
