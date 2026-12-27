<template>
  <div class="battletd-wave-info">
    <div class="row">
      <strong>Wave {{ waveState.waveNumber }}</strong>
      <span>{{ description }}</span>
    </div>
    <div class="bar" :class="{ battle: inBattle }"><div :style="{ width: `${progress * 100}%` }"/></div>
  </div>
</template>
<script lang="ts">
import { WavePhase, WaveState } from '@/phaser/battletd/model/GameState';
import { defineComponent, PropType } from 'vue';

export default defineComponent({
  props: {
    waveState: {
      type: Object as PropType<WaveState>,
      required: true,
    }
  },
  computed: {
    inBattle(): boolean {
      return this.waveState.phase == WavePhase.BattlePhase;
    },
    // time left in the current phase, or enemies left during a battle
    progress(): number {
      const { enemiesRemaining, enemyCount, phaseTimeRemainingMillis, phaseTime } = this.waveState;
      const [left, total] = this.inBattle ? [enemiesRemaining, enemyCount] : [phaseTimeRemainingMillis, phaseTime];
      return total > 0 ? Math.max(0, left / total) : 0;
    },
    description(): string {
      const { phase, waveNumber, lastIncome, enemiesRemaining, enemyCount, phaseTimeRemainingMillis } = this.waveState;
      const seconds = Math.ceil(phaseTimeRemainingMillis / 1000);
      if (phase == WavePhase.BuyPhase) {
        return waveNumber == 0
          ? `Buy and place towers! ${seconds}s`
          : `Cleared! +${lastIncome} gold. Next in ${seconds}s`;
      } else if (phase == WavePhase.PreBattlePhase) {
        return `${enemyCount} ${enemyCount == 1 ? "enemy" : "enemies"} incoming...`;
      }
      return `${enemiesRemaining} of ${enemyCount} left`;
    }
  }
})
</script>

<style lang="scss" scoped>
.battletd-wave-info {
  flex: 1;
  font-size: 14px;
  font-variant-numeric: tabular-nums;

  .row {
    display: flex;
    justify-content: space-between;
  }

  .bar {
    height: 8px;
    margin-top: 4px;
    border-radius: 4px;
    overflow: hidden;
    background-color: rgba(240, 240, 240, 0.8);

    div {
      height: 100%;
      background-color: #61739b;
    }
    &.battle div {
      background-color: #d8792b;
    }
  }
}
</style>
