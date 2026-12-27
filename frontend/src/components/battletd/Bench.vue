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
    <p class="hint" v-if="towers.length == 0">Towers you buy wait here until you place them.</p>
    <p class="hint" v-else-if="selectedCard != undefined && towers.length < 5">
      Build anywhere on land. Golden plots add {{ plotBonusPercent }}% range and damage.
    </p>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { getTowerCard } from "@/phaser/battletd/model/Cards";
import { TowerInstance } from "@/phaser/battletd/model/GameState";
import { PLOT_BONUS } from "@/phaser/battletd/model/Towers";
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
      plotBonusPercent: Math.round((PLOT_BONUS - 1) * 100),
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
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 64px;
  padding: 8px;
  background-color: #abacbf;
  border-radius: 0 0 6px 6px;
}

.hint {
  max-width: 260px;
  margin: 0;
  font-size: 14px;

  &:only-child {
    max-width: none;
  }
}
</style>
