<template>
  <div class="battletd-bench">
    <TowerCard
        v-for="(tower, index) in towers"
        :key="tower.id"
        :card="getTowerCard(tower.towerId)!"
        :tower="tower"
        :rules="rules"
        :selected="selectedCard == index"
        compact
        @pointerdown="$emit('pressed', index, $event)"
        @clickTowerCard="$emit('toggleSelected', index)"
    />
    <div v-for="slot in benchSize - towers.length" :key="`empty-${slot}`" class="empty-slot" />
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { getTowerCard } from "@/phaser/battletd/model/Cards";
import { GameRules } from "@/phaser/battletd/model/GameRules";
import { TowerInstance } from "@/phaser/battletd/model/GameState";
import { BattleTDGameSimulator } from "@/phaser/battletd/model/GameSimulator";
import TowerCard from "@/components/battletd/TowerCard.vue";

export default defineComponent({
  components: {TowerCard},
  emits: ['toggleSelected', 'pressed'],
  props: {
    towers: {
      type: Array as PropType<Array<TowerInstance>>,
      required: true,
    },
    rules: {
      type: Object as PropType<GameRules>,
      required: true,
    },
    selectedCard: Number,
  },
  data() {
    return {
      benchSize: BattleTDGameSimulator.BENCH_SIZE,
    }
  },
  methods: {
    getTowerCard,
  },
})
</script>

<style lang="scss" scoped>
.battletd-bench {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 56px));
  justify-content: center;
  align-items: center;
  gap: 6px;
  height: 78px; // fits a full card, so that nothing moves when it arrives
  padding: 0 8px;

  .battletd-tower-card {
    touch-action: none; // it can be dragged
  }

  @container battletd (max-width: 560px) {
    gap: 4px;
    height: 62px;
    padding: 0 6px;
  }
}

.empty-slot {
  box-sizing: border-box;
  aspect-ratio: 56 / 60;
  border: 1px dashed var(--td-border);
  border-radius: 10px;
}
</style>
