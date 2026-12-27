<template>
  <div class="battletd-level-up" role="status">
    <!-- keyed by level, so that reaching the next one starts the animation over -->
    <div v-if="announced" :key="announced.level" class="banner" @animationend.self="announced = undefined">
      <Confetti :count="16" :reach="130" />
      <strong>Level {{ announced.level }}</strong>
      <span>{{ announced.towerLimit }} towers allowed{{ announced.newSlot ? ", new shop slot" : "" }}</span>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent } from "vue";
import Confetti from "@/components/battletd/Confetti.vue";
import { playerLevels, PlayerProgress, playerProgress } from "@/phaser/battletd/model/PlayerLevel";

export default defineComponent({
  components: {Confetti},
  props: {
    xp: {
      type: Number,
      required: true,
    },
  },
  data() {
    return {
      announced: undefined as (PlayerProgress & { newSlot: boolean }) | undefined,
    }
  },
  watch: {
    xp(xp: number, before: number) {
      const progress = playerProgress(xp);
      const levelBefore = playerProgress(before).level;
      if (progress.level > levelBefore) {
        this.announced = { ...progress, newSlot: progress.shopSize > playerLevels[levelBefore - 1].shopSize };
      } else if (progress.level < levelBefore) {
        this.announced = undefined; // a new game
      }
    }
  },
})
</script>

<style lang="scss" scoped>
.battletd-level-up {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.banner {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 16px 44px;
  border: 2px solid var(--td-accent);
  border-radius: 16px;
  background-color: rgba(27, 29, 42, 0.95);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  animation: announce 2.4s ease-out forwards;

  strong {
    color: var(--td-accent);
    font-size: 34px;
    line-height: 1.1;
  }
}

@keyframes announce {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
  10% {
    opacity: 1;
    transform: scale(1.08);
  }
  16%, 82% {
    opacity: 1;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: translateY(-16px);
  }
}
</style>
