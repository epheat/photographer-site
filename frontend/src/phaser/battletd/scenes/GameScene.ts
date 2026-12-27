import Phaser from 'phaser'
import miniTerrainTileset from "@/phaser/battletd/assets/tiles/miniworld/terrain.png";
import miniBuildingsTileset from "@/phaser/battletd/assets/tiles/miniworld/buildings.png";
import miniNatureTileset from "@/phaser/battletd/assets/tiles/miniworld/nature.png";
import miniThingsTileset from "@/phaser/battletd/assets/tiles/miniworld/things.png";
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
import map1 from "@/phaser/battletd/tiled/map1.json";
import map2 from "@/phaser/battletd/tiled/map2.json";
import map3 from "@/phaser/battletd/tiled/map3.json";
import ComponentSystem from "@/phaser/battletd/system/ComponentSystem";
import { TowerPlot } from "@/phaser/battletd/gameobjects/TowerPlot";
import { Monster } from "@/phaser/battletd/gameobjects/Monster";
import { eventBus, events } from "@/phaser/battletd/events/EventBus";
import { tileKey, WavePhase } from "@/phaser/battletd/model/GameState";
import { SpriteInfo } from "@/phaser/battletd/model/Common";
import { BattleTDGame } from "@/phaser/battletd/BattleTD";
import { towerDefinitions, towerSpriteInfos } from "@/phaser/battletd/model/Towers";
import { levelForXp, MAX_LEVEL, towerContext, towerStats, xpForLevel } from "@/phaser/battletd/model/Upgrades";
import { Tower } from "@/phaser/battletd/gameobjects/Tower";
import { bossDeath, createEffectTextures, Depth, fireSpread, flyToBench, frostPulse, groundFire, soldBurst, spellBlast } from "@/phaser/battletd/gameobjects/effects";
import { enemyImages } from "@/phaser/battletd/model/EnemyImages";
import { RelicId } from "@/phaser/battletd/model/Relics";
import { enemyDefinitions, EnemyRank, EnemyType, getEnemySheet } from "@/phaser/battletd/model/Enemies";
import {BattleTDGameSimulator} from "@/phaser/battletd/model/GameSimulator";

const TILE_SIZE = 16;
// how far monsters can stray from the center of the path, which is three tiles wide
const LANE_WIDTH = 11;
const FREEZE_RADIUS = 110;
const FREEZE_MILLIS = 2000;
const SUMMON_COUNT = 3;
const BOSS_HEAD_START_MILLIS = 2500;
const FIRE_SPREAD = { radius: 50, targets: 3, fraction: 0.5 };
const GROUND_FIRE = { tickMillis: 500, ticks: 6 };
const SPELL_RADIUS = 80;
// tile ids in map3: water shows wherever the base is water and isn't fully covered by grass
const WATER_TILE = 226;
const FULL_GRASS_TILE = 52;

export default class GameScene extends Phaser.Scene {

    private components!: ComponentSystem;
    public monsters!: Phaser.Physics.Arcade.Group;
    public towers!: Phaser.GameObjects.Group;
    public plots!: Phaser.GameObjects.Group;

    private monsterPath!: Phaser.Curves.Path;
    private monsterPathStart!: Phaser.Types.Tilemaps.TiledObject;

    private map!: Phaser.Tilemaps.Tilemap;
    private mapLayers!: Phaser.Tilemaps.TilemapLayer[];
    private mapImage!: Phaser.GameObjects.RenderTexture;
    private spawnTimer: number = 0;

    private towersByTile: Map<string, Tower> = new Map();
    private plotsByTile: Map<string, TowerPlot> = new Map();
    private rangeIndicator!: Phaser.GameObjects.Arc;
    private minRangeIndicator!: Phaser.GameObjects.Arc;
    private towerLabel!: Phaser.GameObjects.Text;
    private hoveredTower?: Tower;
    private ghost!: Phaser.GameObjects.Sprite;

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
        this.load.spritesheet('buildings_sprites', miniBuildingsTileset, { frameWidth: 16, frameHeight: 16 });
        this.load.spritesheet('nature_sprites', miniNatureTileset, { frameWidth: 16, frameHeight: 16 });
        this.load.spritesheet('things_sprites', miniThingsTileset, { frameWidth: 16, frameHeight: 16 });
        this.load.tilemapTiledJSON('map1', map1);
        this.load.tilemapTiledJSON('map2', map2);
        this.load.tilemapTiledJSON('map3', map3);

