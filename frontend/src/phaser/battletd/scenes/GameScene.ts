import Phaser from 'phaser'
import miniTerrainTileset from "@/phaser/battletd/assets/tiles/miniworld/terrain.png";
import miniBuildingsTileset from "@/phaser/battletd/assets/tiles/miniworld/buildings.png";
import miniNatureTileset from "@/phaser/battletd/assets/tiles/miniworld/nature.png";
import saw from "@/phaser/battletd/assets/tiles/miniworld/projectiles/saw.png";
import mine from "@/phaser/battletd/assets/tiles/miniworld/projectiles/mine.png";
import towers from "@/phaser/battletd/assets/tiles/miniworld/towers.png";
import tower from "@/phaser/battletd/assets/tiles/miniworld/tower.png";
import plot from "@/phaser/battletd/assets/tiles/miniworld/plot.png";
import bomb from "@/phaser/battletd/assets/bomb.png";
import pellet from "@/phaser/battletd/assets/tiles/miniworld/projectiles/pellet.png";
import pellet2 from "@/phaser/battletd/assets/tiles/miniworld/projectiles/pellet2.png";
import bullet from "@/phaser/battletd/assets/tiles/miniworld/projectiles/bullet.png";
import bullet2 from "@/phaser/battletd/assets/tiles/miniworld/projectiles/bullet2.png";
import fire from "@/phaser/battletd/assets/tiles/fire_fx_v1.0/png/orange/loops/burning_loop_5.png";
import blueFire from "@/phaser/battletd/assets/tiles/fire_fx_v1.0/png/blue/loops/burning_loop_2.png";
import star from "@/phaser/battletd/assets/star.png";
import classicMap from "@/phaser/battletd/tiled/map3.json";
import ComponentSystem from "@/phaser/battletd/system/ComponentSystem";
import { TowerPlot } from "@/phaser/battletd/gameobjects/TowerPlot";
import { Monster } from "@/phaser/battletd/gameobjects/Monster";
import { eventBus, events } from "@/phaser/battletd/events/EventBus";
import { WavePhase } from "@/phaser/battletd/model/GameState";
import { SpriteInfo, TILE_SIZE, tileKey } from "@/phaser/battletd/model/Common";
import { enemyTrait } from "@/phaser/battletd/model/DailyRules";
import { generateMap } from "@/phaser/battletd/model/MapGenerator";
import { findShortcuts, Shortcut } from "@/phaser/battletd/model/Shortcuts";
import { BattleTDGame } from "@/phaser/battletd/BattleTD";
import { isSupport, towerDefinitions, towerSpriteInfo } from "@/phaser/battletd/model/Towers";
import { surgeOf, towerContext, towerStats } from "@/phaser/battletd/model/Upgrades";
import { createAttackTower } from "@/phaser/battletd/gameobjects/abilities/createAttackTower";
import { AbilityTower } from "@/phaser/battletd/gameobjects/abilities/AbilityTower";
import { getTowerCard, RarityType } from "@/phaser/battletd/model/Cards";
import { Tower } from "@/phaser/battletd/gameobjects/Tower";
import { PlacedTower } from "@/phaser/battletd/gameobjects/PlacedTower";
import { SupportTower } from "@/phaser/battletd/gameobjects/SupportTower";
import { createClassicMap, createGeneratedMap, GameMap } from "@/phaser/battletd/scenes/GameMap";
import {
    bossDeath, coinPop, createEffectTextures, Depth, fireSpread, flyToBench, frostPulse, gift, groundFire, legendaryArrival, rallyPulse, shatter, shortcutMarks, soldBurst,
    spellBlast, surgeWave
} from "@/phaser/battletd/gameobjects/effects";
import { enemyImages } from "@/phaser/battletd/model/EnemyImages";
import { RelicId, SHATTER_DAMAGE } from "@/phaser/battletd/model/Relics";
import { abilityStrength, enemyDefinitions, EnemyRank, EnemyTrait, EnemyType, getEnemySheet, isLeader } from "@/phaser/battletd/model/Enemies";
import {BattleTDGameSimulator} from "@/phaser/battletd/model/GameSimulator";

// how far monsters can stray from the center of the path, which is three tiles wide
const LANE_WIDTH = 11;
const SHATTER_RADIUS = 40;
const MAX_SUMMON_COUNT = 3;
const WAVES_PER_SUMMON = 10;
const BOSS_HEAD_START_MILLIS = 2500;
const FIRE_SPREAD = { radius: 50, targets: 3, fraction: 0.5 };
const GROUND_FIRE = { tickMillis: 500, ticks: 6 };
const SPELL_RADIUS = 80;
const BIG_ATTACK_ENEMIES = 8;
const PATH_POINT_SPACING = 6;
// how far a tap can be off, for fingers
const TAP_RADIUS = 20;

export default class GameScene extends Phaser.Scene {

    private components!: ComponentSystem;
    public monsters!: Phaser.Physics.Arcade.Group;
    public towers!: Phaser.GameObjects.Group;
    public plots!: Phaser.GameObjects.Group;

