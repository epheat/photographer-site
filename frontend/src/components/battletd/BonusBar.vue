<template>
  <div class="battletd-bonus-bar">
    <button
        v-for="rule in rules"
        :key="rule"
        type="button"
        class="rule"
        :class="{ selected: rule == selected }"
        :aria-label="rule"
        @click="$emit('select', rule)"
    >
      <GameIcon :path="ruleIcons[rule]" />
    </button>
    <button
        v-for="relic in relics"
        :key="relic"
        type="button"
        :class="{ selected: relic == selected }"
        :aria-label="relic"
        @click="$emit('select', relic)"
    >
      <RelicIcon :relic="relic" />
    </button>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import GameIcon from "@/components/battletd/GameIcon.vue";
import RelicIcon from "@/components/battletd/RelicIcon.vue";
import { ruleIcons } from "@/components/battletd/icons";
import { DailyRuleId } from "@/phaser/battletd/model/DailyRules";
import { RelicId } from "@/phaser/battletd/model/Relics";

// The rules of the day, and then the relics that the player has picked.
export default defineComponent({
  components: {GameIcon, RelicIcon},
  emits: ['select'],
  props: {
    rules: {
      type: Array as PropType<DailyRuleId[]>,
      required: true,
    },
    relics: {
      type: Array as PropType<RelicId[]>,
      required: true,
    },
    selected: String as PropType<DailyRuleId | RelicId>,
  },
  data() {
    return {
      ruleIcons,
    }
  },
})
</script>

<style lang="scss" scoped>
.battletd-bonus-bar {
  position: absolute;
  top: 42px;
  bottom: 130px; // clear of the spell
  left: 8px;
  display: flex;
  flex-flow: column wrap;
  align-content: flex-start;
  gap: 4px;
  pointer-events: none;

  button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    padding: 0;
    border: none;
    border-radius: 9px;
    background-color: rgba(27, 29, 42, 0.6);
    color: var(--td-accent);
    cursor: pointer;
    pointer-events: auto;

    &:focus-visible {
      outline: 2px solid var(--td-accent);
    }
    &.selected {
      background-color: var(--td-hover);
      box-shadow: 0 0 0 2px var(--td-accent);
    }
  }
  .battletd-game-icon {
    width: 20px;
    height: 20px;
  }

  // towers can be built underneath
  &.let-through button {
    pointer-events: none;
  }
}
</style>
