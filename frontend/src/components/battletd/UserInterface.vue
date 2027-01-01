<template>
  <div class="battletd-ui" :class="{ portrait: gameState.rules.daily }" :style="{ '--map-ratio': mapAspectRatio }">
    <div class="top-bar">
      <GameButton variant="primary" :disabled="!gameState.started" @click="showShop = !showShop">Shop</GameButton>
      <div class="stat" role="img" :aria-label="`${gameState.playerState.gold} gold, and ${interest} more at the end of the round`">
        <div class="coin" />
        <strong>{{ gameState.playerState.gold }}</strong>
        <span class="interest">+{{ interest }}</span>
      </div>
      <div class="stat" role="img" :aria-label="`${towerCount} of ${towerLimit} towers`">
        <GameIcon :path="towerIcon" />
        <strong :class="{ full: towerCount >= towerLimit }">{{ towerCount }}/{{ towerLimit }}</strong>
      </div>
      <WaveInfo :gameState="gameState" @skip="showShop = false" />
      <div class="stat castle" role="img" :aria-label="`Castle health ${castle.hp} of ${castle.maxHp}`">
        <GameIcon :path="heartIcon" />
        <strong>{{ castle.hp }}</strong>
        <div class="hp-bar"><div :style="{ width: `${100 * castle.hp / castle.maxHp}%` }"/></div>
      </div>
    </div>
    <div class="map-area" :style="{ aspectRatio: mapAspectRatio }">
      <div class="map" @pointerdown="startMove"><slot /></div>
      <div class="score" title="Score">{{ score.toLocaleString() }}</div>
      <BossBars :bosses="gameState.waveState.bosses" />
      <BonusBar
          :class="{ 'let-through': placing }"
          :rules="gameState.rules.daily?.rules ?? []"
          :relics="gameState.playerState.relics"
          :selected="selectedBonus"
          @select="toggleBonus"
      />
      <SynergyDrawer :gameState="gameState" />
      <div v-if="hasDetails" class="details" :class="{ 'at-top': detailsAtTop, 'let-through': placing }">
        <BonusDetails v-if="selectedBonus" :bonus="selectedBonus" />
        <SelectedTower v-else :gameState="gameState" />
      </div>
      <WavePreview
          v-if="buyPhase && !gameOver && !(hasDetails && !detailsAtTop)"
          :class="{ 'let-through': placing }"
          :enemies="gameState.waveState.nextWave"
          :modifiers="gameState.rules.modifiers"
      />
      <Transition name="fade">
        <div v-if="dragged" ref="trash" class="trash" :class="{ over: overTrash }" role="img" aria-label="Sell">
          <GameIcon :path="trashIcon" />
          <span>+{{ sellValue(dragged, gameState.rules) }} <span class="coin" /></span>
        </div>
      </Transition>
      <SpellButton v-if="hasSpell && inBattle" :playerState="gameState.playerState" />
      <FastForwardButton v-if="inBattle && gameState.started && !gameOver" :speed="gameState.battleSpeed" />
      <Transition name="slide">
        <Shop v-if="shopOpen" class="shop" :gameState="gameState" @closeShop="showShop = false" />
      </Transition>
      <Announcement :gameState="gameState" />
      <RelicPicker v-if="gameState.playerState.relicOffer" :relics="gameState.playerState.relicOffer" />
      <StartScreen
          v-if="!gameState.started"
          :rules="gameState.rules"
          :saves="saves"
          :savesStatus="savesStatus"
          @start="$emit('start')"
          @continue="$emit('continue', $event)"
          @switchMode="$emit('switchMode')"
          @retry="$emit('retry')"
      />
      <GameOver v-if="gameOver" :gameState="gameState" @restart="$emit('restart')" @leave="$emit('leave')" />
    </div>
    <Bench
        ref="bench"
        :towers="gameState.playerState.bench"
        :rules="gameState.rules"
        :selectedCard="gameState.playerState.selectedCard"
        @toggleSelected="toggleSelected"
        @pressed="startDrag"
    />
    <slot name="overlay" />
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { events, eventBus } from "@/phaser/battletd/events/EventBus";
import Shop from "@/components/battletd/Shop.vue";
import FastForwardButton from "@/components/battletd/FastForwardButton.vue";
import GameButton from "@/components/battletd/GameButton.vue";
import GameOver from "@/components/battletd/GameOver.vue";
import SelectedTower from "@/components/battletd/SelectedTower.vue";
import SynergyDrawer from "@/components/battletd/SynergyDrawer.vue";
import Announcement from "@/components/battletd/Announcement.vue";
import BossBars from "@/components/battletd/BossBars.vue";
import Bench from "@/components/battletd/Bench.vue";
import BonusBar from "@/components/battletd/BonusBar.vue";
import BonusDetails from "@/components/battletd/BonusDetails.vue";
import GameIcon from "@/components/battletd/GameIcon.vue";
import StartScreen from "@/components/battletd/StartScreen.vue";
import { GameSaves, SavesStatus } from "@/components/battletd/gameSaves";
import { dragToMap, DropPoint } from "@/components/battletd/dragToMap";
import { heartIcon, towerIcon, trashIcon } from "@/components/battletd/icons";
import { mapSize } from "@/phaser/battletd/BattleTD";
import { DailyRuleId } from "@/phaser/battletd/model/DailyRules";
import { TILE_SIZE } from "@/phaser/battletd/model/Common";
import RelicPicker from "@/components/battletd/RelicPicker.vue";
import SpellButton from "@/components/battletd/SpellButton.vue";
import WavePreview from "@/components/battletd/WavePreview.vue";
import WaveInfo from "@/components/battletd/WaveInfo.vue";
import { BattleTDGameState, PlayerState, TowerInstance, WavePhase } from "@/phaser/battletd/model/GameState";
import { RelicId, towerLimit } from "@/phaser/battletd/model/Relics";
import { totalScore } from "@/phaser/battletd/model/Score";
import { sellValue } from "@/phaser/battletd/model/Upgrades";
import { synergyProgress } from "@/phaser/battletd/model/Synergies";
import { SynergyId } from "@/phaser/battletd/model/Towers";
import { BattleTDGameSimulator } from "@/phaser/battletd/model/GameSimulator";

