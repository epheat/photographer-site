import * as Phaser from 'phaser'
import GameScene from './scenes/GameScene'
import { TILE_SIZE } from "@/phaser/battletd/model/Common";
import { GameRules } from "@/phaser/battletd/model/GameRules";
import { MAP_COLUMNS, MAP_ROWS } from "@/phaser/battletd/model/MapGenerator";
import {BattleTDGameState} from "@/phaser/battletd/model/GameState";
import {BattleTDGameSimulator} from "@/phaser/battletd/model/GameSimulator";

/** In pixels. */
export function mapSize({ daily }: GameRules): { width: number, height: number } {
    return daily
        ? { width: MAP_COLUMNS * TILE_SIZE, height: MAP_ROWS * TILE_SIZE }
        : { width: 40 * TILE_SIZE, height: 30 * TILE_SIZE };
}

/** How long to wait for the graphics to come back by themselves. */
const GRAPHICS_LOSS_MILLIS = 2000;

/** Continues the game of an earlier launch, when given its simulator. */
export function launch(containerId: string, gameState: BattleTDGameState, simulator = new BattleTDGameSimulator(gameState)): BattleTDGame {
    const { width, height } = mapSize(gameState.rules);
    // A generated map is small and gets blown up on most screens. Extra pixels keep effects and text sharp.
    const resolution = gameState.rules.daily ? 2 : 1;
    const config: Phaser.Types.Core.GameConfig = {
        type: Phaser.AUTO,
        scale: {
            // the page decides how big the map is
            mode: Phaser.Scale.FIT,
            parent: containerId,
            width: width * resolution,
            height: height * resolution,
        },
        input: {
            // only react to presses on the map itself, not to clicks on the shop or bench around it
            windowEvents: false,
        },
        // They reserve about 70 canvases worth of graphics memory, even when unused. That is too much for phones.
        disablePreFX: true,
        disablePostFX: true,
        physics: {
            default: 'arcade',
            arcade: {
                debug: false,
            }
        },
        scene: [GameScene]
    }

    return new BattleTDGame(config, simulator);
}

export class BattleTDGame extends Phaser.Game {
    private graphicsCheck?: number;
    private lostSince?: number;

    constructor(config: Phaser.Types.Core.GameConfig, public readonly gameSimulator: BattleTDGameSimulator) {
        super(config);
    }

    /** Calls back when a phone has taken the graphics away for good. The game then has to be launched again. */
    public onGraphicsLost(callback: () => void) {
        this.graphicsCheck = window.setInterval(() => {
            const lost = this.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer && this.renderer.contextLost;
            // a page in the background gets them back once it is visible again
            if (!lost || document.hidden) {
                this.lostSince = undefined;
            } else if (Date.now() - (this.lostSince ??= Date.now()) >= GRAPHICS_LOSS_MILLIS) {
                window.clearInterval(this.graphicsCheck);
                (this.scene.getScene('game-scene') as GameScene).recallMonsters();
                callback();
            }
        }, 500);
        this.events.once(Phaser.Core.Events.DESTROY, () => window.clearInterval(this.graphicsCheck));
    }
}
