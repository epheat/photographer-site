<template>
  <div class="battletd-relic-bar">
    <span v-for="relic in relics" :key="relic" :title="`${relic}: ${relicDescriptions[relic]}`">
      <GameIcon :path="relicIcons[relic]" />
    </span>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import GameIcon from "@/components/battletd/GameIcon.vue";
import { relicIcons } from "@/components/battletd/icons";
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
})
</script>

<style lang="scss" scoped>
.battletd-relic-bar {
  display: flex;
  gap: 4px;
  height: 26px;
  margin-bottom: 6px;
  padding: 0 8px;

  span {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    border-radius: 8px;
    background-color: rgba(255, 209, 92, 0.15);
    color: var(--td-accent);
  }
}
</style>
