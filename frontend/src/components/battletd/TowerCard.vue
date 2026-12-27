<template>
  <button
      type="button"
      class="battletd-tower-card"
      :class="[`rarity-${card.rarity}`, { selected, compact }]"
      :disabled="disabled"
      :title="`${card.towerId}: ${tower.description}`"
      @click="$emit('clickTowerCard', card.towerId)"
  >
    <div class="tower-image">
      <TowerSprite :towerId="card.towerId" :scale="compact ? 3 : 4" />
    </div>
    <template v-if="!compact">
      <div class="name">{{ card.towerId }}</div>
      <div class="description">{{ tower.description }}</div>
      <dl class="stats">
        <div><dt>Damage</dt><dd>{{ tower.projectile.impactDamage }}</dd></div>
        <div><dt>Shots/s</dt><dd>{{ shotsPerSecond }}</dd></div>
        <div><dt>Range</dt><dd>{{ tower.range }}</dd></div>
      </dl>
      <div class="cost">
        <div class="coin" />
        {{ card.cost }}
      </div>
    </template>
  </button>
</template>
<script lang="ts">
import { TowerCard } from "@/phaser/battletd/model/Cards";
import { TowerDefinition, towerDefinitions } from "@/phaser/battletd/model/Towers";
import TowerSprite from "@/components/battletd/TowerSprite.vue";
import { defineComponent, PropType } from "vue";

export default defineComponent({
  components: {TowerSprite},
  emits: ['clickTowerCard'],
  props: {
    card: {
      type: Object as PropType<TowerCard>,
      required: true,
    },
    selected: Boolean,
    disabled: Boolean,
    compact: Boolean, // image only, for the bench
  },
  computed: {
    tower(): TowerDefinition {
      return towerDefinitions[this.card.towerId];
    },
    shotsPerSecond(): string {
      return (1000 / this.tower.reloadTime).toFixed(1);
    }
  }
})
</script>

<style lang="scss" scoped>
.battletd-tower-card {
  --card-color: #cae5ff;
  --image-color: #96deff;

  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 140px;
  padding: 4px;
  border: none;
  border-radius: 6px;
  border-top-right-radius: 18px;
  background-color: var(--card-color);
  color: #2c3e50;
  font: inherit;
  text-align: center;
  cursor: pointer;
  outline: 0 solid #83ff76;
  transition: transform 0.2s, box-shadow 0.2s;

  &:hover:not(:disabled), &:focus-visible {
    transform: translateY(-3px);
    box-shadow: 0 3px 4px 1px rgba(60, 60, 60, 0.6);
  }

  &:disabled {
    cursor: not-allowed;
    filter: grayscale(0.7);
    opacity: 0.65;
  }

  &.compact {
    width: 64px;
  }

  &.rarity-uncommon {
    --card-color: #caffe1;
    --image-color: #96ffc7;
  }

  &.rarity-rare {
    --card-color: #ffcaca;
    --image-color: #ff9696;
  }

  &.rarity-epic {
    --card-color: #eacaff;
    --image-color: #c096ff;
  }

  &.rarity-legendary {
    --card-color: #ffddca;
    --image-color: #ffc296;
  }

  &.selected {
    outline: 4px solid #83ff76;
    animation: selected 1s linear infinite alternate;
  }
}

.tower-image {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 8px 0;
  border-radius: 4px;
  border-top-right-radius: 14px;
  background-color: var(--image-color);
  box-shadow: inset 0 0 2px rgba(40, 40, 40, 0.8);

  .compact & {
    padding: 4px 0;
  }
}

.name {
  margin-top: 6px;
  font-weight: bold;
}

.description {
  min-height: 30px;
  font-size: 12px;
}

.stats {
  margin: 4px 4px;
  font-size: 12px;

  div {
    display: flex;
    justify-content: space-between;
  }
  dd {
    margin: 0;
    font-weight: bold;
  }
}

.cost {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin-top: auto;
  padding: 3px;
  border-radius: 4px;
  background-color: rgba(255, 255, 255, 0.6);
  font-weight: bold;
}

@keyframes selected {
  from {
    outline-color: #83ff76;
  }
  to {
    outline-color: #e3ff50;
  }
}
</style>
