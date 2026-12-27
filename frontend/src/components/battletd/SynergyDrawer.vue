<template>
  <div class="battletd-synergies" :class="{ 'let-through': placing }">
    <button
        v-for="synergy in synergies"
        :key="synergy.id"
        type="button"
        :class="{ active: synergy.active }"
        :aria-label="`${synergy.id} ${synergy.count} of ${synergy.goal}`"
        @click="open = true"
    >
      <SynergyIcon :synergy="synergy.id" />
      <span class="count">{{ synergy.count }}/{{ synergy.goal }}</span>
    </button>
  </div>
  <div class="battletd-synergy-drawer" :class="{ open }" :inert="!open">
    <div class="header">
      <h3>Synergies</h3>
      <button type="button" class="close" aria-label="Close" @click="open = false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" /></svg>
      </button>
    </div>
    <div v-for="synergy in synergies" :key="synergy.id" class="synergy" :class="{ active: synergy.active }">
      <SynergyIcon :synergy="synergy.id" />
      <div>
        <div class="heading">
          <strong>{{ synergy.id }}</strong>
          <span>{{ synergy.count }}/{{ synergy.goal }}</span>
        </div>
        <p v-if="synergy.active">{{ describe(synergy.id, synergy.active) }}</p>
        <p v-if="synergy.next" class="next">
          With {{ synergy.next.count }}: {{ describe(synergy.id, synergy.next) }}
        </p>
      </div>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import SynergyIcon from "@/components/battletd/SynergyIcon.vue";
import { towerSynergies } from "@/phaser/battletd/model/Cards";
import { GameState } from "@/phaser/battletd/model/GameState";
import { synergyDefinitions, SynergyProgress, synergyProgress, SynergyTier } from "@/phaser/battletd/model/Synergies";
import { SynergyId } from "@/phaser/battletd/model/Towers";

interface OwnedSynergy extends SynergyProgress {
  id: SynergyId,
  /** Towers needed for the next bonus, or for the last one if all are active. */
  goal: number,
}

export default defineComponent({
  components: {SynergyIcon},
  props: {
    gameState: {
      type: Object as PropType<GameState>,
      required: true,
    },
  },
  data() {
    return {
      open: false,
    }
  },
  computed: {
    // only the ones that the player has a tower for, the furthest along first
    synergies(): OwnedSynergy[] {
      const { playerState, mapState, rules } = this.gameState;
      const owned = new Set([...playerState.bench, ...Object.values(mapState.towers)]
        .flatMap(tower => towerSynergies(tower.towerId, rules)));
      return Object.values(SynergyId)
        .filter(id => owned.has(id))
        .map(id => {
          const progress = synergyProgress(this.gameState, id);
          return { id, ...progress, goal: (progress.next ?? progress.active)!.count };
        })
        .sort((a, b) => b.count - a.count);
    },
    placing(): boolean {
      return this.gameState.playerState.selectedCard != undefined;
    },
  },
  methods: {
    describe(id: SynergyId, tier: SynergyTier): string {
      return synergyDefinitions[id].describe(Math.round(tier.bonus * 100));
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-synergies {
  position: absolute;
  top: 12px;
  right: 6px;
  display: flex;
  flex-direction: column;
  gap: 8px;

  // towers can be built underneath
  &.let-through {
    pointer-events: none;
  }

  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0;
    border: none;
    background: none;
    color: white;
    font: inherit;
    opacity: 0.7;
    cursor: pointer;
    transition: opacity 0.15s;

    &.active {
      opacity: 0.9;

      .battletd-synergy-icon {
        box-shadow: 0 0 0 2px var(--td-accent);
      }
      .count {
        color: var(--td-accent);
      }
    }
    &:hover, &:focus-visible {
      opacity: 1;
    }
    &:focus-visible {
      outline: 2px solid var(--td-accent);
      outline-offset: 2px;
    }
  }

  .battletd-synergy-icon {
    width: 38px;
    height: 38px;
    border-radius: 50%;
  }
}

.count {
  margin-top: 3px;
  padding: 0 6px;
  border-radius: 8px;
  background-color: var(--td-surface);
  font-size: 12px;
  font-weight: 700;
  line-height: 16px;
}

.battletd-synergy-drawer {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 0;
  z-index: 3; // over the shop
  box-sizing: border-box;
  width: 212px;
  padding: 12px;
  overflow-y: auto;
  border-left: 1px solid var(--td-border);
  background-color: var(--td-surface);
  font-size: 12px;
  transform: translateX(100%);
  transition: transform 0.25s ease-out;

  &.open {
    transform: none;
  }

  p {
    margin: 2px 0 0;
  }
  .next {
    color: var(--td-muted);
  }
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  h3 {
    margin: 0;
    font-size: 16px;
  }
}

.close {
  display: flex;
  padding: 6px;
  border: none;
  border-radius: 8px;
  background: none;
  color: var(--td-text);
  cursor: pointer;

  &:hover {
    background-color: var(--td-hover);
  }
  &:focus-visible {
    outline: 2px solid var(--td-accent);
  }

  svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
    stroke-linecap: round;
  }
}

.synergy {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 8px;
  padding: 8px 0;

  & + & {
    border-top: 1px solid var(--td-border);
  }

  &:not(.active) .battletd-synergy-icon {
    opacity: 0.5;
  }
  &.active p:not(.next) {
    color: var(--td-accent);
    font-weight: 600;
  }
}

.heading {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
}
</style>
