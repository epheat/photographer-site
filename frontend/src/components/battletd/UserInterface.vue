<template>
  <div class="battletd-ui">
    <div class="top-bar">
      <GameButton variant="primary" @click="showShop = !showShop">Shop</GameButton>
      <div class="stat" title="Gold">
        <div class="coin" />
        <strong>{{ gameState.playerState.gold }}</strong>
        <span class="interest" title="Interest at the end of the round: 1 for every 10 gold you keep">+{{ interest }}</span>
      </div>
      <div class="stat" title="Towers on the map, out of how many your level allows">
        <span>Towers</span>
        <strong :class="{ full: towerCount >= level.towerLimit }">{{ towerCount }}/{{ level.towerLimit }}</strong>
      </div>
      <WaveInfo :waveState="gameState.waveState"/>
      <div class="castle-hp" title="Castle health">
        <span>Castle {{ castle.hp }} / {{ castle.maxHp }}</span>
        <div class="hp-bar"><div :style="{ width: `${100 * castle.hp / castle.maxHp}%` }"/></div>
      </div>
    </div>
    <div class="map-area">
      <slot />
      <BossBars :bosses="gameState.waveState.bosses" />
      <SynergyDrawer :gameState="gameState" />
      <Transition name="slide">
        <Shop v-if="showShop && !gameOver" class="shop" :gameState="gameState" @closeShop="showShop = false" />
      </Transition>
      <Announcement :gameState="gameState" />
      <div class="game-over" v-if="gameOver">
        <h2>Your castle has fallen</h2>
        <p>You made it to wave {{ gameState.waveState.waveNumber }}.</p>
        <GameButton variant="primary" @click="$emit('restart')">Play again</GameButton>
      </div>
    </div>
    <div class="bottom">
      <Bench
        :towers="gameState.playerState.bench"
        :selectedCard="gameState.playerState.selectedCard"
        @toggleSelected="toggleSelected"
      />
      <SelectedTower :gameState="gameState" />
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { events, eventBus } from "@/phaser/battletd/events/EventBus";
import Shop from "@/components/battletd/Shop.vue";
import GameButton from "@/components/battletd/GameButton.vue";
import SelectedTower from "@/components/battletd/SelectedTower.vue";
import SynergyDrawer from "@/components/battletd/SynergyDrawer.vue";
import Announcement from "@/components/battletd/Announcement.vue";
import BossBars from "@/components/battletd/BossBars.vue";
import Bench from "@/components/battletd/Bench.vue";
import WaveInfo from "@/components/battletd/WaveInfo.vue";
import { BattleTDGameState, PlayerState, WavePhase } from "@/phaser/battletd/model/GameState";
import { PlayerProgress, playerProgress } from "@/phaser/battletd/model/PlayerLevel";
import { BattleTDGameSimulator } from "@/phaser/battletd/model/GameSimulator";

export default defineComponent({
  components: {Announcement, Bench, BossBars, GameButton, SelectedTower, Shop, SynergyDrawer, WaveInfo},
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
    level(): PlayerProgress {
      return playerProgress(this.gameState.playerState.xp);
    },
    towerCount(): number {
      return Object.keys(this.gameState.mapState.towers).length;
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
// the theme, shared by all components inside
.battletd-ui {
  --td-surface: #1b1d2a;
  --td-raised: #2a2d40;
  --td-hover: #383c55;
  --td-border: #3b3f58;
  --td-text: #f0f1f7;
  --td-muted: #a4a9c0;
  --td-accent: #ffd15c;

  width: 640px;
  margin: 0 auto;
  border-radius: 14px;
  background-color: var(--td-surface);
  box-shadow: 0 6px 24px rgba(27, 29, 42, 0.35);
  color: var(--td-text);
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;

  .coin {
    flex: none;
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background-color: #ffd15c;
    box-shadow: inset 0 0 0 2px #c98f1c;
  }
}
</style>
<style lang="scss" scoped>
.top-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 12px;
}

.stat {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--td-muted);
  font-size: 13px;

  strong {
    color: var(--td-text);
    font-size: 18px;

    &.full {
      color: #ff8a8a;
    }
  }
  .interest {
    color: #7ddc9a;
  }
}

.castle-hp {
  width: 96px;
  font-size: 13px;

  .hp-bar {
    height: 8px;
    margin-top: 4px;
    border-radius: 4px;
    overflow: hidden;
    background-color: var(--td-raised);

    div {
      height: 100%;
      background-color: #ee5a5a;
      transition: width 0.2s;
    }
  }
}

.map-area {
  position: relative;
  overflow: hidden; // the shop and the synergies slide in from outside of it
}

.shop {
  position: absolute;
  z-index: 2;
  top: 12px;
  left: 8px; // leaves the synergies on the right in view
  width: 556px;
}

.slide-enter-active, .slide-leave-active {
  transition: transform 0.3s ease-out;
}
.slide-leave-active {
  pointer-events: none; // the map can be used right away
}
.slide-enter-from, .slide-leave-to {
  transform: translateX(-660px);
}

.game-over {
  position: absolute;
  z-index: 4;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: rgba(27, 29, 42, 0.8);

  h2 {
    margin: 0;
  }
}

.bottom {
  display: grid;
  grid-template-columns: 492px 1fr;
  align-items: center;
  height: 126px; // fits the details of a tower, so that nothing moves when they appear
}
</style>