    private monsterPath!: Phaser.Curves.Path;
    private map!: GameMap;
    private mapImage!: Phaser.GameObjects.RenderTexture;
    private spawnTimer: number = 0;
    private shortcuts!: Shortcut[];
    /** Shows the shortcuts while there are enemies that take them. */
    private shortcutMarks!: Phaser.GameObjects.Graphics;
    private stepMillis: number = 0;
    private lastGold: number = 0;
    private untilSurge: number = 0;
    /** Points along the path, all the same distance from each other. */
    public pathPoints!: Phaser.Math.Vector2[];

    private towersByTile: Map<string, PlacedTower> = new Map();
    private plotsByTile: Map<string, TowerPlot> = new Map();
    private rangeIndicator!: Phaser.GameObjects.Arc;
    private minRangeIndicator!: Phaser.GameObjects.Arc;
    private auraIndicator!: Phaser.GameObjects.Rectangle;
    private ghost!: Phaser.GameObjects.Sprite;
    /** Whether the current press has picked up a tower, so letting go is not a tap. */
    private pickedUp: boolean = false;

    public gameSimulator!: BattleTDGameSimulator;

    constructor() {
        super('game-scene')
    }

    preload() {
        this.load.image('bomb', bomb);
        this.load.image('bullet', bullet);
        this.load.image('bullet2', bullet2);
        this.load.image('pellet', pellet);
        this.load.image('pellet2', pellet2);
        this.load.spritesheet('fire', fire, { frameWidth: 8, frameHeight: 8 });
        this.load.spritesheet('blueFire', blueFire, { frameWidth: 20, frameHeight: 24 });
        this.load.image('star', star);
        this.load.image('plot', plot);
        this.load.image('tower', tower);
        Object.entries(enemyImages).forEach(([enemyType, image]) => {
            const { frameSize } = getEnemySheet(enemyType as EnemyType);
            this.load.spritesheet(enemyType, image, { frameWidth: frameSize, frameHeight: frameSize });
        });
        this.load.image('terrain', miniTerrainTileset);
        this.load.image('nature', miniNatureTileset);
        this.load.image('buildings', miniBuildingsTileset);
        this.load.image('saw', saw);
        this.load.image('mine', mine);
        this.load.spritesheet('towers', towers, { frameWidth: 16, frameHeight: 16 });
        this.load.tilemapTiledJSON('classic-map', classicMap);

        this.components = new ComponentSystem();
        // destroying the game (leaving the page, or starting over) emits DESTROY without a SHUTDOWN
        this.events.once(Phaser.Scenes.Events.DESTROY, () => {
            this.components.destroy();
            this.removeEventListeners();
        });
    }

