import Phaser from "phaser";
import { AbilityTower } from "@/phaser/battletd/gameobjects/abilities/AbilityTower";
import { TowerProps } from "@/phaser/battletd/gameobjects/PlacedTower";
import { Depth, lobShell } from "@/phaser/battletd/gameobjects/effects";
import { Monster } from "@/phaser/battletd/gameobjects/Monster";
import { AttackTowerDefinition } from "@/phaser/battletd/model/Towers";

const MAX_MINES = 12;
/** How many it lays right away when it is built. */
const FIRST_MINES = 6;
const FIRST_MINES_DELAY_MILLIS = 90;
const FLIGHT_MILLIS = 550;
const LANE_WIDTH = 10;
/** Spots to choose from for each mine. It takes the one furthest from the other mines. */
const SPOTS_TO_TRY = 12;

interface Mine {
  readonly x: number,
  readonly y: number,
  readonly sprite: Phaser.GameObjects.Image,
}

/** Its mines are kept in the tower instance too, so that they are there again after a break. */
export class MineTower extends AbilityTower {
  private mines: Mine[] = [];
  /** Where the mines are going to land that are still in the air. */
  private incoming: Phaser.Math.Vector2[] = [];

  constructor(scene: Phaser.Scene, x: number, y: number, props: TowerProps, definition: AttackTowerDefinition) {
    super(scene, x, y, props, definition);
    this.mines = (this.instance.mines ?? []).map(mine => this.createMine(mine));
  }

  destroy(fromScene?: boolean) {
    if (!fromScene) {
      this.mines.forEach(({ sprite }) => sprite.destroy());
    }
    super.destroy(fromScene);
  }

  public arrive() {
    for (let i = 0; i < FIRST_MINES; i++) {
      this.scene.time.delayedCall(i * FIRST_MINES_DELAY_MILLIS, () => this.active && this.activate());
    }
  }

  update(time: number, delta: number) {
    super.update(time, delta);
    this.mines.filter(mine => this.isSteppedOn(mine)).forEach(mine => this.explode(mine));
  }

  protected activate(): boolean {
    const spot = this.mines.length + this.incoming.length < MAX_MINES ? this.pickSpot() : undefined;
    if (!spot) {
      return false;
    }
    this.incoming.push(spot);
    lobShell(this.scene, 'mine', { x: this.x, y: this.y }, spot, FLIGHT_MILLIS, () => {
      this.incoming = this.incoming.filter(other => other != spot);
      if (this.active) {
        this.mines.push(this.createMine(spot));
        this.keepMines();
      }
    });
    return true;
  }

  private createMine({ x, y }: { x: number, y: number }): Mine {
    return { x, y, sprite: this.scene.add.image(x, y, 'mine').setDepth(Depth.Mine) };
  }

  private keepMines() {
    this.instance.mines = this.mines.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }));
  }

  private pickSpot(): Phaser.Math.Vector2 | undefined {
    const inRange = this.gameScene.pathPoints.filter(point => Phaser.Math.Distance.BetweenPoints(this, point) <= this.range);
    if (inRange.length == 0) {
      return undefined;
    }
    const taken = [...this.mines, ...this.incoming];
    const room = (spot: Phaser.Math.Vector2) => Math.min(...taken.map(other => Phaser.Math.Distance.BetweenPoints(spot, other)));
    const jitter = () => Phaser.Math.Between(-LANE_WIDTH, LANE_WIDTH);
    return Array.from({ length: SPOTS_TO_TRY }, () => Phaser.Utils.Array.GetRandom(inRange).clone().add(new Phaser.Math.Vector2(jitter(), jitter())))
      .reduce((best, spot) => room(spot) > room(best) ? spot : best);
  }

  private isSteppedOn(mine: Mine): boolean {
    return (this.gameScene.monsters.getChildren() as Monster[]).some(monster =>
      this.canHit(monster) && Phaser.Math.Distance.BetweenPoints(monster, mine) <= this.towerDefinition.projectile.size + monster.width / 4);
  }

  private explode(mine: Mine) {
    this.mines = this.mines.filter(other => other != mine);
    this.keepMines();
    mine.sprite.destroy();
    this.blast(new Phaser.Math.Vector2(mine.x, mine.y), this.towerDefinition.projectile.splashRadius!, this.stats.damage);
  }
}
