<template>
  <div class="battletd-selected-tower">
    <template v-if="tower">
      <strong>{{ tower.towerId }} {{ "★".repeat(tower.stars) }}</strong>
      <span>Level {{ level }}, {{ Math.round(stats.damage) }} damage</span>
      <span>{{ (1000 / stats.reloadTime).toFixed(1) }} shots/s, {{ Math.round(stats.range) }} range</span>
      <div class="actions">
        <Button cancel title="Sell this tower" @click="sell">Sell <span class="coin" /> {{ sellValue(tower) }}</Button>
        <Button
            v-if="placed"
            :class="{ unavailable: benchFull }"
            :title="benchFull ? 'Your bench is full' : 'Move this tower back to the bench'"
            @click="returnToBench"
        >
          To bench
        </Button>
      </div>
      <span v-if="!placed && atTowerLimit" class="warning">Tower limit reached</span>
    </template>
    <span v-else>Select a tower to see its stats, sell it or move it.</span>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import Button from "@/components/Button.vue";
import { eventBus, events } from "@/phaser/battletd/events/EventBus";
import { BattleTDGameSimulator } from "@/phaser/battletd/model/GameSimulator";
import { GameState, TowerInstance } from "@/phaser/battletd/model/GameState";
import { playerProgress } from "@/phaser/battletd/model/PlayerLevel";
import { synergyBonuses } from "@/phaser/battletd/model/Synergies";
import { levelForXp, sellValue, TowerStats, towerStats } from "@/phaser/battletd/model/Upgrades";

export default defineComponent({
  components: {Button},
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
    benchFull(): boolean {
      return this.gameState.playerState.bench.length >= BattleTDGameSimulator.BENCH_SIZE;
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
    returnToBench() {
      eventBus.emit(events.returnSelected);
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-selected-tower {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;

  strong {
    font-size: 14px;
  }
}

.actions {
  display: flex;
  gap: 6px;
  margin-top: 4px;

  .ps-button {
    padding: 4px 8px;
    font-size: 13px;
    white-space: nowrap;
  }
  .coin {
    display: inline-block;
  }
  .unavailable {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.warning {
  color: #9f1515;
  font-weight: bold;
}
</style>
