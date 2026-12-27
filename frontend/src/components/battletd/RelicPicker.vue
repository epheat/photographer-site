<template>
  <div class="battletd-relic-picker">
    <h2>Pick a relic</h2>
    <div class="choices">
      <button v-for="relic in relics" :key="relic" type="button" @click="pick(relic)">
        <span class="icon"><GameIcon :path="relicIcons[relic]" /></span>
        <strong>{{ relic }}</strong>
        <span>{{ relicDescriptions[relic] }}</span>
      </button>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import GameIcon from "@/components/battletd/GameIcon.vue";
import { relicIcons } from "@/components/battletd/icons";
import { eventBus, events } from "@/phaser/battletd/events/EventBus";
import { relicDescriptions, RelicId } from "@/phaser/battletd/model/Relics";

export default defineComponent({
  components: {GameIcon},
  props: {
    relics: {
      type: Array as PropType<RelicId[]>,
      required: true,
    },
  },
  data() {
    return {
      relicDescriptions,
      relicIcons,
    }
  },
  methods: {
    pick(relic: RelicId) {
      eventBus.emit(events.pickRelic, relic);
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-relic-picker {
  position: absolute;
  z-index: 4;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
  background-color: rgba(27, 29, 42, 0.8);

  h2 {
    margin: 0;
    font-size: 26px;
  }
}

.choices {
  display: flex;
  gap: 14px;

  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    width: 180px;
    min-height: 196px;
    padding: 18px 12px;
    border: 1px solid var(--td-border);
    border-radius: 14px;
    background-color: var(--td-raised);
    color: var(--td-muted);
    font: inherit;
    font-size: 14px;
    cursor: pointer;
    transition: transform 0.15s, border-color 0.15s;

    &:hover, &:focus-visible {
      border-color: var(--td-accent);
      outline: none;
      transform: translateY(-4px);
    }
  }
  strong {
    color: var(--td-text);
    font-size: 16px;
  }
}

.icon {
  display: flex;
  padding: 12px;
  border-radius: 50%;
  background-color: rgba(255, 209, 92, 0.15);
  color: var(--td-accent);

  .battletd-game-icon {
    width: 32px;
    height: 32px;
  }
}
</style>
