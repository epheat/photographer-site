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

export function launch(containerId: string, gameState: BattleTDGameState): BattleTDGame {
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
        physics: {
            default: 'arcade',
            arcade: {
                debug: false,
            }
        },
        scene: [GameScene]
    }

    return new BattleTDGame(config, gameState);
}

export class BattleTDGame extends Phaser.Game {
    public gameSimulator: BattleTDGameSimulator;
    constructor(config: Phaser.Types.Core.GameConfig, gameState: BattleTDGameState) {
        super(config);
        this.gameSimulator = new BattleTDGameSimulator(gameState);
    }
}
