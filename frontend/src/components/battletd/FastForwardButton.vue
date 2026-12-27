<template>
  <button
      type="button"
      class="battletd-fast-forward"
      :class="{ active }"
      aria-label="Hold to fast-forward"
      @pointerdown="hold"
      @pointerup="setActive(false)"
      @pointercancel="setActive(false)"
      @lostpointercapture="setActive(false)"
      @keydown.space.prevent="setActive(true)"
      @keyup.space.prevent="setActive(false)"
      @blur="setActive(false)"
      @contextmenu.prevent
  >
    <GameIcon :path="fastForwardIcon" />
  </button>
</template>
<script lang="ts">
import { defineComponent } from "vue";
import GameIcon from "@/components/battletd/GameIcon.vue";
import { fastForwardIcon } from "@/components/battletd/icons";
import { eventBus, events } from "@/phaser/battletd/events/EventBus";

export default defineComponent({
  components: {GameIcon},
  props: {
    active: {
      type: Boolean,
      required: true,
    },
  },
  data() {
    return {
      fastForwardIcon,
    }
  },
  beforeUnmount() {
    this.setActive(false);
  },
  methods: {
    hold(event: PointerEvent) {
      if (event.button == 0) {
        // a finger that slides off the button still holds it
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        this.setActive(true);
      }
    },
    setActive(active: boolean) {
      eventBus.emit(events.fastForward, active);
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-fast-forward {
  position: absolute;
  // the column of the synergies, which nothing else covers
  right: 4px;
  bottom: 6px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 12px;
  background-color: rgba(27, 29, 42, 0.85);
  color: var(--td-text);
  cursor: pointer;
  touch-action: none; // it is held, not tapped

  &.active {
    background-color: var(--td-accent);
    color: var(--td-surface);
  }
  &:focus-visible {
    outline: 3px solid var(--td-accent);
    outline-offset: 2px;
  }

  .battletd-game-icon {
    width: 24px;
    height: 24px;
    fill: currentColor;
  }
}
</style>
