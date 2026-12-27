<template>
  <div class="battletd-tower-sprite" :style="spriteStyle" />
</template>
<script lang="ts">
import { defineComponent, PropType, StyleValue } from "vue";
import { TowerId, towerSpriteInfos } from "@/phaser/battletd/model/Towers";
import nature from "@/phaser/battletd/assets/tiles/miniworld/nature.png";
import things from "@/phaser/battletd/assets/tiles/miniworld/things.png";
import buildings from "@/phaser/battletd/assets/tiles/miniworld/buildings.png";

const TILE_SIZE = 16;

// keyed by the texture names that GameScene loads them under
const sheets: { [texture: string]: { image: string, width: number } } = {
  buildings_sprites: { image: buildings, width: 1024 },
  nature_sprites: { image: nature, width: 512 },
  things_sprites: { image: things, width: 512 },
};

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
      const { texture, frame = 0 } = towerSpriteInfos[this.towerId];
      const { image, width } = sheets[texture];
      const columns = width / TILE_SIZE;
      const size = TILE_SIZE * this.scale;
      return {
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: `url(${image})`,
        backgroundSize: `${width * this.scale}px auto`,
        backgroundPosition: `${-(frame % columns) * size}px ${-Math.floor(frame / columns) * size}px`,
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