    create() {
        createEffectTextures(this);
        this.textures.get('mine').setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.createAnimations();
        this.monsters = this.physics.add.group({ runChildUpdate: true });
        this.towers = this.add.group({ runChildUpdate: true });
        this.plots = this.add.group({ runChildUpdate: false });
        this.gameSimulator = (this.game as BattleTDGame).gameSimulator;
        this.gameSimulator.onGift = (from, to, text) => to.forEach(tile => gift(this, this.tileCenter(from), this.tileCenter(tile), text));
        this.createMap();
        this.createPlacementPreview();
        Object.keys(this.gameSimulator.gameState.mapState.towers).forEach(tile => this.addTower(tile)); // when picking up a running game
        this.handleGraphicsLoss();
        this.handleFastForward();

        eventBus.on(events.monsterReachedPathEnd, this.takeCastleDamage, this);
        eventBus.on(events.monsterKilled, this.monsterKilled, this);
        eventBus.on(events.leaderFreezesTowers, this.freezeTowers, this);
        eventBus.on(events.leaderSummons, this.summonMonsters, this);
        eventBus.on(events.leaderHastens, this.hastenMonsters, this);
        eventBus.on(events.leaderShields, this.shieldMonsters, this);
        eventBus.on(events.leaderHeals, this.healMonsters, this);
        eventBus.on(events.dragOverMap, this.dragOverMap, this);
        eventBus.on(events.dropOnMap, this.dropOnMap, this);
        eventBus.on(events.cancelDrag, this.cancelDrag, this);
        eventBus.on(events.pickUpTower, this.pickUpTower, this);
        eventBus.on(events.selectCard, this.selectCard, this);
        eventBus.on(events.moveCard, this.moveCard, this);
        eventBus.on(events.buyCard, this.buyCard, this);
        eventBus.on(events.refreshShop, this.refreshShop, this);
        eventBus.on(events.buyXp, this.buyXp, this);
        eventBus.on(events.sellSelected, this.sellSelected, this);
        eventBus.on(events.skipCooldown, this.skipCooldown, this);
        eventBus.on(events.toggleSpell, this.toggleSpell, this);
        eventBus.on(events.setBattleSpeed, this.setBattleSpeed, this);
        eventBus.on(events.pickRelic, this.pickRelic, this);
        eventBus.on(events.toggleShopLock, this.toggleShopLock, this);

        // Press, drag to adjust, release to build. This works the same for mouse and touch.
        const toPoint = ({ worldX, worldY }: Phaser.Input.Pointer) => ({ x: worldX, y: worldY });
        this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
            this.pickedUp = false;
            this.showPreview(toPoint(pointer));
        });
        // dragging a tower that is already on the map goes through the event bus instead
        this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => this.pickedUp || this.showPreview(toPoint(pointer)));
        this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => this.pickedUp || this.releaseAt(toPoint(pointer)));
        this.input.on(Phaser.Input.Events.GAME_OUT, this.hidePreview, this);
    }

    /** A phone can take the graphics away from a page, and give them back later. Nothing should happen in the meantime. */
    private handleGraphicsLoss() {
        this.game.renderer.on(Phaser.Renderer.Events.LOSE_WEBGL, () => this.scene.pause());
        this.game.renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, () => {
            this.drawMap(); // images are restored, but not what was drawn on the graphics card
            this.scene.resume();
        });
    }

    /**
     * Makes up for the extra time with extra steps before the normal one, instead of one big step. Towers would lose more
     * time between shots with that, and fast projectiles could skip over enemies.
     */
    private handleFastForward() {
        // tweens go by the clock on the wall otherwise, and towers reload with a tween
        this.events.on(Phaser.Scenes.Events.PRE_UPDATE, (time: number, delta: number) => this.stepMillis = delta);
        this.tweens.getDelta = () => this.stepMillis;

        this.game.events.on(Phaser.Core.Events.STEP, (time: number, delta: number) => {
            const extraTime = this.gameSimulator.gameState.battleSpeed - 1;
            const steps = Math.ceil(extraTime);
            for (let i = 0; i < steps && this.isBattling; i++) {
                this.sys.step(time, delta * extraTime / steps);
            }
        });
    }

    public get isBattling(): boolean {
        const { gameState: { waveState }, isGameOver } = this.gameSimulator;
        return waveState.phase == WavePhase.BattlePhase && !isGameOver && this.sys.isActive();
    }

    private setBattleSpeed(speed: number): void {
        this.gameSimulator.gameState.battleSpeed = speed;
    }

    /** Sends the enemies on the map back to the start of the path, for the next scene to pick up from there. */
    public recallMonsters() {
        const { waveState } = this.gameSimulator.gameState;
        this.setBattleSpeed(1); // nothing would notice the button being released in between
        waveState.spawnQueue.unshift(...(this.monsters.getChildren() as Monster[]).map(({ enemyType }) => enemyType));
        waveState.bosses = [];
    }

    private removeEventListeners() {
        eventBus.off(events.monsterReachedPathEnd, this.takeCastleDamage, this);
        eventBus.off(events.monsterKilled, this.monsterKilled, this);
        eventBus.off(events.leaderFreezesTowers, this.freezeTowers, this);
        eventBus.off(events.leaderSummons, this.summonMonsters, this);
        eventBus.off(events.leaderHastens, this.hastenMonsters, this);
        eventBus.off(events.leaderShields, this.shieldMonsters, this);
        eventBus.off(events.leaderHeals, this.healMonsters, this);
        eventBus.off(events.dragOverMap, this.dragOverMap, this);
        eventBus.off(events.dropOnMap, this.dropOnMap, this);
        eventBus.off(events.cancelDrag, this.cancelDrag, this);
        eventBus.off(events.pickUpTower, this.pickUpTower, this);
        eventBus.off(events.selectCard, this.selectCard, this);
        eventBus.off(events.moveCard, this.moveCard, this);
        eventBus.off(events.buyCard, this.buyCard, this);
        eventBus.off(events.refreshShop, this.refreshShop, this);
        eventBus.off(events.buyXp, this.buyXp, this);
        eventBus.off(events.sellSelected, this.sellSelected, this);
        eventBus.off(events.skipCooldown, this.skipCooldown, this);
        eventBus.off(events.toggleSpell, this.toggleSpell, this);
        eventBus.off(events.setBattleSpeed, this.setBattleSpeed, this);
        eventBus.off(events.pickRelic, this.pickRelic, this);
        eventBus.off(events.toggleShopLock, this.toggleShopLock, this);
    }

    createAnimations(): void {
        this.anims.create({
            key: 'fireAnim',
            frames: this.anims.generateFrameNumbers('fire', {}),
            frameRate: 10,
            repeat: -1,
        });
        this.anims.create({
            key: 'blueFireAnim',
            frames: this.anims.generateFrameNumbers('blueFire', {}),
            frameRate: 10,
            repeat: -1,
        });
        Object.values(EnemyType).forEach(enemyType => {
            const { columns, walkStart, walkFrames, rows } = getEnemySheet(enemyType);
            rows.forEach((direction, row) => this.anims.create({
                key: `${enemyType}Walk${direction}`,
                frames: this.anims.generateFrameNumbers(enemyType, {
                    start: row * columns + walkStart,
                    end: row * columns + walkStart + walkFrames - 1,
                }),
                frameRate: 8,
                repeat: -1,
            }));
        });
    }

    update(time: number, delta: number) {
        this.components.update(delta);

        const { playerState, waveState } = this.gameSimulator.gameState;
        const phaseBefore = waveState.phase;
        this.highlightCopies();
        this.applyWealth();
        this.gameSimulator.update(time, delta);
        if (phaseBefore == WavePhase.BattlePhase && waveState.phase == WavePhase.BuyPhase) {
            this.refreshTowers(); // some of them grow every round
        }
        if (playerState.movingTile != undefined && !this.gameSimulator.canMoveTowers) {
            this.cancelDrag(); // the battle started in the middle of it
        }

        if (this.gameSimulator.isGameOver) {
            this.hidePreview();
            this.scene.pause();
            return;
        }
        this.spawnMonsters(delta);
        this.updateSurge(delta);
        this.updateBosses();
        this.updateShortcutMarks();
    }

    /** Shows where the other copies are of the tower that is selected on the bench. */
    private highlightCopies() {
        const { bench, selectedCard } = this.gameSimulator.gameState.playerState;
        const selected = selectedCard == undefined ? undefined : bench[selectedCard];
        this.towersByTile.forEach(tower => {
            const { towerId, stars } = tower.instance;
            tower.setHighlight(towerId != selected?.towerId ? undefined : stars == selected.stars ? 'copy' : 'other-stars');
        });
    }

    /** With the Midas Cup, stats depend on the player's gold. */
    private applyWealth() {
        const { gold, relics } = this.gameSimulator.gameState.playerState;
        if (gold != this.lastGold && relics.includes(RelicId.MidasCup)) {
            this.refreshTowers();
        }
        this.lastGold = gold;
    }

    private traitOf(enemyType: EnemyType): EnemyTrait | undefined {
        return enemyTrait(enemyType, this.gameSimulator.gameState.rules.modifiers);
    }

    /** Players see where enemies are going to leap before the wave starts, in time to build there. */
    private updateShortcutMarks() {
        const { nextWave, spawnQueue } = this.gameSimulator.gameState.waveState;
        const leaps = (enemyType: EnemyType) => this.traitOf(enemyType) == EnemyTrait.Leaping;
        this.shortcutMarks.setVisible(nextWave.some(leaps) || spawnQueue.some(leaps)
            || (this.monsters.getChildren() as Monster[]).some(({ enemyType }) => leaps(enemyType)));
    }

    private spawnMonster(enemyType: EnemyType, pathProgress?: number) {
        const { rank } = enemyDefinitions[enemyType];
        const isBoss = rank == EnemyRank.Boss;
        const laneWidth = isLeader(rank) ? 0 : LANE_WIDTH;
        const { bossHpMultiplier, raidLeaderHpMultiplier, enemyHpMultiplier } = this.gameSimulator;
        const { x, y } = this.monsterPath.getStartPoint();
        const trait = this.traitOf(enemyType);
        const monster = new Monster(this, this.monsterPath, x, y, {
            enemyType,
            trait,
            hpMultiplier: isBoss ? bossHpMultiplier : rank == EnemyRank.RaidLeader ? raidLeaderHpMultiplier : enemyHpMultiplier,
            armor: this.gameSimulator.armor,
            shieldHits: this.gameSimulator.shieldHits,
            laneOffset: {
                x: Phaser.Math.Between(-laneWidth, laneWidth),
                y: Phaser.Math.Between(-laneWidth, laneWidth),
            },
            pathProgress,
            shortcut: trait == EnemyTrait.Leaping ? Phaser.Utils.Array.GetRandom(this.shortcuts) : undefined,
        });
        const depth = isBoss ? Depth.Boss : rank == EnemyRank.RaidLeader ? Depth.RaidLeader : Depth.Monster;
        this.monsters.add(monster.setDepth(depth + (monster.flying ? 0.5 : 0)));
    }

    /** Whether there are enough enemies on the map for something that takes long to recharge. */
    public get isWorthBigAttack(): boolean {
        const { bosses, spawnQueue } = this.gameSimulator.gameState.waveState;
        return this.isBattling && this.monsters.getLength() >= (bosses.length > 0 || spawnQueue.length == 0 ? 1 : BIG_ATTACK_ENEMIES);
    }

    /** All towers attack faster for a while when one of them has that power. Several of those don't do it more often. */
    private updateSurge(delta: number) {
        this.untilSurge -= delta;
        if (this.untilSurge > 0 || !this.isWorthBigAttack) {
            return;
        }
        const [best] = [...this.towersByTile.values()]
            .flatMap(tower => ({ tower, surge: surgeOf(tower.instance) }))
            .sort((a, b) => (b.surge?.fireRate ?? 0) - (a.surge?.fireRate ?? 0));
        if (!best?.surge) {
            return;
        }
        const { fireRate, duration, interval } = best.surge;
        this.untilSurge = interval;
        surgeWave(this, best.tower);
        this.towersByTile.forEach(tower => tower instanceof Tower && tower.startSurge(fireRate, duration));
    }

    /** Lets the UI know about the bosses, but only when there is something new to show. */
    private updateBosses() {
        const { waveState } = this.gameSimulator.gameState;
        const bosses = (this.monsters.getChildren() as Monster[])
            .filter(monster => monster.rank == EnemyRank.Boss)
            .map(({ enemyType, hpFraction }) => ({ enemyType, hpPercent: Math.ceil(100 * hpFraction) }));
        const changed = bosses.length != waveState.bosses.length
            || bosses.some(({ hpPercent }, i) => hpPercent != waveState.bosses[i].hpPercent);
        if (changed) {
            waveState.bosses = bosses;
        }
    }

    private freezeTowers(leader: Monster) {
        const { radius, freezeMillis, maxFrozenTowers } = abilityStrength(leader.rank);
        frostPulse(this, leader, radius);
        [...this.towersByTile.values()]
            .map(tower => ({ tower, distance: Phaser.Math.Distance.BetweenPoints(tower, leader) }))
            .filter(({ distance }) => distance <= radius)
            .sort((a, b) => a.distance - b.distance)
            .slice(0, maxFrozenTowers)
            .forEach(({ tower }) => tower.freeze(freezeMillis));
    }

    private hastenMonsters(leader: Monster) {
        const { haste } = abilityStrength(leader.rank);
        this.rally(leader, 0xffe14a, monster => monster.hasten(haste));
    }

    private shieldMonsters(leader: Monster) {
        const { shieldHits } = abilityStrength(leader.rank);
        this.rally(leader, 0xc8ecff, monster => monster.shield(shieldHits));
    }

    private healMonsters(leader: Monster) {
        const { heal } = abilityStrength(leader.rank);
        this.rally(leader, 0x7ddc5a, monster => monster.heal(heal));
    }

    /** Helps everything around a leader, but not the leader itself. */
    private rally(leader: Monster, color: number, help: (monster: Monster) => void) {
        const { radius } = abilityStrength(leader.rank);
        rallyPulse(this, leader, radius, color);
        this.monstersWithin(leader, radius).forEach(({ monster }) => monster != leader && help(monster));
    }

    private summonMonsters(leader: Monster, enemyType: EnemyType) {
        const { waveNumber } = this.gameSimulator.gameState.waveState;
        const count = Math.min(MAX_SUMMON_COUNT, 1 + Math.floor(waveNumber / WAVES_PER_SUMMON));
        for (let i = 0; i < count; i++) {
            this.spawnMonster(enemyType, leader.pathProgress);
        }
        this.gameSimulator.enemiesSummoned(count);
    }

    /** Sends out the current wave one monster at a time. */
    private spawnMonsters(delta: number) {
        const { phase, spawnQueue } = this.gameSimulator.gameState.waveState;
        if (phase != WavePhase.BattlePhase) {
            this.spawnTimer = 0;
            return;
        }
        this.spawnTimer -= delta;
        if (this.spawnTimer <= 0 && spawnQueue.length > 0) {
            const enemyType = spawnQueue.shift()!;
            this.spawnMonster(enemyType);
            const isBoss = enemyDefinitions[enemyType].rank == EnemyRank.Boss;
            this.spawnTimer += isBoss ? BOSS_HEAD_START_MILLIS : this.gameSimulator.spawnIntervalMillis;
        }
    }

    private createMap() {
        const { rules: { daily }, mapState } = this.gameSimulator.gameState;
        this.map = daily ? createGeneratedMap(this, generateMap(daily.theme, daily.seed)) : createClassicMap(this);
        const width = this.map.columns * TILE_SIZE;
        const height = this.map.rows * TILE_SIZE;
        // the canvas can have more pixels than the map, to stay sharp on a phone
        this.cameras.main.setZoom(this.scale.width / width).centerOn(width / 2, height / 2);
        this.physics.world.setBounds(0, 0, width, height);

        // The map never moves, so its thousands of tiles are drawn to a texture once instead of on every frame.
        // The hidden layers are still used to look up what is on a tile.
        this.mapImage = this.add.renderTexture(0, 0, width, height).setOrigin(0);
        this.mapImage.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.drawMap();

        const [start, ...corners] = this.map.path;
        this.monsterPath = new Phaser.Curves.Path(start.x, start.y);
        corners.forEach(({ x, y }) => this.monsterPath.lineTo(x!, y!));

        this.shortcuts = findShortcuts(this.map.path as Phaser.Math.Vector2[]);
        this.shortcutMarks = shortcutMarks(this, this.shortcuts);

        this.pathPoints = this.monsterPath.getSpacedPoints(Math.round(this.monsterPath.getLength() / PATH_POINT_SPACING));

        this.map.plots.forEach(({ x, y }) => {
            const plot = new TowerPlot(this, x!, y!);
            this.plots.add(plot);
            this.plotsByTile.set(this.toTile(plot).key, plot);
        });
        mapState.plots = [...this.plotsByTile.keys()];
    }

    private drawMap() {
        this.mapImage.clear();
        this.map.layers.forEach(layer => this.mapImage.draw(layer));
        this.mapImage.render();
    }

    private createPlacementPreview() {
        this.rangeIndicator = this.add.circle(0, 0, 1, 0xffffff, 0.15).setDepth(Depth.Overlay).setVisible(false);
        this.minRangeIndicator = this.add.circle(0, 0, 1, 0xff4444, 0.2).setDepth(Depth.Overlay).setVisible(false);
        this.ghost = this.add.sprite(0, 0, 'towers').setDepth(Depth.Overlay).setAlpha(0.8).setVisible(false);
        this.auraIndicator = this.add.rectangle(0, 0, 1, 1).setDepth(Depth.Overlay).setVisible(false);
    }

    /** The map tile under a point, along with the coordinates of that tile's center. */
    private toTile({ x, y }: Phaser.Types.Math.Vector2Like) {
        const col = Math.floor(x / TILE_SIZE);
        const row = Math.floor(y / TILE_SIZE);
        return { col, row, key: tileKey(col, row), x: (col + 0.5) * TILE_SIZE, y: (row + 0.5) * TILE_SIZE };
    }

    private tileCenter(key: string): Phaser.Types.Math.Vector2Like {
        const [col, row] = key.split(",").map(Number);
        return { x: (col + 0.5) * TILE_SIZE, y: (row + 0.5) * TILE_SIZE };
    }

    private canBuildAt(col: number, row: number): boolean {
        return col >= 0 && row >= 0 && col < this.map.columns && row < this.map.rows
            && this.map.isBuildable(col, row)
            && !this.towersByTile.has(tileKey(col, row));
    }

    /** With a card selected, preview the tower at this point. Otherwise show the range of the selected tower. */
    private showPreview(point: Phaser.Types.Math.Vector2Like) {
        const { gameState } = this.gameSimulator;
        const { selectedCard, movingTile, bench, aimingSpell } = gameState.playerState;
        if (aimingSpell) {
            this.showRange(point, SPELL_RADIUS, 0xc070ff);
            return;
        }
        const tower = movingTile != undefined ? gameState.mapState.towers[movingTile]
            : selectedCard != undefined ? bench[selectedCard] : undefined;
        if (!tower) {
            this.ghost.setVisible(false);
            this.showTowerRange();
            return;
        }
        const tile = this.toTile(point);
        const { towerId, roundsSurvived } = tower;
        const sprite = towerSpriteInfo(towerId, roundsSurvived);
        const canBuild = this.canBuildAt(tile.col, tile.row) && (movingTile != undefined || !this.gameSimulator.atTowerLimit);
        const boosted = canBuild && this.plotsByTile.has(tile.key);
        const color = !canBuild ? 0xff4444 : boosted ? 0xffd84a : 0xffffff;
        this.ghost
            .setTexture(sprite.texture, sprite.frame)
            .setPosition(tile.x, tile.y)
            .setTint(canBuild ? 0xffffff : 0xff4444)
            .setVisible(true);
        const { range, minRange } = towerStats(tower, towerContext(gameState, tile.key), boosted);
        if (isSupport(towerDefinitions[towerId])) {
            this.showAura(tile, range, color);
        } else {
            this.showRange(tile, range, color, minRange);
        }
    }

    /** The range of the selected tower, or nothing. */
    private showTowerRange() {
        const { selectedTile } = this.gameSimulator.gameState.playerState;
        const tower = selectedTile ? this.towersByTile.get(selectedTile) : undefined;
        if (tower instanceof SupportTower) {
            this.showAura(tower, tower.range, 0xffe9a0);
        } else {
            this.showRange(tower ?? { x: 0, y: 0 }, tower?.range, 0xffffff, tower?.minRange);
        }
    }

    /** Support towers count in tiles, so what they reach is a square. */
    private showAura({ x, y }: Phaser.Types.Math.Vector2Like, reach: number, color: number) {
        this.showRange({ x, y }, undefined, color);
        this.auraIndicator.setPosition(x, y).setSize(2 * reach, 2 * reach).setOrigin(0.5)
            .setFillStyle(color, 0.2).setStrokeStyle(1.5, color, 0.8).setVisible(true);
    }

    private showRange({ x, y }: Phaser.Types.Math.Vector2Like, range: number | undefined, color: number, minRange: number = 0) {
        this.auraIndicator.setVisible(false);
        this.rangeIndicator.setVisible(range != undefined);
        this.minRangeIndicator.setVisible(range != undefined && minRange > 0).setPosition(x, y).setRadius(minRange);
        if (range != undefined) {
            const { width, height } = this.physics.world.bounds;
            // enough to cover all of the map from anywhere on it
            this.rangeIndicator.setPosition(x, y).setRadius(Math.min(range, width + height)).setFillStyle(color, 0.15).setStrokeStyle(1.5, color, 0.8);
        }
    }

    private hidePreview() {
        this.ghost.setVisible(false);
        this.showTowerRange();
    }

    private monsterKilled(monster: Monster): void {
        this.gameSimulator.enemyKilled(monster.enemyType);
        this.spreadFire(monster);
        this.shatterSlowed(monster);
        if (monster.rank == EnemyRank.Boss) {
            bossDeath(this, monster);
        }
    }

    /** With the Shatterstone, enemies that die while slowed hurt the ones around them. That can set off a chain. */
    private shatterSlowed(from: Monster) {
        const { relics } = this.gameSimulator.gameState.playerState;
        if (!relics.includes(RelicId.Shatterstone) || !from.isSlowed || from.rank == EnemyRank.Boss) {
            return;
        }
        shatter(this, from, SHATTER_RADIUS);
        this.monstersWithin(from, SHATTER_RADIUS)
            .filter(({ monster }) => monster.hpFraction > 0) // the ones that are dying right now have had their turn
            .forEach(({ monster }) => monster.takeDamage(from.fullHealth * SHATTER_DAMAGE));
    }

    /** Trade towers earn gold by killing. */
    public payForKill(monster: Monster, fraction: number) {
        if (fraction > 0 && this.gameSimulator.payForKill(fraction) > 0) {
            coinPop(this, monster);
        }
    }

    private takeCastleDamage(monster: Monster): void {
        this.gameSimulator.enemyReachedCastle(monster.castleDmg);
        if (monster.rank == EnemyRank.Boss) {
            this.cameras.main.shake(400, 0.015);
        }
    }

    private selectCard(selectedIndex: number | undefined): void {
        this.gameSimulator.gameState.playerState.selectedCard = selectedIndex;
        this.gameSimulator.gameState.playerState.selectedTile = undefined;
        this.gameSimulator.gameState.playerState.aimingSpell = false;
        this.setPlotsHighlighted(selectedIndex != undefined);
        this.hidePreview();
    }

    private moveCard(from: number, to: number): void {
        this.gameSimulator.moveCard(from, to);
    }

    private setPlotsHighlighted(highlighted: boolean) {
        this.plotsByTile.forEach(plot => plot.setHighlightVisible(highlighted));
    }

    private buyCard(shopIndex: number): void {
        this.gameSimulator.buyCard(shopIndex);
        this.combineTowers();
    }

    /** Clears the ones that became part of a tower on the bench. */
    private combineTowers() {
        this.removeMissingTowers((tower, sprite) => flyToBench(this, tower, sprite.texture, sprite.frame));
    }

    /** Clears towers off the map that the simulator has taken away: combined or sold. */
    private removeMissingTowers(animate: (tower: PlacedTower, sprite: SpriteInfo) => void) {
        const { mapState, playerState } = this.gameSimulator.gameState;
        this.towersByTile.forEach((tower, key) => {
            if (mapState.towers[key]) {
                return;
            }
            animate(tower, tower.spriteInfo);
            this.towersByTile.delete(key);
            this.plotsByTile.get(key)?.vacate();
            tower.destroy();
        });
        this.refreshTowers();
        this.setPlotsHighlighted(playerState.selectedCard != undefined);
        this.hidePreview();
    }

    private refreshTowers() {
        this.towersByTile.forEach(tower => tower.refreshStats());
    }

    private toggleSpell(): void {
        this.gameSimulator.toggleSpell();
        this.setPlotsHighlighted(false);
        this.hidePreview();
    }

    private castSpell(at: Phaser.Types.Math.Vector2Like): void {
        const damageByRank = this.gameSimulator.castSpell();
        this.hidePreview();
        if (!damageByRank) {
            return;
        }
        spellBlast(this, at as Phaser.Math.Vector2, SPELL_RADIUS);
        this.monstersWithin(at, SPELL_RADIUS).forEach(({ monster }) => monster.takeFraction(damageByRank(monster.rank)));
    }

    private pickRelic(relic: RelicId): void {
        this.gameSimulator.pickRelic(relic);
        this.refreshTowers();
    }

    public monstersWithin(at: Phaser.Types.Math.Vector2Like, radius: number): { monster: Monster, distance: number }[] {
        return (this.monsters.getChildren() as Monster[])
            .map(monster => ({ monster, distance: Phaser.Math.Distance.BetweenPoints(monster, at) }))
            .filter(({ distance }) => distance <= radius);
    }

    /** Sets the ground on fire, which hurts everything that walks over it. */
    public burnGround(at: Phaser.Math.Vector2, radius: number, damage: number, deal: (monster: Monster, damage: number) => void) {
        const { tickMillis, ticks } = GROUND_FIRE;
        groundFire(this, at, radius, tickMillis * ticks);
        this.time.addEvent({
            delay: tickMillis,
            repeat: ticks - 1,
            callback: () => this.monstersWithin(at, radius)
                .filter(({ monster }) => !monster.flying)
                .forEach(({ monster }) => deal(monster, damage)),
        });
    }

    /** An enemy that dies while burning passes the fire on to the ones closest to it. */
    private spreadFire(from: Monster) {
        const { damage, deal } = from.remainingBurn;
        if (!deal || damage < 1) {
            return;
        }
        const { radius, targets, fraction } = FIRE_SPREAD;
        const closest = this.monstersWithin(from, radius)
            .filter(({ monster }) => monster != from)
            .sort((a, b) => a.distance - b.distance)
            .slice(0, targets);
        if (closest.length > 0) {
            fireSpread(this, from);
            closest.forEach(({ monster }) => monster.applyBurn(damage * fraction, deal));
        }
    }

    private buyXp(): void {
        this.gameSimulator.buyXp();
    }

    private sellSelected(): void {
        this.gameSimulator.sellSelected();
        this.removeMissingTowers(tower => soldBurst(this, tower));
    }

    private skipCooldown(): void {
        this.gameSimulator.skipCooldown();
    }

    private refreshShop(): void {
        this.gameSimulator.buyShopRefresh();
    }

    private toggleShopLock(): void {
        this.gameSimulator.toggleShopLock();
    }

    /** The point on the map under a point in the browser window. */
    private toMapPoint({ clientX, clientY }: { clientX: number, clientY: number }): Phaser.Math.Vector2 | undefined {
        const { left, top, width, height } = this.game.canvas.getBoundingClientRect();
        const [x, y] = [(clientX - left) / width, (clientY - top) / height];
        return x < 0 || y < 0 || x > 1 || y > 1 ? undefined
            : this.cameras.main.getWorldPoint(x * this.scale.width, y * this.scale.height);
    }

    /** Without a point, it is being dragged over something else. */
    private dragOverMap(at?: { clientX: number, clientY: number }): void {
        const point = at && this.toMapPoint(at);
        if (point) {
            this.showPreview(point);
        } else {
            this.hidePreview();
        }
    }

    private dropOnMap(at: { clientX: number, clientY: number }): void {
        const point = this.toMapPoint(at);
        if (point) {
            this.releaseAt(point);
        }
        this.cancelDrag();
    }

    /** Whatever was being dragged goes back to where it came from. */
    private cancelDrag(): void {
        const { playerState } = this.gameSimulator.gameState;
        playerState.selectedCard = undefined;
        playerState.aimingSpell = false;
        if (playerState.movingTile != undefined) {
            this.towersByTile.get(playerState.movingTile)?.setAlpha(1);
            playerState.movingTile = undefined;
            playerState.selectedTile = undefined;
        }
        this.setPlotsHighlighted(false);
        this.hidePreview();
    }

    private pickUpTower(at: { clientX: number, clientY: number }): void {
        const { playerState } = this.gameSimulator.gameState;
        const point = this.toMapPoint(at);
        const tile = point && this.towerNear(point);
        // with something else in hand, this is a press to put that down
        if (tile == undefined || playerState.selectedCard != undefined || playerState.aimingSpell || !this.gameSimulator.canMoveTowers) {
            return;
        }
        this.pickedUp = true;
        playerState.movingTile = tile;
        playerState.selectedTile = tile;
        this.towersByTile.get(tile)!.setAlpha(0.4);
        this.setPlotsHighlighted(true);
    }

    /** The tower at or right next to a point, so that it is easy to hit with a finger. */
    private towerNear(point: Phaser.Types.Math.Vector2Like): string | undefined {
        const { key } = this.toTile(point);
        if (this.towersByTile.has(key)) {
            return key;
        }
        return [...this.towersByTile]
            .map(([tile, tower]) => ({ tile, distance: Phaser.Math.Distance.BetweenPoints(tower, point) }))
            .filter(({ distance }) => distance <= TAP_RADIUS)
            .sort((a, b) => a.distance - b.distance)[0]?.tile;
    }

    /** Build the selected card here, or without one, select the tower standing here. */
    private releaseAt(point: Phaser.Types.Math.Vector2Like): void {
        const { playerState } = this.gameSimulator.gameState;
        if (playerState.aimingSpell) {
            this.castSpell(point);
            return;
        }
        if (playerState.movingTile != undefined) {
            this.moveTower(playerState.movingTile, point);
            return;
        }
        if (playerState.selectedCard == undefined) {
            const tapped = this.towerNear(point);
            // tapping it again puts its details away
            playerState.selectedTile = tapped == playerState.selectedTile ? undefined : tapped;
            this.showTowerRange();
            return;
        }
        const tile = this.toTile(point);
        if (!this.canBuildAt(tile.col, tile.row)) {
            return;
        }
        if (!this.gameSimulator.placeSelectedCard(tile.key)) {
            return;
        }
        const tower = this.addTower(tile.key);
        if (getTowerCard(tower.instance.towerId)?.rarity == RarityType.Legendary) {
            legendaryArrival(this, tower);
            if (tower instanceof AbilityTower) {
                tower.arrive();
            }
        }
        this.combineTowers(); // it may have copied one that the player already had two of
    }

    private moveTower(from: string, point: Phaser.Types.Math.Vector2Like): void {
        const tile = this.toTile(point);
        if (!this.canBuildAt(tile.col, tile.row) || !this.gameSimulator.moveTower(from, tile.key)) {
            return;
        }
        const tower = this.towersByTile.get(from)!;
        this.towersByTile.delete(from);
        this.plotsByTile.get(from)?.vacate();
        this.towersByTile.set(tile.key, tower.setAlpha(1));
        tower.relocate(tile, tile.key, this.plotsByTile.has(tile.key));
        this.prepareGround(tile.key);
        this.refreshTowers();
    }

    /** Makes room for a tower. */
    private prepareGround(key: string): void {
        this.plotsByTile.get(key)?.occupy();
        const [col, row] = key.split(",").map(Number);
        if (this.map.nature.hasTileAt(col, row)) {
            this.map.nature.removeTileAt(col, row); // clear the trees
            this.drawMap();
        }
    }

    /** Shows a tower of the game state on the map. */
    private addTower(key: string): PlacedTower {
        const instance = this.gameSimulator.gameState.mapState.towers[key];
        const [col, row] = key.split(",").map(Number);
        const tile = this.toTile({ x: col * TILE_SIZE, y: row * TILE_SIZE });
        this.prepareGround(key);

        const props = { instance, boosted: this.plotsByTile.has(key), tile: key };
        const definition = towerDefinitions[instance.towerId];
        const tower = isSupport(definition)
            ? new SupportTower(this, tile.x, tile.y, props)
            : createAttackTower(this, tile.x, tile.y, props, definition);
        this.towers.add(tower);
        this.towersByTile.set(key, tower);
        this.refreshTowers();
        return tower;
    }
}
