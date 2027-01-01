import { TILE_SIZE, tileKey } from "@/phaser/battletd/model/Common";
import { Random } from "@/phaser/battletd/model/Random";
import { Terrain, ThemeId, themeDefinitions } from "@/phaser/battletd/model/Themes";

/** Portrait, so that it fills the screen of a phone. Fewer tiles make each of them bigger, and easier to tap. */
export const MAP_COLUMNS = 18;
export const MAP_ROWS = 25;

/** In pixels. The handmade map has a path of 1144. */
export const MIN_PATH_LENGTH = 1040;
export const MAX_PATH_LENGTH = 1300;
const MIN_TURNS = 6;
/** The path is three tiles wide, so this leaves room for at least two towers between its lanes. */
const LANE_SPACING = 5;
const MAX_LANE_SPACING = 7;
/** Share of the maps with a path that crosses over itself. */
const CROSSING_CHANCE = 0.65;
const PLOTS = 10;
const PLOT_SPACING = 3;
/** Share of the map that has to be left to build on. */
export const MIN_BUILDABLE = 0.38;

export type MapLayer = "ground" | "patch" | "lake" | "path" | "nature" | "castle";

export interface Tile {
    readonly col: number,
    readonly row: number,
}

export interface GeneratedMap {
    readonly columns: number,
    readonly rows: number,
    /** For each layer, the frame on each tile from left to right and top to bottom. -1 is empty. */
    readonly layers: { readonly [key in MapLayer]: number[] },
    /** The corners of the path that enemies follow, in pixels. */
    readonly path: { x: number, y: number }[],
    readonly plots: Tile[],
    /** Keys of the tiles that nothing can be built on, see tileKey(). */
    readonly blocked: Set<string>,
}

// frames in buildings.png
const CASTLE = [
    [1122, 1250, 1250, 1250, 1122],
    [1251, 611, 674, 677, 1251],
    [1122, 1250, 1379, 1250, 1122],
];
const TERRAIN_SHEET_COLUMNS = 32;

/** The same seed always makes the same map. */
export function generateMap(theme: ThemeId, seed: number): GeneratedMap {
    const random = new Random(seed);
    for (;;) {
        const map = tryGenerate(theme, random);
        const free = MAP_COLUMNS * MAP_ROWS - map.blocked.size;
        if (free >= MIN_BUILDABLE * MAP_COLUMNS * MAP_ROWS && map.plots.length == PLOTS) {
            return map;
        }
    }
}

function tryGenerate(theme: ThemeId, random: Random): GeneratedMap {
    const { ground, patch, lake, path, peak, plants, plantDensity } = themeDefinitions[theme];
    const corners = layOutPath(random);
    const pathTiles = widen(corners);
    const end = corners[corners.length - 1];
    const castle = new Area();
    CASTLE.forEach((frames, y) => frames.forEach((_, x) => castle.add(end.col - 2 + x, end.row - 1 + y)));
    const taken = Area.union(pathTiles, castle);

    const lakeTiles = growLakes(random, taken);
    const patchTiles = growBlobs(random, 4, [10, 34], () => true);
    const layers: { [key in MapLayer]: number[] } = {
        ground: fill(random, ground),
        patch: autotile(random, patch, patchTiles),
        lake: autotile(random, lake, lakeTiles),
        path: autotile(random, path, pathTiles),
        nature: emptyLayer(),
        castle: emptyLayer(),
    };
    CASTLE.forEach((frames, y) => frames.forEach((frame, x) =>
        layers.castle[tileIndex(end.col - 2 + x, end.row - 1 + y)] = frame));

    const peaks = placePeaks(random, Area.union(taken, lakeTiles));
    peaks.tiles.forEach(({ col, row }) =>
        [0, 1].forEach(y => [0, 1].forEach(x =>
            // on the lake's layer, because these are in terrain.png too
            layers.lake[tileIndex(col + x, row + y)] = peak + y * TERRAIN_SHEET_COLUMNS + x)));

    const blocked = Area.union(taken, lakeTiles, peaks.area);
    const plots = placePlots(random, pathTiles, blocked);
    const isPlot = new Set(plots.map(({ col, row }) => tileKey(col, row)));
    const growth = smoothNoise(random);
    forEachTile((col, row) => {
        // more in some places than in others, so that they form groves
        const chance = plantDensity * 2 * growth(col, row);
        if (!blocked.has(col, row) && !isPlot.has(tileKey(col, row)) && random.next() < chance) {
            layers.nature[tileIndex(col, row)] = random.pick(plants);
        }
    });

    return {
        columns: MAP_COLUMNS,
        rows: MAP_ROWS,
        layers,
        path: corners.map(({ col, row }) => ({ x: (col + 0.5) * TILE_SIZE, y: (row + 0.5) * TILE_SIZE })),
        plots,
        blocked: blocked.keys,
    };
}

