import Phaser from "phaser";
import { HEIGHT, WIDTH } from "./camera/WorldView";
import { SnapScene } from "./scenes/SnapScene";
import { SnapState } from "./state";

export class SnapGame extends Phaser.Game {
  readonly snap: SnapScene;

  constructor(parent: string, state: SnapState) {
    const scene = new SnapScene(state);
    super({
      type: Phaser.WEBGL,
      parent,
      // it's drawn this small, and then the page makes it larger without smoothing
      width: WIDTH,
      height: HEIGHT,
      scale: { mode: Phaser.Scale.NONE },
      pixelArt: true,
      backgroundColor: "#000000",
      banner: false,
      audio: { noAudio: true },
      input: { keyboard: false, mouse: false, touch: false },
      scene,
    });
    this.snap = scene;
  }

  /** Starts, or goes on after a pause. It has to be called from a click. Returns false if the browser keeps the mouse. */
  play(): Promise<boolean> {
    return this.snap.controls.capture();
  }
}
