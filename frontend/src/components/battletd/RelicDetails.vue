<template>
  <div class="battletd-relic-details">
    <strong>{{ relic }}</strong>
    <span>{{ relicDescriptions[relic] }}</span>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { relicDescriptions, RelicId } from "@/phaser/battletd/model/Relics";

export default defineComponent({
  props: {
    relic: {
      type: String as PropType<RelicId>,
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
.battletd-relic-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 10px;
  color: var(--td-muted);
  font-size: 13px;

  strong {
    color: var(--td-text);
    font-size: 14px;
  }
}
</style>