/**
 * --- PATH ---
 */

/** Walks at random over a grid of lanes that are far enough apart, until it finds a path that is long and winding enough. */
function layOutPath(random: Random): Tile[] {
    const wantsCrossing = random.next() < CROSSING_CHANCE;
    for (;;) {
        const columns = layOutLanes(random, MAP_COLUMNS, 2);
        const rows = layOutLanes(random, MAP_ROWS, 2);
        const path = walk(random, columns, rows);
        const length = pathLength(path);
        // each corner is the end of a straight stretch
        if (length >= MIN_PATH_LENGTH && length <= MAX_PATH_LENGTH && path.length - 2 >= MIN_TURNS
            && countCrossings(path) > 0 == wantsCrossing) {
            return path;
        }
    }
}

/** Positions for the centers of the lanes. */
function layOutLanes(random: Random, size: number, margin: number): number[] {
    const lanes = [margin + random.nextInt(2)];
    for (;;) {
        const next = lanes[lanes.length - 1] + random.between(LANE_SPACING, MAX_LANE_SPACING);
        if (next > size - 1 - margin) {
            return lanes;
        }
        lanes.push(next);
    }
}

type Step = readonly [number, number];
const DIRECTIONS: Step[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Never uses the same lane twice, but it can cross over one that it has used before. */
function walk(random: Random, columns: number[], rows: number[]): Tile[] {
    let [x, y] = [random.nextInt(columns.length), 0];
    // comes in from off the map, from above or from the side
    const atSide = x == 0 ? -1 : x == columns.length - 1 ? MAP_COLUMNS : undefined;
    const fromSide = atSide != undefined && random.next() < 0.4;
    let direction: Step = !fromSide ? [0, 1] : x == 0 ? [1, 0] : [-1, 0];
    const steps = [
        fromSide ? { col: atSide, row: rows[0] } : { col: columns[x], row: -1 },
        { col: columns[x], row: rows[y] },
    ];
    /** The directions that the path has come in and gone out by, for each crossing of two lanes. */
    const visits = new Map<string, { from: Step, to?: Step }>([[tileKey(x, y), { from: direction }]]);

    /** Only a place where the path went straight on can be crossed, and not along the same lane. */
    const canCross = (col: number, row: number, [dx]: Step) => {
        const visit = visits.get(tileKey(col, row));
        return visit?.to != undefined && visit.from == visit.to && (visit.from[0] == 0) != (dx == 0);
    };
    const canGo = (step: Step): boolean => {
        const [nextX, nextY] = [x + step[0], y + step[1]];
        const isInside = columns[nextX] != undefined && rows[nextY] != undefined;
        // after a crossing it has to go straight on, so there has to be room for that
        return isInside && (!visits.has(tileKey(nextX, nextY)) || (canCross(nextX, nextY, step)
            && columns[nextX + step[0]] != undefined && rows[nextY + step[1]] != undefined
            && !visits.has(tileKey(nextX + step[0], nextY + step[1]))));
    };

    for (;;) {
        const options = DIRECTIONS.filter(canGo);
        const crossings = options.filter(([dx, dy]) => visits.has(tileKey(x + dx, y + dy)));
        // it can stop anywhere near the bottom
        const canStop = y >= rows.length - 2 && steps.length > 7;
        if (options.length == 0 || (canStop && random.next() < 0.25)) {
            return canStop ? withoutStraightSteps(steps) : [];
        }
        direction = random.pick(crossings.length > 0 ? crossings : options);
        visits.get(tileKey(x, y))!.to = direction;
        const stepCount = crossings.length > 0 ? 2 : 1;
        for (let i = 0; i < stepCount; i++) {
            x += direction[0];
            y += direction[1];
            steps.push({ col: columns[x], row: rows[y] });
        }
        visits.set(tileKey(x, y), { from: direction });
    }
}

/** Leaves only the corners and both ends. */
function withoutStraightSteps(steps: Tile[]): Tile[] {
    return steps.filter(({ col, row }, i) => {
        const [before, after] = [steps[i - 1], steps[i + 1]];
        return !before || !after
            || !((before.col == col && after.col == col) || (before.row == row && after.row == row));
    });
}

export function pathLength(path: Tile[]): number {
    return path.slice(1).reduce((total, { col, row }, i) =>
        total + TILE_SIZE * (Math.abs(col - path[i].col) + Math.abs(row - path[i].row)), 0);
}

/** How many times the path runs over itself. */
export function countCrossings(path: Tile[]): number {
    const stretches = path.slice(1).map((to, i) => ({ from: path[i], to }));
    const isBetween = (value: number, a: number, b: number) => value > Math.min(a, b) && value < Math.max(a, b);
    const across = stretches.filter(({ from, to }) => from.row == to.row);
    const down = stretches.filter(({ from, to }) => from.col == to.col);
    return across.flatMap(a => down.filter(b =>
        isBetween(b.from.col, a.from.col, a.to.col) && isBetween(a.from.row, b.from.row, b.to.row))).length;
}

/** Every tile that the path covers. */
function widen(corners: Tile[]): Area {
    const area = new Area();
    corners.slice(1).forEach((to, i) => {
        const from = corners[i];
        for (let row = Math.min(from.row, to.row) - 1; row <= Math.max(from.row, to.row) + 1; row++) {
            for (let col = Math.min(from.col, to.col) - 1; col <= Math.max(from.col, to.col) + 1; col++) {
                area.add(col, row);
            }
        }
    });
    return area;
}

/**
 * --- SCENERY ---
 */

/** A set of tiles on the map. */
class Area {
    public readonly keys: Set<string> = new Set();

    static union(...areas: Area[]): Area {
        const union = new Area();
        areas.forEach(({ keys }) => keys.forEach(key => union.keys.add(key)));
        return union;
    }

    public add(col: number, row: number) {
        if (isOnMap(col, row)) {
            this.keys.add(tileKey(col, row));
        }
    }

    public has(col: number, row: number): boolean {
        return this.keys.has(tileKey(col, row));
    }

    public hasNear(col: number, row: number, distance: number): boolean {
        for (let y = row - distance; y <= row + distance; y++) {
            for (let x = col - distance; x <= col + distance; x++) {
                if (this.has(x, y)) {
                    return true;
                }
            }
        }
        return false;
    }
}

function isOnMap(col: number, row: number): boolean {
    return col >= 0 && row >= 0 && col < MAP_COLUMNS && row < MAP_ROWS;
}

function tileIndex(col: number, row: number): number {
    return row * MAP_COLUMNS + col;
}

function forEachTile(callback: (col: number, row: number) => void) {
    for (let row = 0; row < MAP_ROWS; row++) {
        for (let col = 0; col < MAP_COLUMNS; col++) {
            callback(col, row);
        }
    }
}

function emptyLayer(): number[] {
    return new Array<number>(MAP_COLUMNS * MAP_ROWS).fill(-1);
}

/** Lakes only go where they don't take away the spots along the path. */
function growLakes(random: Random, taken: Area): Area {
    return growBlobs(random, random.between(2, 4), [8, 30], (col, row) => !taken.hasNear(col, row, 2));
}

/** Built from overlapping 2x2 squares, because the edges of a terrain need at least that much room. */
function growBlobs(random: Random, count: number, [min, max]: [number, number], canCover: (col: number, row: number) => boolean): Area {
    const area = new Area();
    const squareFits = (col: number, row: number) =>
        [0, 1].every(y => [0, 1].every(x => isOnMap(col + x, row + y) && canCover(col + x, row + y)));
    for (let i = 0; i < count; i++) {
        const seeds: Tile[] = [];
        forEachTile((col, row) => squareFits(col, row) && seeds.push({ col, row }));
        if (seeds.length == 0) {
            break;
        }
        const size = random.between(min, max);
        const squares = [random.pick(seeds)];
        for (let step = 0; step < size; step++) {
            const { col, row } = random.pick(squares);
            const [dx, dy] = random.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
            if (squareFits(col + dx, row + dy)) {
                squares.push({ col: col + dx, row: row + dy });
            }
        }
        squares.forEach(({ col, row }) => [0, 1].forEach(y => [0, 1].forEach(x => area.add(col + x, row + y))));
    }
    return area;
}

function placePeaks(random: Random, taken: Area): { tiles: Tile[], area: Area } {
    const tiles: Tile[] = [];
    const area = new Area();
    for (let i = 0; i < 30 && tiles.length < 3; i++) {
        const [col, row] = [random.nextInt(MAP_COLUMNS - 1), random.nextInt(MAP_ROWS - 1)];
        const square = [[0, 0], [1, 0], [0, 1], [1, 1]];
        if (square.every(([x, y]) => !taken.hasNear(col + x, row + y, 1) && !area.hasNear(col + x, row + y, 1))) {
            square.forEach(([x, y]) => area.add(col + x, row + y));
            tiles.push({ col, row });
        }
    }
    return { tiles, area };
}

/** The best spots are the ones with the most path around them. Those are marked, but not too close together. */
function placePlots(random: Random, path: Area, blocked: Area): Tile[] {
    const candidates: (Tile & { score: number })[] = [];
    forEachTile((col, row) => {
        const isInside = col > 0 && row > 0 && col < MAP_COLUMNS - 1 && row < MAP_ROWS - 1;
        if (!isInside || blocked.has(col, row) || !path.hasNear(col, row, 1)) {
            return;
        }
        let score = random.next() * 6;
        for (let y = -3; y <= 3; y++) {
            for (let x = -3; x <= 3; x++) {
                score += path.has(col + x, row + y) ? 1 : 0;
            }
        }
        candidates.push({ col, row, score });
    });
    const plots: Tile[] = [];
    candidates.sort((a, b) => b.score - a.score).forEach(({ col, row }) => {
        const isFree = plots.every(plot => Math.abs(plot.col - col) + Math.abs(plot.row - row) >= PLOT_SPACING + 1);
        if (isFree && plots.length < PLOTS) {
            plots.push({ col, row });
        }
    });
    return plots;
}

/** Values between 0 and 1 that change gradually from tile to tile. */
function smoothNoise(random: Random): (col: number, row: number) => number {
    const step = 5;
    const width = Math.ceil(MAP_COLUMNS / step) + 1;
    const height = Math.ceil(MAP_ROWS / step) + 1;
    const values = Array.from({ length: width * height }, () => random.next());
    const mix = (a: number, b: number, t: number) => a + (b - a) * t;
    return (col, row) => {
        const [x, y] = [col / step, row / step];
        const [left, top] = [Math.floor(x), Math.floor(y)];
        const at = (dx: number, dy: number) => values[(top + dy) * width + left + dx];
        return mix(mix(at(0, 0), at(1, 0), x - left), mix(at(0, 1), at(1, 1), x - left), y - top);
    };
}

/**
 * --- TILES ---
 */

const DETAIL_CHANCE = 0.05;

function plainFrame(random: Random, { corner, details }: Terrain): number {
    return random.next() < DETAIL_CHANCE ? random.pick(details) : corner + TERRAIN_SHEET_COLUMNS + 1;
}

function fill(random: Random, terrain: Terrain): number[] {
    return emptyLayer().map(() => plainFrame(random, terrain));
}

/** Picks the frame for each tile of an area, so that it gets rounded edges. It runs on past the edge of the map. */
function autotile(random: Random, terrain: Terrain, area: Area): number[] {
    const layer = emptyLayer();
    const covers = (col: number, row: number) => area.has(
        Math.max(0, Math.min(MAP_COLUMNS - 1, col)),
        Math.max(0, Math.min(MAP_ROWS - 1, row))
    );
    forEachTile((col, row) => {
        if (!area.has(col, row)) {
            return;
        }
        const [left, right] = [covers(col - 1, row), covers(col + 1, row)];
        const [above, below] = [covers(col, row - 1), covers(col, row + 1)];
        const { corner } = terrain;
        let frame: number;
        if (!left || !right || !above || !below) {
            frame = corner + (!left ? 0 : !right ? 2 : 1) + TERRAIN_SHEET_COLUMNS * (!above ? 0 : !below ? 2 : 1);
        } else if (!covers(col + 1, row + 1)) {
            frame = corner + 3;
        } else if (!covers(col - 1, row + 1)) {
            frame = corner + 4;
        } else if (!covers(col + 1, row - 1)) {
            frame = corner + TERRAIN_SHEET_COLUMNS + 3;
        } else if (!covers(col - 1, row - 1)) {
            frame = corner + TERRAIN_SHEET_COLUMNS + 4;
        } else {
            frame = plainFrame(random, terrain);
        }
        layer[tileIndex(col, row)] = frame;
    });
    return layer;
}
