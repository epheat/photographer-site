<template>
  <span class="battletd-synergy-icon" :class="synergy.toLowerCase()" :title="synergy" role="img" :aria-label="synergy">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="path" /></svg>
  </span>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { SynergyId } from "@/phaser/battletd/model/Towers";

const paths: { [key in SynergyId]: string } = {
  // bow and arrow
  [SynergyId.Archery]: "M6 3C16 3 21 8 21 18M6 3L21 18M4 20L15 9M15 9H10.5M15 9V13.5M4 20V16.5M4 20H7.5",
  // cannonball with a lit fuse
  [SynergyId.Artillery]: "M10 21a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM14.5 8.5L17 6C18 5 19 5 20 6M21 3v1M17.5 2.5l.6.8M22 8l-1-.4",
  // flame
  [SynergyId.Fire]: "M12 2.5C13 7 18.500 9 18.500 15A6.500 6.500 0 0 1 5.500 15C5.500 12 7 10.500 8 9C8.500 11 9.500 11.500 10.500 11.500C10 8 10.500 5 12 2.500ZM12 21C9.500 19 10 16.500 12 14.500C14 16.500 14.500 19 12 21Z",
  // four-pointed sparkles
  [SynergyId.Magic]: "M10 4C10.800 9.500 12.500 11.200 18 12C12.500 12.800 10.800 14.500 10 20C9.200 14.500 7.500 12.800 2 12C7.500 11.200 9.200 9.500 10 4ZM19 2.500V7.500M16.500 5H21.500M19.500 17V21M17.500 19H21.500",
  // leaf
  [SynergyId.Nature]: "M20 4C9 4 4 9 4 15C4 18 6 20 9 20C15 20 20 15 20 4ZM3.500 21C6 16 10 12 14.500 9.500",
  // drop
  [SynergyId.Water]: "M12 3C15 8 18.500 11 18.500 15A6.500 6.500 0 0 1 5.500 15C5.500 11 9 8 12 3ZM9 15.500A3 3 0 0 0 11.500 18",
};

export default defineComponent({
  props: {
    synergy: {
      type: String as PropType<SynergyId>,
      required: true,
    },
  },
  computed: {
    path(): string {
      return paths[this.synergy];
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-synergy-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  color: white;

  svg {
    width: 17px;
    height: 17px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  &.archery {
    background-color: #a3691f;
  }
  &.artillery {
    background-color: #5d6379;
  }
  &.fire {
    background-color: #cf4a22;
  }
  &.magic {
    background-color: #8d45d6;
  }
  &.nature {
    background-color: #36893d;
  }
  &.water {
    background-color: #2a6fc0;
  }
}
</style>
