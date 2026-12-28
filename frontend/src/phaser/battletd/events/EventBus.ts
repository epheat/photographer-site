import Phaser from 'phaser';

export const events: any = {
  monsterReachedPathEnd: "monster-reached-path-end",
  monsterKilled: "monster-killed",
  leaderFreezesTowers: "leader-freezes-towers",
  leaderSummons: "leader-summons",
  leaderHastens: "leader-hastens",
  leaderShields: "leader-shields",
  leaderHeals: "leader-heals",

  selectCard: "select-card",
  /** With its place on the bench, and the one to move it to. */
  moveCard: "move-card",
  buyCard: "buy-card",
  refreshShop: "refresh-shop",
  buyXp: "buy-xp",
  sellSelected: "sell-selected",
  skipCooldown: "skip-cooldown",
  toggleSpell: "toggle-spell",
  setBattleSpeed: "set-battle-speed",
  pickRelic: "pick-relic",
  toggleShopLock: "toggle-shop-lock",

  // dragging something from the UI onto the map, with a point in the browser window
  dragOverMap: "drag-over-map",
  dropOnMap: "drop-on-map",
  cancelDrag: "cancel-drag",
  /** Picks up the tower at a point in the browser window, to drag it somewhere else. */
  pickUpTower: "pick-up-tower",
}
export const eventBus: Phaser.Events.EventEmitter = new Phaser.Events.EventEmitter();