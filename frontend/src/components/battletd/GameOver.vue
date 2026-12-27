<template>
  <div class="battletd-game-over">
    <h2>Your castle has fallen</h2>
    <div class="columns">
      <div class="score">
        <span>Wave {{ gameState.waveState.waveNumber }}</span>
        <strong class="total">{{ total.toLocaleString() }}</strong>
        <div v-for="(label, part) in scoreLabels" :key="part" class="part">
          <span>{{ label }}</span>
          <span>{{ score[part].toLocaleString() }}</span>
        </div>
        <GameButton variant="primary" @click="$emit('restart')">Play again</GameButton>
        <GameButton @click="$emit('leave')">Other maps</GameButton>
      </div>
      <Leaderboard :day="gameState.rules.daily?.day" />
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import GameButton from "@/components/battletd/GameButton.vue";
import Leaderboard from "@/components/battletd/Leaderboard.vue";
import { keepRun } from "@/components/battletd/highScores";
import { GameState } from "@/phaser/battletd/model/GameState";
import { Score, scoreLabels, totalScore } from "@/phaser/battletd/model/Score";

export default defineComponent({
  components: {GameButton, Leaderboard},
  emits: ['restart', 'leave'],
  props: {
    gameState: {
      type: Object as PropType<GameState>,
      required: true,
    },
  },
  data() {
    return {
      scoreLabels,
    }
  },
  computed: {
    score(): Score {
      return this.gameState.playerState.score;
    },
    total(): number {
      return totalScore(this.score);
    },
  },
  // before the leaderboard inside loads, because that is what saves it
  created() {
    keepRun({ score: this.total, wave: this.gameState.waveState.waveNumber }, this.gameState.rules.daily?.day);
  },
})
</script>

<style lang="scss" scoped>
.battletd-game-over {
  position: absolute;
  z-index: 4;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  background-color: rgba(27, 29, 42, 0.92);

  h2 {
    margin: 0;
    font-size: 26px;
  }
}

.columns {
  display: flex;
  gap: 36px;
}

.score {
  display: flex;
  flex-direction: column;
  width: 200px;
  color: var(--td-muted);
  font-size: 14px;
  font-variant-numeric: tabular-nums;

  .total {
    margin-bottom: 8px;
    color: var(--td-accent);
    font-size: 36px;
    line-height: 1.2;
  }
  .part {
    display: flex;
    justify-content: space-between;
    padding: 3px 0;
  }
  .battletd-button {
    margin-top: 16px;

    & + .battletd-button {
      margin-top: 8px;
    }
  }
}

@container battletd (max-width: 560px) {
  .battletd-game-over {
    justify-content: flex-start;
    gap: 12px;
    padding: 20px 0;
    overflow-y: auto;

    h2 {
      font-size: 22px;
    }
  }
  .columns {
    flex-direction: column;
    align-items: center;
    gap: 20px;
  }
  .score {
    width: 260px;
  }
}
</style>
