<template>
  <div class="battletd-selected-tower">
    <template v-if="tower">
      <strong>{{ tower.towerId }} {{ "★".repeat(tower.stars) }}</strong>
      <span>Level {{ level }}, {{ Math.round(stats.damage) }} damage</span>
      <span>{{ (1000 / stats.reloadTime).toFixed(1) }} shots/s, {{ Math.round(stats.range) }} range</span>
      <GameButton variant="danger" class="sell" @click="sell">Sell <span class="coin" /> {{ sellValue(tower) }}</GameButton>
      <span v-if="!placed && atTowerLimit" class="warning">Tower limit reached</span>
    </template>
    <span v-else>Select a tower to see its stats or sell it.</span>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import GameButton from "@/components/battletd/GameButton.vue";
import { eventBus, events } from "@/phaser/battletd/events/EventBus";
import { GameState, TowerInstance } from "@/phaser/battletd/model/GameState";
import { playerProgress } from "@/phaser/battletd/model/PlayerLevel";
import { synergyBonuses } from "@/phaser/battletd/model/Synergies";
import { levelForXp, sellValue, TowerStats, towerStats } from "@/phaser/battletd/model/Upgrades";

export default defineComponent({
  components: {GameButton},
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
      return towerStats(this.tower!, false, synergyBonuses(this.gameState.mapState));
    },
    level(): number {
      return levelForXp(this.tower!.xp);
    },
    atTowerLimit(): boolean {
      return Object.keys(this.gameState.mapState.towers).length
        >= playerProgress(this.gameState.playerState.xp).towerLimit;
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

.sell {
  align-self: flex-start;
  min-height: 26px;
  margin-top: 4px;
  padding: 0 10px;
}

.warning {
  color: #ff8a8a;
  font-weight: bold;
}
</style>
