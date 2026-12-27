<template>
  <div class="battletd-bonus-details">
    <strong>{{ bonus }}</strong>
    <span>{{ description }}</span>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { DailyRuleId, dailyRules } from "@/phaser/battletd/model/DailyRules";
import { relicDescriptions, RelicId } from "@/phaser/battletd/model/Relics";

export default defineComponent({
  props: {
    bonus: {
      type: String as PropType<DailyRuleId | RelicId>,
      required: true,
    },
  },
  computed: {
    description(): string {
      return dailyRules[this.bonus as DailyRuleId]?.description ?? relicDescriptions[this.bonus as RelicId];
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-bonus-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--td-muted);
  font-size: 13px;

  strong {
    color: var(--td-text);
    font-size: 14px;
  }
}
</style>