export default defineComponent({
  components: {
    Announcement, Bench, BonusBar, BonusDetails, BossBars, FastForwardButton, GameButton, GameIcon, GameOver, RelicPicker, SelectedTower,
    Shop, SpellButton, StartScreen, SynergyDrawer, WaveInfo, WavePreview
  },
  emits: ['start', 'continue', 'retry', 'restart', 'leave', 'switchMode'],
  props: {
    gameState: {
      type: Object as PropType<BattleTDGameState>,
      required: true,
    },
    saves: {
      type: Object as PropType<GameSaves["games"]>,
      required: true,
    },
    savesStatus: {
      type: String as PropType<SavesStatus>,
      required: true,
    },
  },
  data() {
    return {
      showShop: true,
      selectedBonus: undefined as DailyRuleId | RelicId | undefined,
      dragging: false,
      overTrash: false,
      /** The pointers that were pressed outside of the open shop, and not let go yet. */
      pressedOutside: new Set<number>(),
      heartIcon,
      towerIcon,
      trashIcon,
    }
  },
  computed: {
    castle(): PlayerState["castle"] {
      return this.gameState.playerState.castle;
    },
    interest(): number {
      return BattleTDGameSimulator.interestOn(this.gameState.playerState.gold, this.gameState.rules.modifiers);
    },
    score(): number {
      return totalScore(this.gameState.playerState.score);
    },
    hasSelectedTower(): boolean {
      const { selectedCard, selectedTile } = this.gameState.playerState;
      return selectedCard != undefined || selectedTile != undefined;
    },
    /** A tower from the bench is about to go on the map. */
    placing(): boolean {
      return this.gameState.playerState.selectedCard != undefined;
    },
    /** The tower that is being dragged, from the bench or from another place on the map. */
    dragged(): TowerInstance | undefined {
      const { bench, selectedCard, movingTile } = this.gameState.playerState;
      return !this.dragging ? undefined
        : movingTile != undefined ? this.gameState.mapState.towers[movingTile]
        : selectedCard != undefined ? bench[selectedCard] : undefined;
    },
    hasDetails(): boolean {
      return !this.dragging && !this.gameOver && (this.selectedBonus != undefined || this.hasSelectedTower);
    },
    /** Out of the way of the tower that they are about. */
    detailsAtTop(): boolean {
      const { selectedTile } = this.gameState.playerState;
      const middle = mapSize(this.gameState.rules).height / TILE_SIZE / 2;
      return selectedTile != undefined && Number(selectedTile.split(",")[1]) >= middle;
    },
    mapAspectRatio(): string {
      const { width, height } = mapSize(this.gameState.rules);
      return `${width} / ${height}`;
    },
    towerLimit(): number {
      return towerLimit(this.gameState);
    },
    buyPhase(): boolean {
      return this.gameState.waveState.phase == WavePhase.BuyPhase;
    },
    inBattle(): boolean {
      return this.gameState.waveState.phase == WavePhase.BattlePhase;
    },
    hasSpell(): boolean {
      return synergyProgress(this.gameState, SynergyId.Magic).active != undefined;
    },
    towerCount(): number {
      return Object.keys(this.gameState.mapState.towers).length;
    },
    gameOver(): boolean {
      return this.castle.hp <= 0;
    },
    shopOpen(): boolean {
      return this.showShop && this.gameState.started && !this.gameOver;
    },
  },
  watch: {
    // a tower and a bonus show their details in the same place
    hasSelectedTower(selected: boolean) {
      if (selected) {
        this.selectedBonus = undefined;
      }
    },
    gameState() {
      this.selectedBonus = undefined;
      this.showShop = true;
    },
    // bring up the new stock each round, but leave closing the shop to the player
    'gameState.waveState.phase'(phase: WavePhase) {
      if (phase == WavePhase.BuyPhase && !this.placing && !this.dragging) {
        this.showShop = true;
      }
    }
  },
  mounted() {
    document.addEventListener("pointerdown", this.pressOutsideShop, { capture: true });
    document.addEventListener("pointerup", this.closeShopFromOutside);
  },
  beforeUnmount() {
    document.removeEventListener("pointerdown", this.pressOutsideShop, { capture: true });
    document.removeEventListener("pointerup", this.closeShopFromOutside);
  },
  methods: {
    sellValue,
    /** Anywhere but on something that has its own use while shopping, like the synergies. */
    isOutsideShop({ target }: PointerEvent): boolean {
      const inUse = target instanceof Element && target.closest(".battletd-shop, .battletd-synergy-drawer, button, a");
      return this.shopOpen && !this.gameState.playerState.relicOffer && !inUse;
    },
    pressOutsideShop(event: PointerEvent) {
      if (this.isOutsideShop(event)) {
        this.pressedOutside.add(event.pointerId);
      } else {
        this.pressedOutside.delete(event.pointerId);
      }
    },
    /**
     * Only for a press that started outside too. Holding fast-forward until the wave is over doesn't count: that button
     * is gone by then, so letting go lands on the map, next to the shop that has just opened.
     */
    closeShopFromOutside(event: PointerEvent) {
      if (this.pressedOutside.delete(event.pointerId) && this.isOutsideShop(event)) {
        this.showShop = false;
      }
    },
    toggleBonus(bonus: DailyRuleId | RelicId) {
      eventBus.emit(events.selectCard, undefined);
      this.selectedBonus = this.selectedBonus == bonus ? undefined : bonus;
    },
    /** A tower on the bench was pressed, which may turn out to be a tap. */
    startDrag(index: number, event: PointerEvent) {
      this.dragTower(event, () => {
        this.showShop = false;
        eventBus.emit(events.selectCard, index);
      }, index);
    },
    /** The map was pressed. If there is a tower, it can be dragged somewhere else. */
    startMove(event: PointerEvent) {
      this.dragTower(event, () => eventBus.emit(events.pickUpTower, event));
    },
    /** A tower from the bench makes room for itself while it is over there, and leaves the others alone when it isn't. */
    rearrangeBench(from: number, pointer: DropPoint): boolean {
      const slot = (this.$refs.bench as InstanceType<typeof Bench>).slotAt(pointer);
      const { selectedCard } = this.gameState.playerState;
      const target = slot ?? from;
      if (selectedCard != undefined && selectedCard != target) {
        eventBus.emit(events.moveCard, selectedCard, target);
      }
      return slot != undefined;
    },
    dragTower(event: PointerEvent, pickUp: () => void, benchIndex?: number) {
      let overBench = false;
      dragToMap(event, {
        onStart: () => {
          pickUp();
          this.dragging = true;
          this.dragging = this.dragged != undefined;
          return this.dragging;
        },
        onMove: points => {
          overBench = benchIndex != undefined && this.rearrangeBench(benchIndex, points[1]);
          this.overTrash = !overBench && this.isOverTrash(points);
          return overBench || this.overTrash;
        },
        onDrop: () => {
          if (this.overTrash) {
            eventBus.emit(events.sellSelected);
          }
          return overBench || this.overTrash;
        },
        onEnd: () => this.dragging = this.overTrash = false,
      });
    },
    /** Either the finger or the tower above it will do. */
    isOverTrash(points: DropPoint[]): boolean {
      const area = (this.$refs.trash as HTMLElement | undefined)?.getBoundingClientRect();
      return area != undefined && points.some(({ clientX, clientY }) =>
        clientX >= area.left && clientX <= area.right && clientY >= area.top && clientY <= area.bottom);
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
  max-width: 100%;
  margin: 0 auto;
  border-radius: 14px;
  background-color: var(--td-surface);
  box-shadow: 0 6px 24px rgba(27, 29, 42, 0.35);
  color: var(--td-text);
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;

  // small enough to have the map, the bar above it and the bench below it on the screen together
  &.portrait {
    --chrome: 150px;
    width: max(340px, min(480px, (100vh - var(--chrome)) * var(--map-ratio)));
    width: max(340px, min(480px, (100dvh - var(--chrome)) * var(--map-ratio)));
  }

  button {
    touch-action: manipulation; // no zooming in on a double tap
  }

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
.battletd-ui {
  position: relative;
  // components inside adapt to this, and not to the size of the screen
  container: battletd / inline-size;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.top-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  height: 52px;
  padding: 0 12px;

  @container battletd (max-width: 560px) {
    gap: 9px;
    padding: 0 8px;
  }
}

.stat {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--td-muted);
  font-size: 13px;
  font-variant-numeric: tabular-nums;

  strong {
    color: var(--td-text);
    font-size: 17px;

    &.full {
      color: #ff8a8a;
    }
  }
  .interest {
    color: #7ddc9a;

    // everything else has to stay in view on the smallest phones
    @container battletd (max-width: 350px) {
      display: none;
    }
  }

  @container battletd (max-width: 560px) {
    gap: 3px;
    font-size: 12px;

    strong {
      font-size: 15px;
    }
  }
}

.castle {
  color: #ee5a5a;

  .battletd-game-icon {
    fill: currentColor;
  }
  strong {
    min-width: 20px;
  }
  .hp-bar {
    width: 64px;
    height: 8px;
    border-radius: 4px;
    overflow: hidden;
    background-color: var(--td-raised);

    div {
      height: 100%;
      background-color: #ee5a5a;
      transition: width 0.2s;
    }

    @container battletd (max-width: 560px) {
      display: none;
    }
  }
}

.map-area {
  position: relative;
  overflow: hidden; // the shop and the synergies slide in from outside of it
}

.map {
  height: 100%;
}

.trash {
  position: absolute;
  right: 8px;
  bottom: 8px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 68px;
  height: 68px;
  border: 2px dashed #ff8a8a;
  border-radius: 14px;
  background-color: rgba(27, 29, 42, 0.85);
  color: #ff8a8a;
  font-size: 13px;
  font-weight: 700;
  pointer-events: none;
  transition: transform 0.12s, background-color 0.12s;

  &.over {
    border-style: solid;
    background-color: #b93743;
    color: white;
    transform: scale(1.12);
  }
}

.fade-enter-active, .fade-leave-active {
  transition: opacity 0.12s;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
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

.details {
  position: absolute;
  bottom: 6px;
  left: 8px;
  right: 52px; // leaves the synergies in view
  z-index: 1;
  padding: 10px 12px;
  border: 1px solid var(--td-border);
  border-radius: 12px;
  background-color: rgba(27, 29, 42, 0.92);

  &.at-top {
    top: 6px;
    bottom: auto;
  }
}

// towers can be built underneath
.let-through {
  pointer-events: none;
}

.shop {
  position: absolute;
  z-index: 2;
  top: 12px;
  left: 8px;
  right: 52px; // leaves the synergies in view
  max-width: 556px;

  @container battletd (max-width: 560px) {
    top: 6px;
    left: 6px;
  }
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

</style>
