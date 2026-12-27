import Phaser from 'phaser';

export const events: any = {
  monsterReachedPathEnd: "monster-reached-path-end",
  monsterKilled: "monster-killed",

  selectCard: "select-card",
  buyCard: "buy-card",
  refreshShop: "refresh-shop",
  buyXp: "buy-xp",
  sellSelected: "sell-selected",
  returnSelected: "return-selected",
  skipCooldown: "skip-cooldown",
  toggleShopLock: "toggle-shop-lock",
}
export const eventBus: Phaser.Events.EventEmitter = new Phaser.Events.EventEmitter();