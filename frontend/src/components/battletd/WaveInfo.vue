<template>
  <div class="battletd-wave-info">
    <div class="row">
      <div>
        <strong>Wave {{ waveState.waveNumber }}</strong>
        <button v-if="canSkip" type="button" class="skip" @click="skip">Skip &gt;</button>
      </div>
      <span :class="{ 'boss-next': bossNext }">{{ description }}</span>
    </div>
    <div class="bar" :class="{ battle: inBattle }"><div :style="{ width: `${progress * 100}%` }"/></div>
  </div>
</template>
<script lang="ts">
import { WavePhase, WaveState } from '@/phaser/battletd/model/GameState';
import { bossesForWave } from '@/phaser/battletd/model/Enemies';
import { eventBus, events } from '@/phaser/battletd/events/EventBus';
import { defineComponent, PropType } from 'vue';

export default defineComponent({
  props: {
    waveState: {
      type: Object as PropType<WaveState>,
      required: true,
    }
  },
  methods: {
    skip() {
      eventBus.emit(events.skipCooldown);
    }
  },
  computed: {
    canSkip(): boolean {
      return !this.inBattle;
    },
    inBattle(): boolean {
      return this.waveState.phase == WavePhase.BattlePhase;
    },
    bossNext(): boolean {
      const { phase, waveNumber } = this.waveState;
      return phase == WavePhase.BuyPhase && bossesForWave(waveNumber + 1).length > 0;
    },
    // time left in the current phase, or enemies left during a battle
    progress(): number {
      const { enemiesRemaining, enemyCount, phaseTimeRemainingMillis, phaseTime } = this.waveState;
      const [left, total] = this.inBattle ? [enemiesRemaining, enemyCount] : [phaseTimeRemainingMillis, phaseTime];
      return total > 0 ? Math.max(0, left / total) : 0;
    },
    description(): string {
      const { phase, waveNumber, lastIncome, lastInterest, enemiesRemaining, enemyCount, phaseTimeRemainingMillis } = this.waveState;
      const seconds = Math.ceil(phaseTimeRemainingMillis / 1000);
      if (this.bossNext) {
        return `Boss in ${seconds}s`;
      } else if (phase == WavePhase.BuyPhase) {
        return waveNumber == 0
          ? `Starts in ${seconds}s`
          : `+${lastIncome + lastInterest} gold, next in ${seconds}s`;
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
    white-space: nowrap;
  }

  .skip {
    margin-left: 8px;
    padding: 0;
    border: none;
    background: none;
    color: var(--td-accent);
    font: inherit;
    font-weight: 600;
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  }

  .boss-next {
    color: #ff8a7e;
    font-weight: 700;
  }

  .bar {
    height: 8px;
    margin-top: 4px;
    border-radius: 4px;
    overflow: hidden;
    background-color: var(--td-raised);

    div {
      height: 100%;
      background-color: #7ba7ff;
    }
    &.battle div {
      background-color: #ff9d4d;
    }
  }
}
</style>
