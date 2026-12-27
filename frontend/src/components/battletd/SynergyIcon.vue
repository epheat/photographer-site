<template>
  <span class="battletd-synergy-icon" :class="synergy.toLowerCase()" :title="synergy" role="img" :aria-label="synergy">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path class="solid" :d="icon.solid" /><path :d="icon.lines" /><path class="detail" :d="icon.detail" /></svg>
  </span>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { SynergyId } from "@/phaser/battletd/model/Towers";

// All but the bow and the bomb are from Lucide (https://lucide.dev), ISC License, Copyright (c) 2026 Lucide Icons and Contributors
interface IconPaths {
  solid?: string,
  lines?: string,
  /** Drawn in a darker color on top of the solid part. */
  detail?: string,
}

const icons: { [key in SynergyId]: IconPaths } = {
  // a drawn bow with an arrow on the string
  [SynergyId.Archery]: {
    lines: "M9 2.5C18 6 18 18 9 21.5M9 2.5L5 12L9 21.5M5 12H22M18.5 8.5L22 12L18.5 15.5",
  },
  // bomb with a burning fuse
  [SynergyId.Artillery]: {
    solid: "M3 14.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0",
    lines: "M14.5 9.5C15.5 7 17 6.5 18.5 7M20.5 2v1.5M23 6.5h-.5M22.8 3.2l-.6.6",
    detail: "M6 13.5a4 4 0 0 1 3-3",
  },
  // flame
  [SynergyId.Fire]: {
    solid: "M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4",
  },
  // sun
  [SynergyId.Light]: {
    solid: "M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
    lines: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41",
  },
  // magic wand
  [SynergyId.Magic]: {
    lines: "m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72M14 7l3 3M5 6v4M19 14v4M10 2v2M7 8H3M21 16h-4M11 3H9",
  },
  // leaf
  [SynergyId.Nature]: {
    solid: "M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20",
    lines: "M2 21a5 5 0 0 1 2.911-4.544",
    detail: "M7.5 16C10 13.5 13 11.5 16.5 9.5",
  },
  // two coins
  [SynergyId.Trade]: {
    solid: "M10 8a6 6 0 1 0 12 0a6 6 0 1 0-12 0",
    lines: "M13.744 17.736a6 6 0 1 1-7.48-7.48",
    detail: "M15 6h1v4",
  },
  // drop
  [SynergyId.Water]: {
    solid: "M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7",
  },
};

export default defineComponent({
  props: {
    synergy: {
      type: String as PropType<SynergyId>,
      required: true,
    },
  },
  computed: {
    icon(): IconPaths {
      return icons[this.synergy];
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
    width: 70%;
    height: 70%;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .solid {
    fill: currentColor;
  }
  .detail {
    stroke: rgba(0, 0, 0, 0.45);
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
  &.light {
    background-color: #d4a017;
  }
  &.magic {
    background-color: #8d45d6;
  }
  &.nature {
    background-color: #36893d;
  }
  &.trade {
    background-color: #1b8a80;
  }
  &.water {
    background-color: #2a6fc0;
  }
}
</style>
