<template>
  <svg class="battletd-game-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="path" /></svg>
</template>
<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  props: {
    /** See icons.ts. */
    path: {
      type: String,
      required: true,
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-game-icon {
  flex: none;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
