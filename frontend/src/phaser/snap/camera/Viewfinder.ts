import Phaser from "phaser";
import { FRAME, HEIGHT, WIDTH } from "./WorldView";

/** Which of the seven segments light up for each character: top, top right, bottom right, bottom, bottom left, top left, middle. */
const SEGMENTS: Record<string, string> = {
  "0": "1111110", "1": "0110000", "2": "1101101", "3": "1111001", "4": "0110011", "5": "1011011", "6": "1011111", "7": "1110000", "8": "1111111", "9": "1111011",
};
const RED = 0xff3a22;
const OFF = 0x2a0704;

/** The black surround of the viewfinder, with the red LED display of the Canon A-1 under the picture. */
export class Viewfinder {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private drawn = "";

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(10);
  }

  hide() {
    if (this.drawn) {
      this.graphics.clear();
      this.drawn = "";
    }
  }

  /** `blackout` is while the mirror is up, during the exposure. */
  show({ shutter, aperture, manual }: { shutter: string, aperture: string, manual: boolean }, blackout: boolean) {
    const content = `${shutter}|${aperture}|${manual}|${blackout}`;
    if (content == this.drawn) {
      return;
    }
    this.drawn = content;
    const g = this.graphics.clear();
    g.fillStyle(0x000000);
    if (blackout) {
      g.fillRect(0, 0, WIDTH, HEIGHT);
      return;
    }
    const right = FRAME.x + FRAME.width, bottom = FRAME.y + FRAME.height;
    g.fillRect(0, 0, FRAME.x, HEIGHT).fillRect(right, 0, WIDTH - right, HEIGHT).fillRect(0, 0, WIDTH, FRAME.y).fillRect(0, bottom, WIDTH, HEIGHT - bottom);
    // the corners of the picture are a little round
    for (const [x, y] of [[FRAME.x, FRAME.y], [right - 2, FRAME.y], [FRAME.x, bottom - 2], [right - 2, bottom - 2]]) {
      g.fillRect(x, y, 2, 2);
    }
    const y = bottom + 7;
    this.digits(shutter, WIDTH / 2 - 12, y, 4);
    this.digits(aperture, WIDTH / 2 + 46, y, 3);
    if (manual) {
      // an M
      g.fillStyle(RED).fillRect(WIDTH / 2 + 62, y, 1, 11).fillRect(WIDTH / 2 + 68, y, 1, 11).fillRect(WIDTH / 2 + 63, y + 1, 1, 3)
        .fillRect(WIDTH / 2 + 67, y + 1, 1, 3).fillRect(WIDTH / 2 + 64, y + 3, 1, 3).fillRect(WIDTH / 2 + 66, y + 3, 1, 3).fillRect(WIDTH / 2 + 65, y + 5, 1, 3);
    }
  }

  /** Aligned to the right, with the segments that are off just visible. */
  private digits(text: string, right: number, y: number, places: number) {
    const g = this.graphics;
    const seconds = text.endsWith('"');
    const characters: { digit: string, dot: boolean }[] = [];
    for (const character of text.replace('"', "")) {
      if (character == ".") {
        characters[characters.length - 1].dot = true;
      } else {
        characters.push({ digit: character, dot: false });
      }
    }
    while (characters.length < places) {
      characters.unshift({ digit: " ", dot: false });
    }
    if (seconds) {
      g.fillStyle(RED).fillRect(right + 2, y, 1, 3).fillRect(right + 4, y, 1, 3);
    }
    characters.reverse().forEach(({ digit, dot }, i) => {
      const x = right - (i + 1) * 10 + 2;
      const lit = SEGMENTS[digit] ?? "0000000";
      const bars = [[1, 0, 5, 1], [6, 1, 1, 4], [6, 6, 1, 4], [1, 10, 5, 1], [0, 6, 1, 4], [0, 1, 1, 4], [1, 5, 5, 1]];
      bars.forEach(([left, top, width, height], segment) => {
        g.fillStyle(lit[segment] == "1" ? RED : OFF).fillRect(x + left, y + top, width, height);
      });
      if (dot) {
        g.fillStyle(RED).fillRect(x + 8, y + 10, 1, 1);
      }
    });
  }
}
