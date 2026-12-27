<template>
  <div class="battletd-start-screen">
    <div class="content">
      <template v-if="daily">
        <span class="date">{{ date }}</span>
        <h2>{{ themeName }}</h2>
        <ul class="rules">
          <li v-for="rule in daily.rules" :key="rule">
            <GameIcon :path="ruleIcons[rule]" />
            <div>
              <strong>{{ rule }}</strong>
              <span>{{ dailyRules[rule].description }}</span>
            </div>
          </li>
        </ul>
        <div class="synergies">
          <div v-for="synergy in rules.synergies" :key="synergy">
            <SynergyIcon :synergy="synergy" />
            {{ synergy }}
          </div>
        </div>
      </template>
      <h2 v-else>Classic</h2>
      <GameButton variant="primary" class="play" @click="$emit('start')">Play</GameButton>
      <button type="button" class="switch" @click="$emit('switchMode')">{{ daily ? "Classic map" : "Daily challenge" }}</button>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import GameButton from "@/components/battletd/GameButton.vue";
import GameIcon from "@/components/battletd/GameIcon.vue";
import SynergyIcon from "@/components/battletd/SynergyIcon.vue";
import { ruleIcons } from "@/components/battletd/icons";
import { dailyRules } from "@/phaser/battletd/model/DailyRules";
import { DailyChallenge, GameRules } from "@/phaser/battletd/model/GameRules";
import { themeDefinitions } from "@/phaser/battletd/model/Themes";

export default defineComponent({
  components: {GameButton, GameIcon, SynergyIcon},
  emits: ['start', 'switchMode'],
  props: {
    rules: {
      type: Object as PropType<GameRules>,
      required: true,
    },
  },
  data() {
    return {
      dailyRules,
      ruleIcons,
    }
  },
  computed: {
    daily(): DailyChallenge | undefined {
      return this.rules.daily;
    },
    themeName(): string {
      return themeDefinitions[this.daily!.theme].name;
    },
    date(): string {
      return new Date(this.daily!.day).toLocaleDateString("en-US", {
        weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
      });
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-start-screen {
  position: absolute;
  z-index: 4;
  inset: 0;
  display: flex;
  overflow-y: auto;
  background-color: rgba(27, 29, 42, 0.72);
}

.content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  box-sizing: border-box;
  width: 320px;
  max-width: calc(100% - 24px);
  margin: auto;
  padding: 20px 16px;
  border-radius: 16px;
  background-color: rgba(27, 29, 42, 0.92);
}

.date {
  color: var(--td-accent);
  font-size: 14px;
  font-weight: 600;
}

h2 {
  margin: -10px 0 0;
  font-size: 30px;
}

.rules {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: grid;
    grid-template-columns: 26px 1fr;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 12px;
    background-color: var(--td-raised);
    color: var(--td-muted);
    font-size: 13px;
  }
  strong {
    display: block;
    color: var(--td-text);
    font-size: 15px;
  }
  .battletd-game-icon {
    width: 26px;
    height: 26px;
    color: var(--td-accent);
  }
}

.synergies {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  width: 100%;

  div {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    font-size: 11px;
  }
  .battletd-synergy-icon {
    width: 34px;
    height: 34px;
    border-radius: 50%;
  }
}

.play {
  width: 100%;
  min-height: 46px;
  font-size: 18px;
}

.switch {
  padding: 6px;
  border: none;
  background: none;
  color: var(--td-muted);
  font: inherit;
  font-size: 14px;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--td-accent);
  }
}
</style>
