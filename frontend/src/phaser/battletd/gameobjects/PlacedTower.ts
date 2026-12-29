import Phaser from "phaser";
import GameScene from "@/phaser/battletd/scenes/GameScene";
import { Depth } from "@/phaser/battletd/gameobjects/effects";
import { SpriteInfo } from "@/phaser/battletd/model/Common";
import { TowerInstance } from "@/phaser/battletd/model/GameState";
import { towerSpriteInfo } from "@/phaser/battletd/model/Towers";
import { towerContext, TowerStats, towerStats } from "@/phaser/battletd/model/Upgrades";

export interface TowerProps {
  readonly instance: TowerInstance,
  /** Whether the tower stands on a marked plot. */
  readonly boosted: boolean,
  /** The map tile it stands on, see tileKey(). */
  readonly tile: string,
}

/** How a tower relates to the one selected on the bench: it can be combined with it, or it has other stars. */
export type Highlight = 'copy' | 'other-stars';

/** What all towers on the map have in common, whether they attack or not. */
export abstract class PlacedTower extends Phaser.GameObjects.Container {
  protected readonly towerSprite: Phaser.GameObjects.Sprite;
  public readonly instance: TowerInstance;
  protected stats: TowerStats;
  private boosted: boolean;
  private tile: string;
  private frozenRemaining: number = 0;
  private highlight?: Highlight;
  private highlightRing?: Phaser.GameObjects.Arc;

  protected constructor(scene: Phaser.Scene, x: number, y: number, props: TowerProps) {
    super(scene, x, y);
    this.instance = props.instance;
    this.boosted = props.boosted;
    this.tile = props.tile;
    this.stats = towerStats(this.instance, undefined, this.boosted);
    this.towerSprite = this.createTowerSprite();
    this.add([this.towerSprite, ...this.createStars()]);
    this.setDepth(Depth.Tower);
    this.scene.add.existing(this);
  }

  /** To be called whenever something changes that the stats depend on, like the active synergies or the towers around it. */
  public refreshStats() {
    const { gameState } = (this.scene as GameScene).gameSimulator;
    this.stats = towerStats(this.instance, towerContext(gameState, this.tile), this.boosted);
    this.towerSprite.setFrame(this.spriteInfo.frame ?? 0);
  }

  public relocate({ x, y }: Phaser.Types.Math.Vector2Like, tile: string, boosted: boolean) {
    this.setPosition(x, y);
    this.tile = tile;
    this.boosted = boosted;
  }

  /** Keeps the tower from attacking for a while. */
  public freeze(duration: number) {
    this.frozenRemaining = duration;
    this.towerSprite.setTint(0x7fd0ff);
  }

  public setHighlight(highlight?: Highlight) {
    if (highlight == this.highlight) {
      return;
    }
    this.highlight = highlight;
    this.removeHighlightRing();
    if (highlight) {
      const color = highlight == 'copy' ? 0xffd22e : 0xffffff;
      this.highlightRing = this.scene.add.circle(0, 0, 14, color, 0.45).setStrokeStyle(2, color);
      this.addAt(this.highlightRing, 0);
      this.scene.tweens.add({ targets: this.highlightRing, scale: 1.3, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private removeHighlightRing() {
    if (this.highlightRing) {
      this.scene.tweens.killTweensOf(this.highlightRing);
      this.highlightRing.destroy();
      this.highlightRing = undefined;
    }
  }

  destroy(fromScene?: boolean) {
    if (!fromScene) {
      this.removeHighlightRing();
    }
    super.destroy(fromScene);
  }

  public get range(): number {
    return this.stats.range;
  }

  public get minRange(): number {
    return this.stats.minRange;
  }

  /** Counts down until the tower thaws. Returns whether it is still frozen. */
  protected updateFrozen(delta: number): boolean {
    if (this.frozenRemaining <= 0) {
      return false;
    }
    this.frozenRemaining -= delta;
    if (this.frozenRemaining <= 0) {
      this.towerSprite.clearTint();
    }
    return this.frozenRemaining > 0;
  }

  private createStars(): Phaser.GameObjects.Star[] {
    const { stars } = this.instance;
    if (stars == 1) {
      return [];
    }
    const y = -this.towerSprite.displayHeight / 2 - 2;
    return Array.from({ length: stars }, (_, i) =>
      this.scene.add.star((i - (stars - 1) / 2) * 7, y, 5, 1.8, 4, 0xffe14a).setStrokeStyle(1, 0x5a3a00));
  }

  /** Changes while the tower grows. */
  public get spriteInfo(): SpriteInfo {
    return towerSpriteInfo(this.instance.towerId, this.instance.roundsSurvived);
  }

  private createTowerSprite(): Phaser.GameObjects.Sprite {
    const { texture, frame } = this.spriteInfo;
    const sprite = this.scene.add.sprite(0, 0, texture, frame)
      .setScale(1 + 0.15 * (this.instance.stars - 1));
    sprite.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return sprite;
  }
}
