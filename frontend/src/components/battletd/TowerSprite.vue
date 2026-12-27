<template>
  <div class="battletd-tower-sprite" :style="spriteStyle" />
</template>
<script lang="ts">
import { defineComponent, PropType, StyleValue } from "vue";
import { TowerId, towerSpriteInfo } from "@/phaser/battletd/model/Towers";
import towers from "@/phaser/battletd/assets/tiles/miniworld/towers.png";

const TILE_SIZE = 16;
const COLUMNS = Object.keys(TowerId).length;

// Shows the same spritesheet frame that the tower uses on the map.
export default defineComponent({
  props: {
    towerId: {
      type: String as PropType<TowerId>,
      required: true,
    },
    scale: {
      type: Number,
      default: 4,
    },
  },
  computed: {
    spriteStyle(): StyleValue {
      const { frame = 0 } = towerSpriteInfo(this.towerId);
      const size = TILE_SIZE * this.scale;
      return {
        width: `${size}px`,
        backgroundImage: `url(${towers})`,
        backgroundSize: `${COLUMNS * 100}% 100%`,
        backgroundPosition: `${(frame / (COLUMNS - 1)) * 100}% 0`,
      }
    }
  }
})
</script>

<style lang="scss" scoped>
.battletd-tower-sprite {
  max-width: 100%; // shrinks on narrow cards instead of being cut off
  aspect-ratio: 1;
  image-rendering: pixelated;
}
</style>
