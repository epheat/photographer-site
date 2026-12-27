import Phaser from "phaser";
import { Depth } from "@/phaser/battletd/gameobjects/effects";

/** A marked spot on the map. Towers can be built anywhere, but one built here gets a bonus, see Modifiers. */
export class TowerPlot extends Phaser.GameObjects.Container {
  private readonly image: Phaser.GameObjects.Image;
  private readonly highlight: Phaser.GameObjects.Rectangle;
  private occupied: boolean = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    this.highlight = this.scene.add.rectangle(0, 0, 20, 20, 0xffd84a, 0.75).setVisible(false);
    this.image = this.scene.add.image(0, 0, 'plot');
    this.add([this.highlight, this.image]);
    this.setDepth(Depth.Plot);
    this.scene.add.existing(this);
  }

  setHighlightVisible(visible: boolean) {
    this.highlight.setVisible(visible || this.occupied);
  }

  /** Swap the plot for a golden border around the tower standing on it. */
  occupy() {
    this.occupied = true;
    this.image.setVisible(false);
    this.highlight.setVisible(true);
  }

  vacate() {
    this.occupied = false;
    this.image.setVisible(true);
    this.highlight.setVisible(false);
  }
}
