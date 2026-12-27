<template>
  <div class="battletd-confetti" aria-hidden="true">
    <i v-for="(piece, index) in pieces" :key="index" :style="piece" />
  </div>
</template>
<script lang="ts">
import { defineComponent } from "vue";

const COLORS = ["#ffd15c", "#ff7a6b", "#6fd3ff", "#8be08b", "#c79bff", "#ffffff"];

// Pops once, from the middle of whatever it is placed in.
export default defineComponent({
  props: {
    count: {
      type: Number,
      default: 18,
    },
    /** How far the pieces fly, in pixels. */
    reach: {
      type: Number,
      default: 80,
    },
  },
  data() {
    return {
      pieces: Array.from({ length: this.count }, (_, i): Record<string, string> => {
        // upwards, fanned out to both sides
        const angle = Math.PI * (0.1 + 0.8 * Math.random());
        const distance = this.reach * (0.5 + 0.5 * Math.random());
        return {
          "--x": `${Math.cos(angle) * distance}px`,
          "--y": `${-Math.sin(angle) * distance}px`,
          "--spin": `${Math.round(Math.random() * 900 - 450)}deg`,
          backgroundColor: COLORS[i % COLORS.length],
          animationDelay: `${Math.random() * 80}ms`,
        };
      }),
    }
  },
})
</script>

<style lang="scss" scoped>
.battletd-confetti {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 5;
  pointer-events: none;

  i {
    position: absolute;
    width: 6px;
    height: 9px;
    border-radius: 1px;
    opacity: 0;
    animation: confetti 1.1s cubic-bezier(0.15, 0.7, 0.4, 1);
  }
}

@keyframes confetti {
  from {
    opacity: 1;
    transform: translate(0, 0);
  }
  55% {
    opacity: 1;
    transform: translate(var(--x), var(--y)) rotate(var(--spin));
  }
  to {
    opacity: 0;
    transform: translate(calc(var(--x) * 1.15), calc(var(--y) + 45px)) rotate(calc(var(--spin) * 1.5));
  }
}

@media (prefers-reduced-motion: reduce) {
  .battletd-confetti {
    display: none;
  }
}
</style>
