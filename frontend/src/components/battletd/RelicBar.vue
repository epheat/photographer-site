<template>
  <div class="battletd-relic-bar">
    <button
        v-for="relic in relics"
        :key="relic"
        type="button"
        :class="{ selected: relic == selected }"
        :title="relic"
        @click="$emit('select', relic)"
    >
      <RelicIcon :relic="relic" />
    </button>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import RelicIcon from "@/components/battletd/RelicIcon.vue";
import { RelicId } from "@/phaser/battletd/model/Relics";

export default defineComponent({
  components: {RelicIcon},
  emits: ['select'],
  props: {
    relics: {
      type: Array as PropType<RelicId[]>,
      required: true,
    },
    selected: String as PropType<RelicId>,
  },
})
</script>

<style lang="scss" scoped>
.battletd-relic-bar {
  display: flex;
  gap: 4px;
  height: 32px;
  padding: 0 8px;

  button {
    padding: 0;
    border: none;
    border-radius: 8px;
    background: none;
    cursor: pointer;

    &:hover, &:focus-visible {
      background-color: var(--td-raised);
      outline: none;
    }
    &.selected {
      background-color: var(--td-hover);
    }
  }
}
</style>
