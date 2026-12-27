<template>
  <button
      type="button"
      class="battletd-tower-card"
      :class="[`rarity-${card.rarity}`, { selected, compact, combined: stars > 1, completes: completesSet }]"
      :disabled="disabled"
      :title="title"
      @click="$emit('clickTowerCard', card.towerId)"
  >
    <div class="tower-image">
      <TowerSprite :towerId="card.towerId" :scale="compact ? 3 : 4" />
      <div class="stars" v-if="stars > 1">{{ "★".repeat(stars) }}</div>
      <div class="level" v-if="level > 1">{{ level }}</div>
    </div>
    <template v-if="!compact">
      <div class="name">{{ card.towerId }}</div>
      <div class="synergies">
        <SynergyTag v-for="synergy in definition.synergies" :key="synergy" :synergy="synergy" />
      </div>
      <div class="description">{{ definition.description }}</div>
      <div class="owned">{{ completesSet ? "Makes a ★★!" : owned > 0 ? `${owned} of 3 owned` : "" }}</div>
      <dl class="stats">
        <div><dt>Damage</dt><dd>{{ damage }}</dd></div>
        <div><dt>Shots/s</dt><dd>{{ shotsPerSecond }}</dd></div>
        <div><dt>Range</dt><dd>{{ definition.range }}</dd></div>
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
import { TowerInstance } from "@/phaser/battletd/model/GameState";
import { COPIES_TO_COMBINE, levelForXp, towerStats } from "@/phaser/battletd/model/Upgrades";
import SynergyTag from "@/components/battletd/SynergyTag.vue";
import TowerSprite from "@/components/battletd/TowerSprite.vue";
import { defineComponent, PropType } from "vue";

export default defineComponent({
  components: {SynergyTag, TowerSprite},
  emits: ['clickTowerCard'],
  props: {
    card: {
      type: Object as PropType<TowerCard>,
      required: true,
    },
    selected: Boolean,
    disabled: Boolean,
    compact: Boolean, // image only, for the bench
    tower: Object as PropType<TowerInstance>, // the owned tower, if this isn't an offer in the shop
    owned: { // copies the player already has
      type: Number,
      default: 0,
    },
  },
  computed: {
    definition(): TowerDefinition {
      return towerDefinitions[this.card.towerId];
    },
    stars(): number {
      return this.tower?.stars ?? 1;
    },
    level(): number {
      return levelForXp(this.tower?.xp ?? 0);
    },
    completesSet(): boolean {
      return this.owned == COPIES_TO_COMBINE - 1;
    },
    title(): string {
      if (!this.tower) {
        return `${this.card.towerId}: ${this.definition.description}`;
      }
      const { damage, reloadTime, range } = towerStats(this.tower);
      return `${this.card.towerId} ${"★".repeat(this.stars)}, level ${this.level}\n`
        + `${Math.round(damage)} damage, ${(1000 / reloadTime).toFixed(1)} shots/s, ${Math.round(range)} range`;
    },
    damage(): string {
      const { impactDamage, volley } = this.definition.projectile;
      return volley ? `${volley.count} x ${impactDamage}` : `${impactDamage}`;
    },
    shotsPerSecond(): string {
      return (1000 / this.definition.reloadTime).toFixed(1);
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

  &.completes:not(:disabled) {
    box-shadow: 0 0 0 3px #ffd84a, 0 0 12px 3px #ffd84a;
  }

  &.combined {
    animation: combined 0.5s ease-out;
  }

  &.selected {
    outline: 4px solid #83ff76;
    animation: selected 1s linear infinite alternate;
  }
}

.stars {
  position: absolute;
  bottom: 0;
  width: 100%;
  color: #ffe14a;
  font-size: 15px;
  line-height: 1;
  -webkit-text-stroke: 3px #5a3a00;
  paint-order: stroke fill;
}

.level {
  position: absolute;
  top: 0;
  left: 0;
  min-width: 16px;
  padding: 1px 2px;
  border-radius: 4px;
  background-color: rgba(30, 28, 40, 0.8);
  color: white;
  font-size: 11px;
}

.owned {
  height: 16px;
  font-size: 12px;
  font-weight: bold;
  color: #8a5a00;
}

.tower-image {
  position: relative;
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
  min-height: 28px;
  font-size: 12px;
}

.synergies {
  display: flex;
  justify-content: center;
  gap: 3px;
  margin: 4px 0;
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

@keyframes combined {
  from {
    transform: scale(0.2) rotate(-20deg);
  }
  60% {
    transform: scale(1.3) rotate(5deg);
  }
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
