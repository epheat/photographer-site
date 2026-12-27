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
import { GameState, WavePhase, WaveState } from '@/phaser/battletd/model/GameState';
import { bossesInWave } from '@/phaser/battletd/model/GameRules';
import { eventBus, events } from '@/phaser/battletd/events/EventBus';
import { defineComponent, PropType } from 'vue';

export default defineComponent({
  emits: ['skip'],
  props: {
    gameState: {
      type: Object as PropType<GameState>,
      required: true,
    }
  },
  methods: {
    skip() {
      eventBus.emit(events.skipCooldown);
      this.$emit('skip');
    }
  },
  computed: {
    waveState(): WaveState {
      return this.gameState.waveState;
    },
    canSkip(): boolean {
      return this.gameState.started && !this.inBattle;
    },
    inBattle(): boolean {
      return this.waveState.phase == WavePhase.BattlePhase;
    },
    bossNext(): boolean {
      const { phase, waveNumber } = this.waveState;
      return phase == WavePhase.BuyPhase && bossesInWave(this.gameState.rules, waveNumber + 1).length > 0;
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
      } else if (!this.gameState.started) {
        return "";
      } else if (phase == WavePhase.BuyPhase) {
        return waveNumber == 0 ? `Starts in ${seconds}s` : `+${lastIncome + lastInterest} gold, ${seconds}s`;
      } else if (phase == WavePhase.PreBattlePhase) {
        return `${enemyCount} incoming`;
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
    margin: -10px 0;
    padding: 10px 8px; // more to aim at than just the text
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

  @container battletd (max-width: 560px) {
    font-size: 12px;

    .row {
      flex-direction: column;
      line-height: 1.3;
    }
    .bar {
      height: 4px;
      margin-top: 2px;
    }
  }
}
</style>
