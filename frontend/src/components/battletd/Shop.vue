<template>
  <div class="battletd-shop">
    <!-- both rows share these columns, which keeps their buttons lined up -->
    <div class="controls">
      <div class="title">
        <h2>Shop</h2>
        <span class="notice" v-if="benchFull">Bench full</span>
      </div>
      <GameButton
          class="refresh"
          :disabled="gold < refreshCost"
          @click="refresh"
      >
        Refresh <span class="coin" /> {{ refreshCost }}
      </GameButton>
      <div class="pair">
        <GameButton
            :variant="locked ? 'primary' : 'default'"
            :aria-pressed="locked"
            @click="toggleLock"
        >
          {{ locked ? "Locked" : "Lock" }}
        </GameButton>
        <GameButton @click="$emit('closeShop')">Close</GameButton>
      </div>

      <div class="player-level">
        <strong>Level {{ level.level }}</strong>
        <div class="xp-bar"><div :style="{ width: `${xpPercent}%` }"/><span>{{ xpText }}</span></div>
      </div>
      <GameButton class="buy-xp" :disabled="!level.xpToNext || gold < xpCost" @click="buyXp">
        +{{ xpPerPurchase }} XP <span class="coin" /> {{ xpCost }}
      </GameButton>
      <div class="odds">
        <span v-for="(chance, rarity) in level.odds" :key="rarity" :class="`rarity-${rarity}`">{{ chance }}%</span>
      </div>
    </div>
    <div class="cards-container" :style="{ '--narrow-columns': narrowColumns }">
      <template v-for="(card, index) in cards" :key="index">
        <TowerCard
            v-if="card"
            :card="card"
            :rules="gameState.rules"
            :frozen="locked"
            :owned="countOwned(gameState, card.towerId)"
            :purchaseResult="purchaseResult(gameState, card.towerId)"
            :disabled="!hasRoom(card) || towerCost(card.towerId, gameState.rules) > gold"
            @clickTowerCard="buyCard(index)"
        />
        <div v-else class="sold">Sold</div>
      </template>
      <div v-for="level in lockedSlotLevels" :key="`level-${level}`" class="sold locked">Level {{ level }}</div>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import GameButton from "@/components/battletd/GameButton.vue";
import {getTowerCard, TowerCard as TowerCardDef, towerCost} from "@/phaser/battletd/model/Cards";
import TowerCard from "@/components/battletd/TowerCard.vue";
import {eventBus, events} from "@/phaser/battletd/events/EventBus";
import {GameState} from "@/phaser/battletd/model/GameState";
import {levelForShopSize, playerLevels, PlayerProgress, playerProgress} from "@/phaser/battletd/model/PlayerLevel";
import {countOwned, hasBenchRoom, purchaseResult} from "@/phaser/battletd/model/Upgrades";
import {BattleTDGameSimulator} from "@/phaser/battletd/model/GameSimulator";

const MAX_SHOP_SIZE = Math.max(...playerLevels.map(level => level.shopSize));

export default defineComponent({
  components: {GameButton, TowerCard},
  emits: ['closeShop'],
  props: {
    gameState: {
      type: Object as PropType<GameState>,
      required: true,
    },
  },
  data() {
    return {
      xpCost: BattleTDGameSimulator.XP_COST,
      xpPerPurchase: BattleTDGameSimulator.XP_PER_PURCHASE,
    }
  },
  computed: {
    // undefined once sold
    cards(): (TowerCardDef | undefined)[] {
      return this.gameState.shopState.offerings.map(towerId => towerId ? getTowerCard(towerId) : undefined);
    },
    /** The levels that unlock the slots which the shop doesn't have yet. */
    lockedSlotLevels(): number[] {
      const { length } = this.cards;
      return Array.from({ length: MAX_SHOP_SIZE - length }, (_, i) => levelForShopSize(length + i + 1));
    },
    /** On a small screen, a slot that is still locked doesn't get as much room. */
    narrowColumns(): string {
      return [...this.cards.map(() => "minmax(0, 1fr)"), ...this.lockedSlotLevels.map(() => "minmax(0, 0.4fr)")].join(" ");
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
    refreshCost(): number {
      return BattleTDGameSimulator.refreshCost(this.gameState);
    },
  },
  methods: {
    countOwned,
    purchaseResult,
    towerCost,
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
  padding: 12px;
  border: 1px solid var(--td-border);
  border-radius: 16px;
  background-color: var(--td-surface);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
}

.controls {
  display: grid;
  grid-template-columns: 1fr 122px 164px;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

@container battletd (max-width: 560px) {
  .battletd-shop {
    padding: 8px;
  }
  .controls {
    grid-template-columns: 1fr auto;
    gap: 6px;
    margin-bottom: 8px;

    // the controls of the shop itself first, and then everything about levels in the height of one button
    grid-template-areas: "refresh pair" "level buy-xp" "odds buy-xp";
    .refresh { grid-area: refresh; }
    .pair { grid-area: pair; }
    .player-level { grid-area: level; }
    .buy-xp { grid-area: buy-xp; }
    .odds { grid-area: odds; }

    .player-level {
      font-size: 13px;
      line-height: 16px;
    }
    .xp-bar {
      height: 14px;
      margin-right: 0;
      font-size: 11px;
      line-height: 14px;
    }
    .odds {
      height: 16px;
      margin-top: -3px;
      border-radius: 5px;
      font-size: 11px;
      line-height: 16px;
    }
    .title {
      display: contents;

      h2 { display: none; }
    }
    .notice {
      position: absolute;
      top: -4px;
      left: 50%;
      z-index: 3;
      padding: 1px 8px;
      border-radius: 8px;
      background-color: var(--td-surface);
      transform: translateX(-50%);
    }
  }
}

.title, .player-level {
  display: flex;
  align-items: center;
  gap: 10px;
}

.title {
  h2 {
    margin: 0;
    font-size: 22px;
  }
  .notice {
    color: #ff8a8a;
    font-size: 13px;
  }
}

.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.xp-bar {
  position: relative;
  flex: 1;
  height: 18px;
  margin-right: 6px;
  border-radius: 9px;
  overflow: hidden;
  background-color: var(--td-raised);
  font-size: 12px;
  line-height: 18px;
  text-align: center;

  div {
    position: absolute;
    height: 100%;
    background-color: #4a74d8;
    transition: width 0.25s;
  }
  span {
    position: relative;
  }
}

.odds {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  height: 32px;
  border-radius: 8px;
  overflow: hidden;
  color: #1b1d2a;
  font-size: 12px;
  font-weight: 700;
  line-height: 32px;
  text-align: center;

  .rarity-common {
    background-color: #63b3e8;
  }
  .rarity-uncommon {
    background-color: #55c98a;
  }
  .rarity-rare {
    background-color: #ee6f6f;
  }
  .rarity-epic {
    background-color: #a97bf0;
  }
  .rarity-legendary {
    background-color: #ffa552;
  }
}

.cards-container {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;

  @container battletd (max-width: 560px) {
    grid-template-columns: var(--narrow-columns);
    gap: 5px;
  }
}

.sold {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-height: 220px;
  padding: 4px 2px;
  border: 1px dashed var(--td-border);
  border-radius: 12px;
  color: var(--td-muted);
  font-size: 14px;
  text-align: center;

  @container battletd (max-width: 560px) {
    font-size: 12px;
  }
}
</style>
