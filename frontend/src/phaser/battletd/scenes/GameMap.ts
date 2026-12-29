import Phaser from "phaser";
import { TILE_SIZE, tileKey } from "@/phaser/battletd/model/Common";
import { GeneratedMap, MapLayer } from "@/phaser/battletd/model/MapGenerator";

/** What the game needs to know about a map, whether it was made by hand or generated. */
export interface GameMap {
    readonly columns: number,
    readonly rows: number,
    /** Invisible layers, from bottom to top. They are drawn to a texture, see GameScene.drawMap(). */
    readonly layers: Phaser.Tilemaps.TilemapLayer[],
    /** The layer with trees on it, which make way for towers. */
    readonly nature: Phaser.Tilemaps.TilemapLayer,
    /** The corners of the path that monsters follow, in pixels. */
    readonly path: Phaser.Types.Math.Vector2Like[],
    /** The centers of the marked plots, in pixels. */
    readonly plots: Phaser.Types.Math.Vector2Like[],
    /** Whether there is solid ground to build on. */
    readonly isBuildable: (col: number, row: number) => boolean,
}

// tile ids in map3: water shows wherever the base is water and isn't fully covered by grass
const WATER_TILE = 226;
const FULL_GRASS_TILE = 52;

/** The map from a Tiled file that has been loaded under the key 'classic-map'. */
export function createClassicMap(scene: Phaser.Scene): GameMap {
    const map = scene.make.tilemap({ key: 'classic-map', tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
    const terrain = map.addTilesetImage('terrain', 'terrain')!;
    const buildings = map.addTilesetImage('buildings', 'buildings')!;
    // it can only be the other kind of layer when asked for
    const createLayer = (name: string, tileset: Phaser.Tilemaps.Tileset) => map.createLayer(name, tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    const nature = createLayer('Nature', map.addTilesetImage('nature', 'nature')!);
    const layers = [
        createLayer('Base', terrain),
        createLayer('Coast', terrain),
        createLayer('Grass', terrain),
        createLayer('Mountain', terrain),
        createLayer('MountainTop', terrain),
        nature,
        createLayer('Path', terrain),
        createLayer('Castle', buildings),
    ];
    const isWater = (col: number, row: number) => map.getTileAt(col, row, true, 'Base')?.index == WATER_TILE
        && map.getTileAt(col, row, true, 'Grass')?.index != FULL_GRASS_TILE;
    return {
        columns: map.width,
        rows: map.height,
        layers: layers.map(layer => layer.setVisible(false)),
        nature,
        path: map.getObjectLayer('MonsterPath')!.objects.map(({ x, y }) => ({ x: x!, y: y! })),
        // Tiled puts the origin of a rectangle in its top left corner
        plots: map.getObjectLayer('Towers')!.objects.map(({ x, y }) => ({ x: x! + TILE_SIZE / 2, y: y! + TILE_SIZE / 2 })),
        isBuildable: (col, row) => !isWater(col, row) && !map.hasTileAt(col, row, 'Path') && !map.hasTileAt(col, row, 'Castle'),
    };
}

const layerOrder: MapLayer[] = ["ground", "patch", "lake", "path", "nature", "castle"];

export function createGeneratedMap(scene: Phaser.Scene, generated: GeneratedMap): GameMap {
    const { columns, rows, path, plots, blocked } = generated;
    const map = scene.make.tilemap({ width: columns, height: rows, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
    const terrain = map.addTilesetImage('terrain')!;
    const tilesets: { [key in MapLayer]?: Phaser.Tilemaps.Tileset } = {
        // each layer only uses one tileset, so their tile ids can overlap
        nature: map.addTilesetImage('nature')!,
        castle: map.addTilesetImage('buildings')!,
    };
    const layers = layerOrder.map(name => {
        const layer = map.createBlankLayer(name, tilesets[name] ?? terrain)!.setVisible(false);
        generated.layers[name].forEach((frame, i) => frame >= 0 && layer.putTileAt(frame, i % columns, Math.floor(i / columns)));
        return layer;
    });
    return {
        columns,
        rows,
        layers,
        nature: layers[layerOrder.indexOf("nature")],
        path,
        plots: plots.map(({ col, row }) => ({ x: (col + 0.5) * TILE_SIZE, y: (row + 0.5) * TILE_SIZE })),
        isBuildable: (col, row) => !blocked.has(tileKey(col, row)),
    };
}
