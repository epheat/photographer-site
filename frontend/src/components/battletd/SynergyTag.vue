<template>
  <span class="battletd-synergy-tag" :class="synergy.toLowerCase()">{{ synergy }}</span>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { SynergyId } from "@/phaser/battletd/model/Towers";

export default defineComponent({
  props: {
    synergy: {
      type: String as PropType<SynergyId>,
      required: true,
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-synergy-tag {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 8px;
  color: white;
  font-size: 11px;
  font-weight: bold;

  &.archery {
    background-color: #8a5a1c;
  }
  &.artillery {
    background-color: #4a4a58;
  }
  &.elemental {
    background-color: #b5401f;
  }
  &.nature {
    background-color: #2f7a35;
  }
  &.water {
    background-color: #2564ad;
  }
}
</style>