        this.components = new ComponentSystem();
        // destroying the game (leaving the page, or starting over) emits DESTROY without a SHUTDOWN
        this.events.once(Phaser.Scenes.Events.DESTROY, () => {
            this.components.destroy();
            this.removeEventListeners();
        });
    }

    create() {
        createEffectTextures(this);
        this.createAnimations();
        this.monsters = this.physics.add.group({ runChildUpdate: true });
        this.towers = this.add.group({ runChildUpdate: true });
        this.plots = this.add.group({ runChildUpdate: false });
        this.createMap3();
        this.createPlacementPreview();

        this.gameSimulator = (this.game as BattleTDGame).gameSimulator;
        eventBus.on(events.monsterReachedPathEnd, this.takeCastleDamage, this);
        eventBus.on(events.monsterKilled, this.monsterKilled, this);
        eventBus.on(events.bossFreezesTowers, this.freezeTowers, this);
        eventBus.on(events.bossSummons, this.summonMonsters, this);
        eventBus.on(events.selectCard, this.selectCard, this);
        eventBus.on(events.buyCard, this.buyCard, this);
        eventBus.on(events.refreshShop, this.refreshShop, this);
        eventBus.on(events.buyXp, this.buyXp, this);
        eventBus.on(events.sellSelected, this.sellSelected, this);
        eventBus.on(events.skipCooldown, this.skipCooldown, this);
        eventBus.on(events.toggleSpell, this.toggleSpell, this);
        eventBus.on(events.pickRelic, this.pickRelic, this);
        eventBus.on(events.toggleShopLock, this.toggleShopLock, this);

        // Press, drag to adjust, release to build. This works the same for mouse and touch.
        this.input.on(Phaser.Input.Events.POINTER_DOWN, this.showPreview, this);
        this.input.on(Phaser.Input.Events.POINTER_MOVE, this.showPreview, this);
        this.input.on(Phaser.Input.Events.POINTER_UP, this.releasePointer, this);
        this.input.on(Phaser.Input.Events.GAME_OUT, this.hidePreview, this);
    }

    private removeEventListeners() {
        eventBus.off(events.monsterReachedPathEnd, this.takeCastleDamage, this);
        eventBus.off(events.monsterKilled, this.monsterKilled, this);
        eventBus.off(events.bossFreezesTowers, this.freezeTowers, this);
        eventBus.off(events.bossSummons, this.summonMonsters, this);
        eventBus.off(events.selectCard, this.selectCard, this);
        eventBus.off(events.buyCard, this.buyCard, this);
        eventBus.off(events.refreshShop, this.refreshShop, this);
        eventBus.off(events.buyXp, this.buyXp, this);
        eventBus.off(events.sellSelected, this.sellSelected, this);
        eventBus.off(events.skipCooldown, this.skipCooldown, this);
        eventBus.off(events.toggleSpell, this.toggleSpell, this);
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
            const { columns, walkStart, rows } = getEnemySheet(enemyType);
            rows.forEach((direction, row) => this.anims.create({
                key: `${enemyType}Walk${direction}`,
                frames: this.anims.generateFrameNumbers(enemyType, {
                    start: row * columns + walkStart,
                    end: row * columns + walkStart + 3,
                }),
                frameRate: 8,
                repeat: -1,
            }));
        });
    }

    update(time: number, delta: number) {
        this.components.update(delta);

        const { waveState } = this.gameSimulator.gameState;
        const phaseBefore = waveState.phase;
        this.gameSimulator.update(time, delta);
        if (phaseBefore == WavePhase.BattlePhase && waveState.phase == WavePhase.BuyPhase) {
            this.refreshTowers(); // some of them grow every round
        }

        if (this.gameSimulator.isGameOver) {
            this.hidePreview();
            this.scene.pause();
            return;
        }
        this.spawnMonsters(delta);
        this.updateBosses();
        this.updateTowerLabel();
    }

    private spawnMonster(enemyType: EnemyType, pathProgress?: number) {
        const isBoss = enemyDefinitions[enemyType].rank == EnemyRank.Boss;
        const laneWidth = isBoss ? 0 : LANE_WIDTH;
        const monster = new Monster(this, this.monsterPath, this.monsterPathStart.x!, this.monsterPathStart.y!, {
            enemyType,
            hpMultiplier: isBoss ? this.gameSimulator.bossHpMultiplier : this.gameSimulator.enemyHpMultiplier,
            armor: this.gameSimulator.armor,
            shieldHits: this.gameSimulator.shieldHits,
            laneOffset: {
                x: Phaser.Math.Between(-laneWidth, laneWidth),
                y: Phaser.Math.Between(-laneWidth, laneWidth),
            },
            pathProgress,
        });
        this.monsters.add(monster.setDepth(isBoss ? Depth.Boss : Depth.Monster));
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

    private freezeTowers(boss: Monster) {
        frostPulse(this, boss, FREEZE_RADIUS);
        this.towersByTile.forEach(tower => {
            if (Phaser.Math.Distance.BetweenPoints(tower, boss) <= FREEZE_RADIUS) {
                tower.freeze(FREEZE_MILLIS);
            }
        });
    }

    private summonMonsters(boss: Monster, enemyType: EnemyType) {
        for (let i = 0; i < SUMMON_COUNT; i++) {
            this.spawnMonster(enemyType, boss.pathProgress);
        }
        this.gameSimulator.enemiesSummoned(SUMMON_COUNT);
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

    private createMap3() {
        const map = this.make.tilemap({ key: 'map3', tileWidth: 16, tileHeight: 16 });
        this.map = map;
        const terrainTileset = map.addTilesetImage('terrain', 'terrain');
        const buildingsTileset = map.addTilesetImage('buildings', 'buildings');
        const natureTileset = map.addTilesetImage('nature', 'nature');
        // The map never moves, so its thousands of tiles are drawn to a texture once instead of on every frame.
        // The hidden layers are still used to look up what is on a tile.
        this.mapLayers = [
            map.createLayer('Base', terrainTileset!, 0, 0),
            map.createLayer('Coast', terrainTileset!, 0, 0),
            map.createLayer('Grass', terrainTileset!, 0, 0),
            map.createLayer('Mountain', terrainTileset!, 0, 0),
            map.createLayer('MountainTop', terrainTileset!, 0, 0),
            map.createLayer('Nature', natureTileset!, 0, 0),
            map.createLayer('Path', terrainTileset!, 0, 0),
            map.createLayer('Castle', buildingsTileset!, 0, 0),
        ].map(layer => layer!.setVisible(false));
        this.mapImage = this.add.renderTexture(0, 0, map.widthInPixels, map.heightInPixels).setOrigin(0);
        this.drawMap();
        const monsterPathLayer = map.getObjectLayer('MonsterPath');
        this.monsterPathStart = monsterPathLayer?.objects[0]!;
        this.monsterPath = new Phaser.Curves.Path(this.monsterPathStart!.x, this.monsterPathStart!.y);
        for (let i = 1; i < monsterPathLayer?.objects.length!; i++) {
            this.monsterPath.lineTo(monsterPathLayer?.objects[i].x!, monsterPathLayer?.objects[i].y!);
        }

        // https://newdocs.phaser.io/docs/3.60.0/focus/Phaser.Tilemaps.Tilemap-createFromObjects
        this.plots.addMultiple(map.createFromObjects('Towers', { classType: TowerPlot, key: 'plot' }));
        this.plots.getChildren().forEach(child => {
            const plot = child as TowerPlot;
            this.plotsByTile.set(this.toTile(plot).key, plot);
        });
    }

    private drawMap() {
        this.mapImage.clear();
        this.mapLayers.forEach(layer => this.mapImage.draw(layer));
    }

    private createPlacementPreview() {
        this.rangeIndicator = this.add.circle(0, 0, 1, 0xffffff, 0.15).setDepth(Depth.Overlay).setVisible(false);
        this.minRangeIndicator = this.add.circle(0, 0, 1, 0xff4444, 0.2).setDepth(Depth.Overlay).setVisible(false);
        this.ghost = this.add.sprite(0, 0, 'buildings_sprites').setDepth(Depth.Overlay).setAlpha(0.8).setVisible(false);
        this.towerLabel = this.add.text(0, 0, '', {
            fontFamily: 'sans-serif',
            fontSize: '12px',
            color: '#ffffff',
            backgroundColor: 'rgba(30, 28, 40, 0.85)',
            padding: { x: 6, y: 4 },
            align: 'center',
            resolution: 2,
        }).setOrigin(0.5, 0).setDepth(Depth.Overlay).setVisible(false);
    }

    /** The map tile under a point, along with the coordinates of that tile's center. */
    private toTile({ x, y }: { x: number, y: number }) {
        const col = Math.floor(x / TILE_SIZE);
        const row = Math.floor(y / TILE_SIZE);
        return { col, row, key: tileKey(col, row), x: (col + 0.5) * TILE_SIZE, y: (row + 0.5) * TILE_SIZE };
    }

    private canBuildAt(col: number, row: number): boolean {
        if (col < 0 || row < 0 || col >= this.map.width || row >= this.map.height) {
            return false;
        }
        const isWater = this.map.getTileAt(col, row, true, 'Base')?.index == WATER_TILE
            && this.map.getTileAt(col, row, true, 'Grass')?.index != FULL_GRASS_TILE;
        return !isWater
            && !this.map.hasTileAt(col, row, 'Path')
            && !this.map.hasTileAt(col, row, 'Castle')
            && !this.towersByTile.has(tileKey(col, row));
    }

    /** With a card selected, preview the tower under the pointer. Otherwise show the range of the tower being pointed at. */
    private showPreview(pointer: Phaser.Input.Pointer) {
        const { selectedCard, bench } = this.gameSimulator.gameState.playerState;
        const tile = this.toTile(pointer);
        if (this.gameSimulator.gameState.playerState.aimingSpell) {
            this.showRange({ x: pointer.x, y: pointer.y }, SPELL_RADIUS, 0xc070ff);
            return;
        }
        if (selectedCard == undefined) {
            this.ghost.setVisible(false);
            this.hoveredTower = this.towersByTile.get(tile.key);
            this.showTowerRange();
            return;
        }
        this.hoveredTower = undefined;
        const { towerId } = bench[selectedCard];
        const canBuild = this.canBuildAt(tile.col, tile.row) && !this.gameSimulator.atTowerLimit;
        const boosted = canBuild && this.plotsByTile.has(tile.key);
        const color = !canBuild ? 0xff4444 : boosted ? 0xffd84a : 0xffffff;
        this.ghost
            .setTexture(towerSpriteInfos[towerId].texture, towerSpriteInfos[towerId].frame)
            .setPosition(tile.x, tile.y)
            .setTint(canBuild ? 0xffffff : 0xff4444)
            .setVisible(true);
        const { range, minRange } = towerStats(bench[selectedCard], towerContext(this.gameSimulator.gameState, tile.key), boosted);
        this.showRange(tile, range, color, minRange);
    }

    /** The range of the tower being pointed at, or else of the selected one. */
    private showTowerRange() {
        const { selectedTile } = this.gameSimulator.gameState.playerState;
        const tower = this.hoveredTower ?? (selectedTile ? this.towersByTile.get(selectedTile) : undefined);
        this.showRange(tower ?? { x: 0, y: 0 }, tower?.range, 0xffffff, tower?.minRange);
    }

    private showRange({ x, y }: { x: number, y: number }, range: number | undefined, color: number, minRange: number = 0) {
        this.rangeIndicator.setVisible(range != undefined);
        this.minRangeIndicator.setVisible(range != undefined && minRange > 0).setPosition(x, y).setRadius(minRange);
        if (range != undefined) {
            this.rangeIndicator.setPosition(x, y).setRadius(range).setFillStyle(color, 0.15).setStrokeStyle(1.5, color, 0.8);
        }
    }

    /** Stats of the tower being pointed at. Refreshed constantly, since it can earn experience at any moment. */
    private updateTowerLabel() {
        this.towerLabel.setVisible(this.hoveredTower != undefined);
        if (!this.hoveredTower) {
            return;
        }
        const { x, y, instance } = this.hoveredTower;
        const level = levelForXp(instance.xp);
        const progress = level == MAX_LEVEL ? 'max' : `${instance.xp} / ${xpForLevel(level + 1)} XP`;
        this.towerLabel.setText([
            `${instance.towerId} ${'★'.repeat(instance.stars)}`,
            towerDefinitions[instance.towerId].synergies.join(', '),
            `Level ${level} (${progress})`,
        ]);
        const halfWidth = this.towerLabel.width / 2;
        const below = y + TILE_SIZE;
        this.towerLabel.setPosition(
            Phaser.Math.Clamp(x, halfWidth, this.scale.width - halfWidth),
            below + this.towerLabel.height > this.scale.height ? y - TILE_SIZE - this.towerLabel.height : below
        );
    }

    private hidePreview() {
        this.hoveredTower = undefined;
        this.towerLabel.setVisible(false);
        this.ghost.setVisible(false);
        this.showTowerRange();
    }

    private monsterKilled(monster: Monster): void {
        this.gameSimulator.enemyKilled(monster.enemyType);
        this.spreadFire(monster);
        if (monster.rank == EnemyRank.Boss) {
            bossDeath(this, monster);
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

    private setPlotsHighlighted(highlighted: boolean) {
        this.plotsByTile.forEach(plot => plot.setHighlightVisible(highlighted));
    }

    private buyCard(shopIndex: number): void {
        this.gameSimulator.buyCard(shopIndex);
        this.removeMissingTowers((tower, sprite) => flyToBench(this, tower, sprite.texture, sprite.frame));
    }

    /** Clears towers off the map that the simulator has taken away: combined or sold. */
    private removeMissingTowers(animate: (tower: Tower, sprite: SpriteInfo) => void) {
        const { mapState, playerState } = this.gameSimulator.gameState;
        this.towersByTile.forEach((tower, key) => {
            if (mapState.towers[key]) {
                return;
            }
            animate(tower, towerSpriteInfos[tower.instance.towerId]);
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
            callback: () => this.monstersWithin(at, radius).forEach(({ monster }) => deal(monster, damage)),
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

    /** Build the selected card here, or without one, select the tower standing here. */
    private releasePointer(pointer: Phaser.Input.Pointer): void {
        const tile = this.toTile(pointer);
        const { playerState } = this.gameSimulator.gameState;
        if (playerState.aimingSpell) {
            this.castSpell({ x: pointer.x, y: pointer.y });
            return;
        }
        if (playerState.selectedCard == undefined) {
            playerState.selectedTile = this.towersByTile.has(tile.key) ? tile.key : undefined;
            this.showTowerRange();
            return;
        }
        if (!this.canBuildAt(tile.col, tile.row)) {
            return;
        }
        const instance = this.gameSimulator.placeSelectedCard(tile.key);
        if (!instance) {
            return;
        }
        const plot = this.plotsByTile.get(tile.key);
        plot?.occupy();
        if (this.map.hasTileAt(tile.col, tile.row, 'Nature')) {
            this.map.removeTileAt(tile.col, tile.row, true, true, 'Nature'); // clear the trees
            this.drawMap();
        }

        const tower = new Tower(this, tile.x, tile.y, { instance, boosted: plot != undefined, tile: tile.key });
        this.towers.add(tower);
        this.towersByTile.set(tile.key, tower);
        this.refreshTowers();

        this.setPlotsHighlighted(false);
        this.hidePreview();
    }
}
