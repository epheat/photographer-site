<template>
  <div class="battletd-synergy-drawer" :class="{ open }">
    <button
        type="button"
        class="handle"
        :aria-expanded="open"
        :title="open ? 'Hide synergies' : 'Show synergies'"
        @click="open = !open"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5L8 12L15 19" /></svg>
      <span class="active-count" v-if="activeCount > 0">{{ activeCount }}</span>
    </button>
    <div class="content" :inert="!open">
      <h3>Synergies</h3>
      <p v-if="synergies.length == 0">Get some towers to see their synergies here.</p>
      <div v-for="synergy in synergies" :key="synergy.id" class="synergy" :class="{ active: synergy.active }">
        <SynergyIcon :synergy="synergy.id" />
        <div>
          <div class="heading">
            <strong>{{ synergy.id }}</strong>
            <span>{{ synergy.count }}<template v-if="synergy.next"> / {{ synergy.next.count }}</template></span>
          </div>
          <p v-if="synergy.active">{{ describe(synergy.id, synergy.active) }}</p>
          <p v-if="synergy.next" class="next">
            With {{ synergy.next.count }}: {{ describe(synergy.id, synergy.next) }}
          </p>
        </div>
      </div>
      <p v-if="synergies.length > 0" class="next">Counts different towers on the map.</p>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import SynergyIcon from "@/components/battletd/SynergyIcon.vue";
import { GameState } from "@/phaser/battletd/model/GameState";
import { synergyDefinitions, SynergyProgress, synergyProgress, SynergyTier } from "@/phaser/battletd/model/Synergies";
import { SynergyId, towerDefinitions } from "@/phaser/battletd/model/Towers";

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
    synergies(): (SynergyProgress & { id: SynergyId })[] {
      const { playerState, mapState } = this.gameState;
      const owned = new Set([...playerState.bench, ...Object.values(mapState.towers)]
        .flatMap(tower => towerDefinitions[tower.towerId].synergies));
      return Object.values(SynergyId)
        .filter(id => owned.has(id))
        .map(id => ({ id, ...synergyProgress(mapState, id) }))
        .sort((a, b) => b.count - a.count);
    },
    activeCount(): number {
      return this.synergies.filter(synergy => synergy.active).length;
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
$width: 212px;

.battletd-synergy-drawer {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 0;
  z-index: 3; // over the shop
  width: $width;
  transform: translateX(100%);
  transition: transform 0.25s ease-out;

  &.open {
    transform: none;

    .handle svg {
      transform: rotate(180deg);
    }
  }
}

.handle {
  position: absolute;
  bottom: 5px; // below the shop, so that it's never covered
  right: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 26px;
  height: 54px;
  padding: 0;
  border: 1px solid var(--td-border);
  border-right: none;
  border-radius: 10px 0 0 10px;
  background-color: var(--td-surface);
  color: var(--td-text);
  cursor: pointer;

  &:hover {
    background-color: var(--td-hover);
  }
  &:focus-visible {
    outline: 2px solid var(--td-accent);
  }

  svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform 0.25s;
  }
}

.active-count {
  min-width: 16px;
  border-radius: 8px;
  background-color: var(--td-accent);
  color: #1b1d2a;
  font-size: 11px;
  font-weight: 700;
  line-height: 16px;
}

.content {
  box-sizing: border-box;
  height: 100%;
  padding: 14px 12px;
  overflow-y: auto;
  border-left: 1px solid var(--td-border);
  background-color: var(--td-surface);
  font-size: 12px;

  h3 {
    margin: 0 0 8px;
    font-size: 16px;
  }
  p {
    margin: 2px 0 0;
  }
  .next {
    color: var(--td-muted);
  }
}

.synergy {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--td-border);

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
