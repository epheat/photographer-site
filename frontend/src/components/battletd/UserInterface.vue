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
        <strong :class="{ full: towerCount >= towerLimit }">{{ towerCount }}/{{ towerLimit }}</strong>
      </div>
      <WaveInfo :waveState="gameState.waveState"/>
      <div class="castle-hp" title="Castle health">
        <span>Castle {{ castle.hp }} / {{ castle.maxHp }}</span>
        <div class="hp-bar"><div :style="{ width: `${100 * castle.hp / castle.maxHp}%` }"/></div>
      </div>
    </div>
    <div class="map-area">
      <slot />
      <div class="score" title="Score">{{ score.toLocaleString() }}</div>
      <BossBars :bosses="gameState.waveState.bosses" />
      <SynergyDrawer :gameState="gameState" />
      <WavePreview
          v-if="buyPhase && !gameOver"
          :class="{ 'let-through': gameState.playerState.selectedCard != undefined }"
          :enemies="gameState.waveState.nextWave"
      />
      <SpellButton v-if="hasSpell && inBattle" :playerState="gameState.playerState" />
      <Transition name="slide">
        <Shop v-if="showShop && !gameOver" class="shop" :gameState="gameState" @closeShop="showShop = false" />
      </Transition>
      <Announcement :gameState="gameState" />
      <RelicPicker v-if="gameState.playerState.relicOffer" :relics="gameState.playerState.relicOffer" />
      <GameOver v-if="gameOver" :gameState="gameState" @restart="$emit('restart')" />
    </div>
    <div class="bottom">
      <div>
        <RelicBar :relics="gameState.playerState.relics" :selected="selectedRelic" @select="toggleRelic" />
        <Bench
          :towers="gameState.playerState.bench"
          :selectedCard="gameState.playerState.selectedCard"
          @toggleSelected="toggleSelected"
        />
      </div>
      <RelicDetails v-if="selectedRelic" :relic="selectedRelic" />
      <SelectedTower v-else :gameState="gameState" />
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { events, eventBus } from "@/phaser/battletd/events/EventBus";
import Shop from "@/components/battletd/Shop.vue";
import GameButton from "@/components/battletd/GameButton.vue";
import GameOver from "@/components/battletd/GameOver.vue";
import SelectedTower from "@/components/battletd/SelectedTower.vue";
import SynergyDrawer from "@/components/battletd/SynergyDrawer.vue";
import Announcement from "@/components/battletd/Announcement.vue";
import BossBars from "@/components/battletd/BossBars.vue";
import Bench from "@/components/battletd/Bench.vue";
import RelicBar from "@/components/battletd/RelicBar.vue";
import RelicDetails from "@/components/battletd/RelicDetails.vue";
import RelicPicker from "@/components/battletd/RelicPicker.vue";
import SpellButton from "@/components/battletd/SpellButton.vue";
import WavePreview from "@/components/battletd/WavePreview.vue";
import WaveInfo from "@/components/battletd/WaveInfo.vue";
import { BattleTDGameState, PlayerState, WavePhase } from "@/phaser/battletd/model/GameState";
import { RelicId, towerLimit } from "@/phaser/battletd/model/Relics";
import { totalScore } from "@/phaser/battletd/model/Score";
import { synergyProgress } from "@/phaser/battletd/model/Synergies";
import { SynergyId } from "@/phaser/battletd/model/Towers";
import { BattleTDGameSimulator } from "@/phaser/battletd/model/GameSimulator";

export default defineComponent({
  components: {Announcement, Bench, BossBars, GameButton, GameOver, RelicBar, RelicDetails, RelicPicker, SelectedTower, Shop, SpellButton, SynergyDrawer, WaveInfo, WavePreview},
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
      selectedRelic: undefined as RelicId | undefined,
    }
  },
  computed: {
    castle(): PlayerState["castle"] {
      return this.gameState.playerState.castle;
    },
    interest(): number {
      return BattleTDGameSimulator.interestOn(this.gameState.playerState.gold);
    },
    score(): number {
      return totalScore(this.gameState.playerState.score);
    },
    hasSelectedTower(): boolean {
      const { selectedCard, selectedTile } = this.gameState.playerState;
      return selectedCard != undefined || selectedTile != undefined;
    },
    towerLimit(): number {
      return towerLimit(this.gameState.playerState);
    },
    buyPhase(): boolean {
      return this.gameState.waveState.phase == WavePhase.BuyPhase;
    },
    inBattle(): boolean {
      return this.gameState.waveState.phase == WavePhase.BattlePhase;
    },
    hasSpell(): boolean {
      return synergyProgress(this.gameState.mapState, SynergyId.Magic).active != undefined;
    },
    towerCount(): number {
      return Object.keys(this.gameState.mapState.towers).length;
    },
    gameOver(): boolean {
      return this.castle.hp <= 0;
    },
  },
  watch: {
    // a tower and a relic show their details in the same place
    hasSelectedTower(selected: boolean) {
      if (selected) {
        this.selectedRelic = undefined;
      }
    },
    gameState() {
      this.selectedRelic = undefined;
    },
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
    toggleRelic(relic: RelicId) {
      eventBus.emit(events.selectCard, undefined);
      this.selectedRelic = this.selectedRelic == relic ? undefined : relic;
    },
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
.battletd-ui, .battletd-panel {
  --td-surface: #1b1d2a;
  --td-raised: #2a2d40;
  --td-hover: #383c55;
  --td-border: #3b3f58;
  --td-text: #f0f1f7;
  --td-muted: #a4a9c0;
  --td-accent: #ffd15c;

  box-sizing: border-box;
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

.score {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 4px 10px;
  border-radius: 10px;
  background-color: rgba(27, 29, 42, 0.8);
  font-size: 15px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}

// towers can be built underneath
.let-through {
  pointer-events: none;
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

.bottom {
  display: grid;
  grid-template-columns: 492px 1fr;
  align-items: center;
  height: 126px; // fits the details of a tower, so that nothing moves when they appear
}
</style>
