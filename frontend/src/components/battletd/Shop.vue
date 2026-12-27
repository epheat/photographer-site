<template>
  <div class="battletd-shop">
    <div class="header">
      <h2>Shop</h2>
      <span class="notice" v-if="benchFull">Bench full</span>
      <Button :class="{ unavailable: !canRefresh }" @click="refresh">
        Refresh <span class="coin" /> {{ refreshCost }}
      </Button>
      <Button :submit="locked" title="Keep these towers for the next round" @click="toggleLock">
        {{ locked ? "Locked" : "Lock" }}
      </Button>
      <Button @click="$emit('closeShop')">Close</Button>
    </div>
    <div class="player-level">
      <strong>Level {{ level.level }}</strong>
      <div class="xp-bar" :title="xpText"><div :style="{ width: `${xpPercent}%` }"/><span>{{ xpText }}</span></div>
      <Button v-if="level.xpToNext" :class="{ unavailable: gold < xpCost }" @click="buyXp">
        +{{ xpPerPurchase }} XP <span class="coin" /> {{ xpCost }}
      </Button>
      <div class="odds" title="Chance of each rarity at your level">
        <span v-for="(chance, rarity) in level.odds" :key="rarity" :class="`rarity-${rarity}`" :title="rarity">{{ chance }}%</span>
      </div>
    </div>
    <div class="cards-container">
      <template v-for="(card, index) in cards" :key="index">
        <TowerCard
            v-if="card"
            :card="card"
            :owned="countCopies(gameState, card.towerId)"
            :disabled="!hasRoom(card) || card.cost > gold"
            @clickTowerCard="buyCard(index)"
        />
        <div v-else class="sold">Sold</div>
      </template>
      <div v-if="cards.length < maxShopSize" class="sold">Unlocks at level {{ lastSlotLevel }}</div>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import Button from "@/components/Button.vue";
import {getTowerCard, TowerCard as TowerCardDef} from "@/phaser/battletd/model/Cards";
import TowerCard from "@/components/battletd/TowerCard.vue";
import {eventBus, events} from "@/phaser/battletd/events/EventBus";
import {GameState} from "@/phaser/battletd/model/GameState";
import {levelForShopSize, playerLevels, PlayerProgress, playerProgress} from "@/phaser/battletd/model/PlayerLevel";
import {countCopies, hasBenchRoom} from "@/phaser/battletd/model/Upgrades";
import {BattleTDGameSimulator} from "@/phaser/battletd/model/GameSimulator";

const MAX_SHOP_SIZE = Math.max(...playerLevels.map(level => level.shopSize));

export default defineComponent({
  components: {Button, TowerCard},
  emits: ['closeShop'],
  props: {
    gameState: {
      type: Object as PropType<GameState>,
      required: true,
    },
  },
  data() {
    return {
      refreshCost: BattleTDGameSimulator.REFRESH_COST,
      xpCost: BattleTDGameSimulator.XP_COST,
      xpPerPurchase: BattleTDGameSimulator.XP_PER_PURCHASE,
      maxShopSize: MAX_SHOP_SIZE,
      lastSlotLevel: levelForShopSize(MAX_SHOP_SIZE),
    }
  },
  computed: {
    // undefined once sold
    cards(): (TowerCardDef | undefined)[] {
      return this.gameState.shopState.offerings.map(towerId => towerId ? getTowerCard(towerId) : undefined);
    },
    gold(): number {
      return this.gameState.playerState.gold;
    },
    level(): PlayerProgress {
      return playerProgress(this.gameState.playerState.xp);
    },
    xpPercent(): number {
      return this.level.xpToNext ? 100 * this.level.xpIntoLevel / this.level.xpToNext : 100;
    },
    xpText(): string {
      return this.level.xpToNext ? `${this.level.xpIntoLevel} / ${this.level.xpToNext} XP` : "Max level";
    },
    locked(): boolean {
      return this.gameState.shopState.lock;
    },
    benchFull(): boolean {
      return this.gameState.playerState.bench.length >= BattleTDGameSimulator.BENCH_SIZE;
    },
    canRefresh(): boolean {
      return this.gold >= this.refreshCost;
    }
  },
  methods: {
    countCopies,
    hasRoom(card: TowerCardDef): boolean {
      return hasBenchRoom(this.gameState, card.towerId, BattleTDGameSimulator.BENCH_SIZE);
    },
    buyCard(index: number) {
      eventBus.emit(events.buyCard, index);
    },
    refresh() {
      eventBus.emit(events.refreshShop);
    },
    buyXp() {
      eventBus.emit(events.buyXp);
    },
    toggleLock() {
      eventBus.emit(events.toggleShopLock);
    },
  }
})
</script>

<style lang="scss" scoped>
.battletd-shop {
  border-radius: 6px;
  background-color: #bcc7d5;
  box-shadow: 0 4px 6px 2px rgba(40, 40, 40, 0.6);
  padding: 8px;
}

.player-level {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 4px 8px;

  .xp-bar {
    position: relative;
    flex: 1;
    height: 18px;
    border-radius: 4px;
    overflow: hidden;
    background-color: rgba(240, 240, 240, 0.8);
    font-size: 12px;
    line-height: 18px;
    text-align: center;

    div {
      position: absolute;
      height: 100%;
      background-color: #7d9cdc;
      transition: width 0.2s;
    }
    span {
      position: relative;
    }
  }
}

.odds {
  display: flex;
  border-radius: 4px;
  overflow: hidden;
  font-size: 12px;

  span {
    padding: 3px 5px;
  }
  .rarity-common {
    background-color: #96deff;
  }
  .rarity-uncommon {
    background-color: #96ffc7;
  }
  .rarity-rare {
    background-color: #ff9696;
  }
  .rarity-epic {
    background-color: #c096ff;
  }
  .rarity-legendary {
    background-color: #ffc296;
  }
}

.header, .player-level {
  .ps-button, .notice {
    white-space: nowrap;
  }

  .notice {
    font-size: 14px;
  }

  .coin {
    display: inline-block;
    margin: 0 2px;
  }

  .unavailable {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;

  h2 {
    margin: 0 auto 0 4px;
  }
}

.cards-container {
  display: flex;
  gap: 6px;
  justify-content: center;
  padding: 8px 4px;
  background-color: #abacbf;
  border-radius: 6px;
  box-shadow: inset 0 0 2px rgba(40, 40, 40, 0.8);
}

.sold {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 140px;
  min-height: 232px;
  text-align: center;
  border: 2px dashed rgba(40, 40, 40, 0.3);
  border-radius: 6px;
  color: rgba(40, 40, 40, 0.6);
}
</style>
