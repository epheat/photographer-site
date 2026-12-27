<template>
  <div class="battletd-announcement" role="status">
    <!-- keyed, so that the next message starts the animation over -->
    <div v-if="message" :key="message.id" class="banner" :class="{ danger: message.danger }" @animationend.self="message = undefined">
      <Confetti v-if="!message.danger" :count="16" :reach="130" />
      <strong>{{ message.title }}</strong>
      <span>{{ message.text }}</span>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import Confetti from "@/components/battletd/Confetti.vue";
import { bossDefinitions } from "@/phaser/battletd/model/Enemies";
import { bossesInWave } from "@/phaser/battletd/model/GameRules";
import { GameState } from "@/phaser/battletd/model/GameState";
import { towerLimit } from "@/phaser/battletd/model/Relics";
import { playerLevels, playerProgress } from "@/phaser/battletd/model/PlayerLevel";

interface Message {
  id: string,
  title: string,
  text: string,
  danger?: boolean,
}

export default defineComponent({
  components: {Confetti},
  props: {
    gameState: {
      type: Object as PropType<GameState>,
      required: true,
    },
  },
  data() {
    return {
      message: undefined as Message | undefined,
    }
  },
  watch: {
    'gameState.playerState.xp'(xp: number, before: number) {
      const { level, shopSize } = playerProgress(xp);
      const levelBefore = playerProgress(before).level;
      if (level > levelBefore) {
        const newSlot = shopSize > playerLevels[levelBefore - 1].shopSize;
        this.message = {
          id: `level-${level}`,
          title: `Level ${level}`,
          text: `${towerLimit(this.gameState)} towers allowed${newSlot ? ", new shop slot" : ""}`,
        };
      }
    },
    'gameState.waveState.waveNumber'(waveNumber: number) {
      const bosses = bossesInWave(this.gameState.rules, waveNumber).map(boss => bossDefinitions[boss]!);
      if (bosses.length > 0) {
        this.message = {
          id: `boss-${waveNumber}`,
          title: bosses.map(boss => boss.name).join(" & "),
          text: bosses.map(boss => boss.description).join(". "),
          danger: true,
        };
      }
    },
    // Another game has nothing to announce yet. This has to stay below the others, which react to the change as well.
    gameState() {
      this.message = undefined;
    },
  }
})
</script>

<style lang="scss" scoped>
.battletd-announcement {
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
  text-align: center;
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

  @container battletd (max-width: 560px) {
    margin: 0 12px;
    padding: 14px 24px;

    strong {
      font-size: 26px;
    }
  }

  &.danger {
    border-color: #ff6b5e;

    strong {
      color: #ff6b5e;
    }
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
