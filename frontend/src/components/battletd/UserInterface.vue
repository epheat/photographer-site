<template>
  <div class="battletd-ui">
    <div class="top-bar">
      <Button @click="showShop = !showShop">Shop</Button>
      <div class="player-gold" title="Gold">
        <div class="coin" />
        {{ gameState.playerState.gold }}
        <span class="interest" title="Interest at the end of the round: 1 for every 10 gold you keep">+{{ interest }}</span>
      </div>
      <WaveInfo :waveState="gameState.waveState"/>
      <div class="castle-hp" title="Castle health">
        <span>Castle {{ castle.hp }} / {{ castle.maxHp }}</span>
        <div class="hp-bar"><div :style="{ width: `${100 * castle.hp / castle.maxHp}%` }"/></div>
      </div>
    </div>
    <div class="middle">
      <div class="map-area">
        <slot />
        <Transition name="slide">
          <Shop v-if="showShop && !gameOver" class="shop" :gameState="gameState" @closeShop="showShop = false" />
        </Transition>
        <div class="game-over" v-if="gameOver">
          <h2>Your castle has fallen</h2>
          <p>You made it to wave {{ gameState.waveState.waveNumber }}.</p>
          <Button submit @click="$emit('restart')">Play again</Button>
        </div>
      </div>
      <SynergyPanel class="side" :gameState="gameState" />
    </div>
    <div class="bottom">
      <Bench
        :towers="gameState.playerState.bench"
        :selectedCard="gameState.playerState.selectedCard"
        @toggleSelected="toggleSelected"
      />
      <SelectedTower class="side" :gameState="gameState" />
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { events, eventBus } from "@/phaser/battletd/events/EventBus";
import Shop from "@/components/battletd/Shop.vue";
import Button from "@/components/Button.vue";
import SelectedTower from "@/components/battletd/SelectedTower.vue";
import SynergyPanel from "@/components/battletd/SynergyPanel.vue";
import Bench from "@/components/battletd/Bench.vue";
import WaveInfo from "@/components/battletd/WaveInfo.vue";
import { BattleTDGameState, PlayerState, WavePhase } from "@/phaser/battletd/model/GameState";
import { BattleTDGameSimulator } from "@/phaser/battletd/model/GameSimulator";

export default defineComponent({
  components: {Bench, Button, SelectedTower, Shop, SynergyPanel, WaveInfo},
  emits: ['restart'],
  props: {
    gameState: {
      type: Object as PropType<BattleTDGameState>,
      required: true,
    },
  },
  data() {
    return {
      showShop: true,
    }
  },
  computed: {
    castle(): PlayerState["castle"] {
      return this.gameState.playerState.castle;
    },
    interest(): number {
      return BattleTDGameSimulator.interestOn(this.gameState.playerState.gold);
    },
    gameOver(): boolean {
      return this.castle.hp <= 0;
    },
  },
  watch: {
    // bring up the new stock each round, and get out of the way for the battle
    'gameState.waveState.phase'(phase: WavePhase) {
      if (phase == WavePhase.BuyPhase) {
        this.showShop = this.gameState.playerState.selectedCard == undefined;
      } else {
        this.showShop = false;
      }
    }
  },
  methods: {
    toggleSelected(index: number) {
      this.showShop = false;
      if (this.gameState.playerState.selectedCard === index) {
        eventBus.emit(events.selectCard, undefined);
      } else {
        eventBus.emit(events.selectCard, index);
      }
    },
  }
})
</script>

<style lang="scss">
.battletd-ui {
  width: 770px;
  margin: 0 auto;

  .coin {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background-image: radial-gradient(#f1f199, #c9c946);
    outline: 1px outset #c9c946;
  }
}
</style>
<style lang="scss" scoped>
.top-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  background-color: #bcc7d5;
  border-radius: 6px 6px 0 0;
}

.player-gold {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 42px;
  font-size: 20px;
  font-weight: bold;
}

.interest {
  color: #2a7a3f;
  font-size: 14px;
}

.castle-hp {
  width: 120px;
  font-size: 14px;

  .hp-bar {
    height: 8px;
    margin-top: 4px;
    border-radius: 4px;
    overflow: hidden;
    background-color: rgba(240, 240, 240, 0.8);

    div {
      height: 100%;
      background-color: #c93b3b;
      transition: width 0.2s;
    }
  }
}

.middle {
  display: grid;
  grid-template-columns: 640px 1fr;
}

.bottom {
  display: grid;
  grid-template-columns: 1fr 186px;
  align-items: center;
  min-height: 92px;
  background-color: #abacbf;
  border-radius: 0 0 6px 6px;

  .side {
    padding-right: 8px;
  }
}

.map-area {
  position: relative;
  overflow: hidden; // the shop slides in from outside of it
}

.shop {
  position: absolute;
  top: 12px;
  left: 50%;
  width: 600px;
  margin-left: -308px;
}

.slide-enter-active, .slide-leave-active {
  transition: transform 0.3s ease-out;
}
.slide-leave-active {
  pointer-events: none; // the map can be used right away
}
.slide-enter-from, .slide-leave-to {
  transform: translateX(-640px);
}

.game-over {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: rgba(30, 28, 40, 0.75);
  color: white;

  h2 {
    margin: 0;
  }
}
</style>
