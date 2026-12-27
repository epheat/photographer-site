import Phaser from 'phaser';

export const events: any = {
  monsterReachedPathEnd: "monster-reached-path-end",
  monsterKilled: "monster-killed",
  bossFreezesTowers: "boss-freezes-towers",
  bossSummons: "boss-summons",

  selectCard: "select-card",
  buyCard: "buy-card",
  refreshShop: "refresh-shop",
  buyXp: "buy-xp",
  sellSelected: "sell-selected",
  skipCooldown: "skip-cooldown",
  toggleSpell: "toggle-spell",
  pickRelic: "pick-relic",
  toggleShopLock: "toggle-shop-lock",
}
export const eventBus: Phaser.Events.EventEmitter = new Phaser.Events.EventEmitter();