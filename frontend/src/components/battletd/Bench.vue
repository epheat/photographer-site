<template>
  <div class="battletd-bench">
    <TowerCard
        v-for="(tower, index) in towers"
        :key="tower.id"
        :card="getTowerCard(tower.towerId)!"
        :tower="tower"
        :selected="selectedCard == index"
        compact
        @clickTowerCard="$emit('toggleSelected', index)"
    />
    <div v-for="slot in benchSize - towers.length" :key="`empty-${slot}`" class="empty-slot" />
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { getTowerCard } from "@/phaser/battletd/model/Cards";
import { TowerInstance } from "@/phaser/battletd/model/GameState";
import { BattleTDGameSimulator } from "@/phaser/battletd/model/GameSimulator";
import TowerCard from "@/components/battletd/TowerCard.vue";

export default defineComponent({
  components: {TowerCard},
  emits: ['toggleSelected'],
  props: {
    towers: {
      type: Array as PropType<Array<TowerInstance>>,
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
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
}

.empty-slot {
  box-sizing: border-box;
  width: 56px;
  height: 60px;
  border: 1px dashed var(--td-border);
  border-radius: 10px;
}
</style>
