import Phaser from 'phaser'
import miniTerrainTileset from "@/phaser/battletd/assets/tiles/miniworld/terrain.png";
import miniBuildingsTileset from "@/phaser/battletd/assets/tiles/miniworld/buildings.png";
import miniNatureTileset from "@/phaser/battletd/assets/tiles/miniworld/nature.png";
import tower from "@/phaser/battletd/assets/tiles/miniworld/tower.png";
import plot from "@/phaser/battletd/assets/tiles/miniworld/plot.png";
import orc1 from "@/phaser/battletd/assets/tiles/miniworld/enemies/orc1.png";
import orc2 from "@/phaser/battletd/assets/tiles/miniworld/enemies/orc2.png";
import orc3 from "@/phaser/battletd/assets/tiles/miniworld/enemies/orc3.png";
import orc4 from "@/phaser/battletd/assets/tiles/miniworld/enemies/orc4.png";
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
import { BattleTDGame } from "@/phaser/battletd/BattleTD";
import { PLOT_BONUS, towerDefinitions, towerSpriteInfos } from "@/phaser/battletd/model/Towers";
import { Tower } from "@/phaser/battletd/gameobjects/Tower";
import { createEffectTextures, Depth } from "@/phaser/battletd/gameobjects/effects";
import { EnemyType } from "@/phaser/battletd/model/Enemies";
import {BattleTDGameSimulator} from "@/phaser/battletd/model/GameSimulator";

