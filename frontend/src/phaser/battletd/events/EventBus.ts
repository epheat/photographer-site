import Phaser from 'phaser';

export const events: any = {
  monsterReachedPathEnd: "monster-reached-path-end",
  monsterKilled: "monster-killed",
  bossFreezesTowers: "boss-freezes-towers",
  bossSummons: "boss-summons",
  bossHastens: "boss-hastens",
  bossShields: "boss-shields",

  selectCard: "select-card",
  buyCard: "buy-card",
  refreshShop: "refresh-shop",
  buyXp: "buy-xp",
  sellSelected: "sell-selected",
  skipCooldown: "skip-cooldown",
  toggleSpell: "toggle-spell",
  pickRelic: "pick-relic",
  toggleShopLock: "toggle-shop-lock",

  // dragging something from the UI onto the map, with a point in the browser window
  dragOverMap: "drag-over-map",
  dropOnMap: "drop-on-map",
  cancelDrag: "cancel-drag",
}
export const eventBus: Phaser.Events.EventEmitter = new Phaser.Events.EventEmitter();