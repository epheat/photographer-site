<template>
  <div class="battletd-selected-tower">
    <template v-if="tower">
      <strong>{{ tower.towerId }} {{ "★".repeat(tower.stars) }}</strong>
      <div class="synergies">
        <span v-for="synergy in synergies" :key="synergy"><SynergyIcon :synergy="synergy" /> {{ synergy }}</span>
      </div>
      <span>Level {{ level }}, {{ Math.round(stats.damage) }} damage</span>
      <span>{{ (1000 / stats.reloadTime).toFixed(1) }} shots/s, {{ range }} range</span>
      <div class="actions">
        <GameButton variant="danger" @click="sell">Sell <span class="coin" /> {{ sellValue(tower) }}</GameButton>
        <span v-if="!placed && atTowerLimit" class="warning">Map full</span>
      </div>
    </template>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import GameButton from "@/components/battletd/GameButton.vue";
import SynergyIcon from "@/components/battletd/SynergyIcon.vue";
import { eventBus, events } from "@/phaser/battletd/events/EventBus";
import { GameState, TowerInstance } from "@/phaser/battletd/model/GameState";
import { towerLimit } from "@/phaser/battletd/model/Relics";
import { SynergyId, towerDefinitions } from "@/phaser/battletd/model/Towers";
import { levelForXp, sellValue, towerContext, TowerStats, towerStats } from "@/phaser/battletd/model/Upgrades";

export default defineComponent({
  components: {GameButton, SynergyIcon},
  props: {
    gameState: {
      type: Object as PropType<GameState>,
      required: true,
    },
  },
  computed: {
    placed(): boolean {
      return this.gameState.playerState.selectedTile != undefined;
    },
    tower(): TowerInstance | undefined {
      const { bench, selectedCard, selectedTile } = this.gameState.playerState;
      if (selectedTile != undefined) {
        return this.gameState.mapState.towers[selectedTile];
      }
      return selectedCard == undefined ? undefined : bench[selectedCard];
    },
    // leaves out the plot bonus, since that belongs to the spot and not to the tower
    stats(): TowerStats {
      return towerStats(this.tower!, towerContext(this.gameState, this.gameState.playerState.selectedTile));
    },
    synergies(): SynergyId[] {
      return towerDefinitions[this.tower!.towerId].synergies;
    },
    range(): string {
      const { minRange, range } = this.stats;
      return minRange > 0 ? `${minRange}-${Math.round(range)}` : `${Math.round(range)}`;
    },
    level(): number {
      return levelForXp(this.tower!.xp);
    },
    atTowerLimit(): boolean {
      return Object.keys(this.gameState.mapState.towers).length
        >= towerLimit(this.gameState.playerState);
    },
  },
  methods: {
    sellValue,
    sell() {
      eventBus.emit(events.sellSelected);
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-selected-tower {
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: var(--td-muted);
  font-size: 12px;

  strong {
    color: var(--td-text);
    font-size: 14px;
  }
}

.synergies {
  display: flex;
  gap: 8px;
  margin: 2px 0;
  color: var(--td-text);

  span {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .battletd-synergy-icon {
    width: 20px;
    height: 20px;
    border-radius: 6px;
  }
}

.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;

  .battletd-button {
    min-height: 26px;
    padding: 0 10px;
  }
}

.warning {
  color: #ff8a8a;
  font-weight: bold;
}
</style>