const TILE_SIZE = 16;
const SPAWN_INTERVAL_MILLIS = 1000;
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
    private spawnedInWave: number = 0;
    private spawnTimer: number = 0;

    private towersByTile: Map<string, Tower> = new Map();
    private plotsByTile: Map<string, TowerPlot> = new Map();
    private rangeIndicator!: Phaser.GameObjects.Arc;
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
        this.load.spritesheet('Orc1', orc1, { frameWidth: 16, frameHeight: 16 });
        this.load.spritesheet('Orc2', orc2, { frameWidth: 16, frameHeight: 16 });
        this.load.spritesheet('Orc3', orc3, { frameWidth: 16, frameHeight: 16 });
        this.load.spritesheet('Orc4', orc4, { frameWidth: 16, frameHeight: 16 });
        this.load.image('terrain', miniTerrainTileset);
        this.load.image('nature', miniNatureTileset);
        this.load.image('buildings', miniBuildingsTileset);
        this.load.spritesheet('buildings_sprites', miniBuildingsTileset, { frameWidth: 16, frameHeight: 16 });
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
        eventBus.on(events.selectCard, this.selectCard, this);
        eventBus.on(events.buyCard, this.buyCard, this);
        eventBus.on(events.refreshShop, this.refreshShop, this);
        eventBus.on(events.toggleShopLock, this.toggleShopLock, this);

        // Press, drag to adjust, release to build. This works the same for mouse and touch.
        this.input.on(Phaser.Input.Events.POINTER_DOWN, this.showPreview, this);
        this.input.on(Phaser.Input.Events.POINTER_MOVE, this.showPreview, this);
        this.input.on(Phaser.Input.Events.POINTER_UP, this.placeTower, this);
        this.input.on(Phaser.Input.Events.GAME_OUT, this.hidePreview, this);
    }

    private removeEventListeners() {
        eventBus.off(events.monsterReachedPathEnd, this.takeCastleDamage, this);
        eventBus.off(events.monsterKilled, this.monsterKilled, this);
        eventBus.off(events.selectCard, this.selectCard, this);
        eventBus.off(events.buyCard, this.buyCard, this);
        eventBus.off(events.refreshShop, this.refreshShop, this);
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
        [EnemyType.Orc1, EnemyType.Orc2, EnemyType.Orc3, EnemyType.Orc4].forEach(enemyType => {
            this.anims.create({
                key: `${enemyType}WalkD`,
                frames: this.anims.generateFrameNumbers(enemyType, { start: 1, end: 4 }),
                frameRate: 8,
                repeat: -1,
            });
            this.anims.create({
                key: `${enemyType}WalkU`,
                frames: this.anims.generateFrameNumbers(enemyType, { start: 6, end: 9 }),
                frameRate: 8,
                repeat: -1,
            });
            this.anims.create({
                key: `${enemyType}WalkR`,
                frames: this.anims.generateFrameNumbers(enemyType, { start: 11, end: 14 }),
                frameRate: 8,
                repeat: -1,
            });
            this.anims.create({
                key: `${enemyType}WalkL`,
                frames: this.anims.generateFrameNumbers(enemyType, { start: 16, end: 19 }),
                frameRate: 8,
                repeat: -1,
            });
        })
    }

    update(time: number, delta: number) {
        this.components.update(delta);

        this.gameSimulator.update(time, delta);

        if (this.gameSimulator.isGameOver) {
            this.hidePreview();
            this.scene.pause();
            return;
        }
        this.spawnMonsters(delta);
    }

    /** Sends out the current wave one monster at a time. */
    private spawnMonsters(delta: number) {
        const { phase, enemyType, enemyCount } = this.gameSimulator.gameState.waveState;
        if (phase != WavePhase.BattlePhase) {
            this.spawnedInWave = 0;
            this.spawnTimer = 0;
            return;
        }
        this.spawnTimer -= delta;
        if (this.spawnedInWave < enemyCount && this.spawnTimer <= 0) {
            const monster = new Monster(this, this.monsterPath, this.monsterPathStart.x!, this.monsterPathStart.y!, {
                enemyType,
                hpMultiplier: this.gameSimulator.enemyHpMultiplier,
            });
            this.monsters.add(monster.setDepth(Depth.Monster));
            this.spawnedInWave++;
            this.spawnTimer += SPAWN_INTERVAL_MILLIS;
        }
    }

    private createMap3() {
        const map = this.make.tilemap({ key: 'map3', tileWidth: 16, tileHeight: 16 });
        this.map = map;
        const terrainTileset = map.addTilesetImage('terrain', 'terrain');
        const buildingsTileset = map.addTilesetImage('buildings', 'buildings');
        const natureTileset = map.addTilesetImage('nature', 'nature');
        const baseLayer = map.createLayer('Base', terrainTileset!, 0, 0);
        const coastLayer = map.createLayer('Coast', terrainTileset!, 0, 0);
        const grassLayer = map.createLayer('Grass', terrainTileset!, 0, 0);
        const mountainLayer = map.createLayer('Mountain', terrainTileset!, 0, 0);
        const mountainTopLayer = map.createLayer('MountainTop', terrainTileset!, 0, 0);
        const natureLayer = map.createLayer('Nature', natureTileset!, 0, 0);
        const pathLayer = map.createLayer('Path', terrainTileset!, 0, 0);
        const castleLayer = map.createLayer('Castle', buildingsTileset!, 0, 0);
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

    private createPlacementPreview() {
        this.rangeIndicator = this.add.circle(0, 0, 1, 0xffffff, 0.15).setDepth(Depth.Overlay).setVisible(false);
        this.ghost = this.add.sprite(0, 0, 'buildings_sprites').setDepth(Depth.Overlay).setAlpha(0.8).setVisible(false);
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
        if (selectedCard == undefined) {
            this.ghost.setVisible(false);
            this.showRange(tile, this.towersByTile.get(tile.key)?.range, 0xffffff);
            return;
        }
        const towerId = bench[selectedCard];
        const canBuild = this.canBuildAt(tile.col, tile.row);
        const boosted = canBuild && this.plotsByTile.has(tile.key);
        const color = !canBuild ? 0xff4444 : boosted ? 0xffd84a : 0xffffff;
        this.ghost
            .setTexture(towerSpriteInfos[towerId].texture, towerSpriteInfos[towerId].frame)
            .setPosition(tile.x, tile.y)
            .setTint(canBuild ? 0xffffff : 0xff4444)
            .setVisible(true);
        this.showRange(tile, towerDefinitions[towerId].range * (boosted ? PLOT_BONUS : 1), color);
    }

    private showRange({ x, y }: { x: number, y: number }, range: number | undefined, color: number) {
        this.rangeIndicator.setVisible(range != undefined);
        if (range != undefined) {
            this.rangeIndicator.setPosition(x, y).setRadius(range).setFillStyle(color, 0.15).setStrokeStyle(1.5, color, 0.8);
        }
    }

    private hidePreview() {
        this.ghost.setVisible(false);
        this.rangeIndicator.setVisible(false);
    }

    private monsterKilled(): void {
        this.gameSimulator.enemyKilled();
    }

    private takeCastleDamage(monster: Monster): void {
        this.gameSimulator.enemyReachedCastle(monster.castleDmg);
    }

    private selectCard(selectedIndex: number | undefined): void {
        this.gameSimulator.gameState.playerState.selectedCard = selectedIndex;
        this.setPlotsHighlighted(selectedIndex != undefined);
        this.hidePreview();
    }

    private setPlotsHighlighted(highlighted: boolean) {
        this.plotsByTile.forEach(plot => plot.setHighlightVisible(highlighted));
    }

    private buyCard(shopIndex: number): void {
        this.gameSimulator.buyCard(shopIndex);
    }

    private refreshShop(): void {
        this.gameSimulator.buyShopRefresh();
    }

    private toggleShopLock(): void {
        this.gameSimulator.toggleShopLock();
    }

    private placeTower(pointer: Phaser.Input.Pointer): void {
        const tile = this.toTile(pointer);
        if (!this.canBuildAt(tile.col, tile.row)) {
            return;
        }
        const towerId = this.gameSimulator.placeSelectedCard(tile.key);
        if (!towerId) {
            return;
        }
        const plot = this.plotsByTile.get(tile.key);
        plot?.occupy();
        this.map.removeTileAt(tile.col, tile.row, true, true, 'Nature'); // clear any trees

        const tower = new Tower(this, tile.x, tile.y, { towerId, boosted: plot != undefined });
        this.towers.add(tower);
        this.towersByTile.set(tile.key, tower);

        this.setPlotsHighlighted(false);
        this.hidePreview();
    }
}
