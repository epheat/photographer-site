<template>
  <div class="battletd-bench">
    <TowerCard
        v-for="(card, index) in cards"
        :key="index"
        :card="card"
        :selected="selectedCard == index"
        compact
        @clickTowerCard="$emit('toggleSelected', index)"
    />
    <p class="hint" v-if="cards.length == 0">Towers you buy wait here until you place them.</p>
    <p class="hint" v-else-if="selectedCard != undefined && cards.length < 5">
      Build anywhere on land. Golden plots add {{ plotBonusPercent }}% range and damage.
    </p>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { TowerCard as TowerCardDef } from "@/phaser/battletd/model/Cards";
import { PLOT_BONUS } from "@/phaser/battletd/model/Towers";
import TowerCard from "@/components/battletd/TowerCard.vue";

export default defineComponent({
  components: {TowerCard},
  emits: ['toggleSelected'],
  props: {
    cards: {
      type: Array as PropType<Array<TowerCardDef>>,
      required: true,
    },
    selectedCard: Number,
  },
  data() {
    return {
      plotBonusPercent: Math.round((PLOT_BONUS - 1) * 100),
    }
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
