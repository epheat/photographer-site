<template>
  <div class="battletd-relic-icon" :style="spriteStyle" />
</template>
<script lang="ts">
import { defineComponent, PropType, StyleValue } from "vue";
import { RelicId } from "@/phaser/battletd/model/Relics";
import relics from "@/phaser/battletd/assets/tiles/miniworld/relics.png";

const TILE_SIZE = 16;
const order = Object.values(RelicId);

export default defineComponent({
  props: {
    relic: {
      type: String as PropType<RelicId>,
      required: true,
    },
    scale: {
      type: Number,
      default: 2,
    },
  },
  computed: {
    spriteStyle(): StyleValue {
      const size = TILE_SIZE * this.scale;
      return {
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: `url(${relics})`,
        backgroundSize: `${size * order.length}px ${size}px`,
        backgroundPosition: `${-order.indexOf(this.relic) * size}px 0`,
      }
    }
  }
})
</script>

<style lang="scss" scoped>
.battletd-relic-icon {
  flex: none;
  image-rendering: pixelated;
}
</style>
