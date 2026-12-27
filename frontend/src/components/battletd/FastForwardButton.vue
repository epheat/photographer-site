<template>
  <button
      type="button"
      class="battletd-fast-forward"
      :class="{ fast: speed > 1, fastest: speed == fastest }"
      aria-label="Hold to fast-forward, and drag up to go even faster"
      @pointerdown="hold"
      @pointermove="slide"
      @pointerup="setSpeed(1)"
      @pointercancel="setSpeed(1)"
      @lostpointercapture="setSpeed(1)"
      @keydown.space.prevent="setSpeed(fast)"
      @keyup.space.prevent="setSpeed(1)"
      @blur="setSpeed(1)"
      @contextmenu.prevent
  >
    <span v-if="speed > 1" class="fastest-label">{{ fastest }}x</span>
    <GameIcon :path="fastForwardIcon" />
  </button>
</template>
<script lang="ts">
import { defineComponent } from "vue";
import GameIcon from "@/components/battletd/GameIcon.vue";
import { fastForwardIcon } from "@/components/battletd/icons";
import { eventBus, events } from "@/phaser/battletd/events/EventBus";

// how far up to drag for the highest speed, which is about where its label starts
const DRAG_DISTANCE = 28;

export default defineComponent({
  components: {GameIcon},
  props: {
    speed: {
      type: Number,
      required: true,
    },
  },
  data() {
    return {
      fast: 2.5,
      fastest: 4,
      heldAt: 0,
      fastForwardIcon,
    }
  },
  beforeUnmount() {
    this.setSpeed(1);
  },
  methods: {
    hold(event: PointerEvent) {
      if (event.button == 0) {
        // a finger that slides off the button still holds it
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        this.heldAt = event.clientY;
        this.setSpeed(this.fast);
      }
    },
    slide(event: PointerEvent) {
      if (this.speed > 1) {
        this.setSpeed(this.heldAt - event.clientY >= DRAG_DISTANCE ? this.fastest : this.fast);
      }
    },
    setSpeed(speed: number) {
      if (speed != this.speed) {
        eventBus.emit(events.setBattleSpeed, speed);
      }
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
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  width: 44px;
  padding: 0;
  border: none;
  border-radius: 12px;
  background-color: rgba(27, 29, 42, 0.85);
  color: var(--td-text);
  cursor: pointer;
  touch-action: none; // it is held, not tapped

  &.fast .battletd-game-icon, &.fastest {
    background-color: var(--td-accent);
    color: var(--td-surface);
  }
  &:focus-visible {
    outline: 3px solid var(--td-accent);
    outline-offset: 2px;
  }

  .battletd-game-icon {
    box-sizing: border-box;
    width: 44px;
    height: 44px;
    padding: 10px;
    border-radius: 12px;
    fill: currentColor;
  }
}

.fastest-label {
  font-size: 16px;
  font-weight: 700;
  line-height: 44px;
}
</style>
