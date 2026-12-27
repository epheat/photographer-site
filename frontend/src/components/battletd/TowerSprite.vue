<template>
  <div class="battletd-tower-sprite" :style="spriteStyle" />
</template>
<script lang="ts">
import { defineComponent, PropType, StyleValue } from "vue";
import { TowerId, towerSpriteInfos } from "@/phaser/battletd/model/Towers";
import buildings from "@/phaser/battletd/assets/tiles/miniworld/buildings.png";

const SHEET_WIDTH = 1024;
const TILE_SIZE = 16;
const COLUMNS = SHEET_WIDTH / TILE_SIZE;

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
      const frame = towerSpriteInfos[this.towerId].frame ?? 0;
      const size = TILE_SIZE * this.scale;
      return {
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: `url(${buildings})`,
        backgroundSize: `${SHEET_WIDTH * this.scale}px auto`,
        backgroundPosition: `${-(frame % COLUMNS) * size}px ${-Math.floor(frame / COLUMNS) * size}px`,
      }
    }
  }
})
</script>

<style lang="scss" scoped>
.battletd-tower-sprite {
  image-rendering: pixelated;
}
</style>
