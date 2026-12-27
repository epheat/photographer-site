<template>
  <div class="battletd-relic-bar">
    <span v-for="relic in relics" :key="relic" :title="`${relic}: ${relicDescriptions[relic]}`">
      <RelicIcon :relic="relic" />
    </span>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import RelicIcon from "@/components/battletd/RelicIcon.vue";
import { relicDescriptions, RelicId } from "@/phaser/battletd/model/Relics";

export default defineComponent({
  components: {RelicIcon},
  props: {
    relics: {
      type: Array as PropType<RelicId[]>,
      required: true,
    },
  },
  data() {
    return {
      relicDescriptions,
    }
  },
})
</script>

<style lang="scss" scoped>
.battletd-relic-bar {
  display: flex;
  gap: 4px;
  height: 32px;
  padding: 0 8px;

  span {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
  }
}
</style>
