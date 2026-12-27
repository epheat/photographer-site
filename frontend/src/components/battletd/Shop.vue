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
import {countCopies, hasBenchRoom} from "@/phaser/battletd/model/Upgrades";
import {BattleTDGameSimulator} from "@/phaser/battletd/model/GameSimulator";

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

.header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;

  h2 {
    margin: 0 auto 0 4px;
  }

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

.cards-container {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  padding: 8px;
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
  min-height: 210px;
  border: 2px dashed rgba(40, 40, 40, 0.3);
  border-radius: 6px;
  color: rgba(40, 40, 40, 0.6);
}
</style>
