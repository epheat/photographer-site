<template>
  <div class="battletd-synergies">
    <div class="limit" :class="{ full: towerCount >= towerLimit }">
      Towers <strong>{{ towerCount }} / {{ towerLimit }}</strong>
    </div>
    <div v-for="synergy in synergies" :key="synergy.id" class="synergy" :class="{ active: synergy.active }">
      <div class="heading">
        <SynergyTag :synergy="synergy.id" />
        <span>{{ synergy.count }}<template v-if="synergy.next"> / {{ synergy.next.count }}</template></span>
      </div>
      <p v-if="synergy.active">{{ describe(synergy.id, synergy.active) }}</p>
      <p v-if="synergy.next" class="next">{{ synergy.next.count }}: {{ describe(synergy.id, synergy.next) }}</p>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import SynergyTag from "@/components/battletd/SynergyTag.vue";
import { GameState } from "@/phaser/battletd/model/GameState";
import { playerProgress } from "@/phaser/battletd/model/PlayerLevel";
import { synergyDefinitions, SynergyProgress, synergyProgress, SynergyTier } from "@/phaser/battletd/model/Synergies";
import { SynergyId } from "@/phaser/battletd/model/Towers";

export default defineComponent({
  components: {SynergyTag},
  props: {
    gameState: {
      type: Object as PropType<GameState>,
      required: true,
    },
  },
  computed: {
    towerCount(): number {
      return Object.keys(this.gameState.mapState.towers).length;
    },
    towerLimit(): number {
      return playerProgress(this.gameState.playerState.xp).towerLimit;
    },
    synergies(): (SynergyProgress & { id: SynergyId })[] {
      return Object.values(SynergyId).map(id => ({ id, ...synergyProgress(this.gameState.mapState, id) }));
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
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-sizing: border-box;
  padding: 6px;
  background-color: #bcc7d5;
  font-size: 12px;
}

.limit {
  padding: 4px 2px;
  font-size: 14px;

  &.full strong {
    color: #9f1515;
  }
}

.synergy {
  padding: 5px;
  border-radius: 5px;
  background-color: rgba(255, 255, 255, 0.25);

  &.active {
    background-color: rgba(255, 255, 255, 0.8);
  }

  .heading {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-weight: bold;
  }

  p {
    margin: 4px 0 0;
    font-weight: bold;
  }

  .next {
    font-weight: normal;
    opacity: 0.75;
  }
}
</style>
