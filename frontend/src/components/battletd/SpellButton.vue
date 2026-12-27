<template>
  <button
      type="button"
      class="battletd-spell-button"
      :class="{ ready: charge == 1, aiming: playerState.aimingSpell }"
      :style="{ '--charge': `${charge * 100}%` }"
      :disabled="charge < 1"
      :aria-label="`Spell, ${playerState.mana} of ${cost} charged`"
      @click="toggle"
      @pointerdown="startDrag"
  >
    <SynergyIcon :synergy="synergy" />
  </button>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import SynergyIcon from "@/components/battletd/SynergyIcon.vue";
import { dragToMap } from "@/components/battletd/dragToMap";
import { eventBus, events } from "@/phaser/battletd/events/EventBus";
import { BattleTDGameSimulator } from "@/phaser/battletd/model/GameSimulator";
import { PlayerState } from "@/phaser/battletd/model/GameState";
import { SynergyId } from "@/phaser/battletd/model/Towers";

export default defineComponent({
  components: {SynergyIcon},
  props: {
    playerState: {
      type: Object as PropType<PlayerState>,
      required: true,
    },
  },
  data() {
    return {
      synergy: SynergyId.Magic,
    }
  },
  computed: {
    cost(): number {
      return BattleTDGameSimulator.spellCost(this.playerState);
    },
    charge(): number {
      return Math.min(1, this.playerState.mana / this.cost);
    },
  },
  methods: {
    toggle() {
      eventBus.emit(events.toggleSpell);
    },
    startDrag(event: PointerEvent) {
      dragToMap(event, {
        onStart: () => {
          if (!this.playerState.aimingSpell) {
            this.toggle();
          }
          return true;
        },
      });
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-spell-button {
  position: absolute;
  bottom: 60px;
  left: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 62px;
  height: 62px;
  padding: 0;
  border: none;
  border-radius: 50%;
  // a ring that fills up
  background: conic-gradient(#d08bff var(--charge), rgba(27, 29, 42, 0.85) 0);
  cursor: pointer;
  touch-action: none; // it can be dragged

  &:disabled {
    cursor: default;
  }
  &:not(.ready) .battletd-synergy-icon {
    filter: saturate(0.4) brightness(0.7);
  }
  // only its opacity changes, because the browser would have to redraw a changing shadow on every frame
  &.ready:not(:disabled)::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 50%;
    box-shadow: 0 0 20px 6px rgba(190, 110, 255, 0.9);
    opacity: 0;
    animation: pulse 1.2s ease-in-out infinite;
  }
  &.aiming {
    outline: 3px solid white;
  }
  &:focus-visible {
    outline: 3px solid var(--td-accent);
  }

  .battletd-synergy-icon {
    width: 50px;
    height: 50px;
    border-radius: 50%;
  }
}

@keyframes pulse {
  50% {
    opacity: 1;
  }
}
</style>
