<template>
  <button
      type="button"
      class="battletd-tower-card"
      :class="[`rarity-${card.rarity}`, { selected, compact, combined: stars > 1, 'max-stars': stars == 3, frozen, 'has-copies': owned > 0 && !purchaseResult }]"
      :disabled="disabled"
      :title="title"
      @click="$emit('clickTowerCard', card.towerId)"
  >
    <div v-if="purchaseResult" class="trail" :class="purchaseResult" />
    <div class="tower-image">
      <TowerSprite :towerId="card.towerId" :scale="compact ? 3 : 4" />
      <Confetti v-if="compact && stars > 1" :count="stars == 2 ? 18 : 42" :reach="stars == 2 ? 80 : 150" />
      <div class="stars" v-if="stars > 1">{{ "★".repeat(stars) }}</div>
      <div class="level" v-if="level > 1">{{ level }}</div>
    </div>
    <template v-if="!compact">
      <div class="name">{{ card.towerId }}</div>
      <div class="synergies">
        <SynergyIcon v-for="synergy in definition.synergies" :key="synergy" :synergy="synergy" />
      </div>
      <div class="description">{{ definition.description }}</div>
      <div class="owned">{{ owned > 0 ? `${owned} owned` : "" }}</div>
      <dl class="stats">
        <div><dt>Damage</dt><dd>{{ damage }}</dd></div>
        <div><dt>Shots/s</dt><dd>{{ shotsPerSecond }}</dd></div>
        <div><dt>Range</dt><dd>{{ definition.minRange ? `${definition.minRange}-` : "" }}{{ definition.range }}</dd></div>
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
import { levelForXp, PurchaseResult, towerStats } from "@/phaser/battletd/model/Upgrades";
import Confetti from "@/components/battletd/Confetti.vue";
import SynergyIcon from "@/components/battletd/SynergyIcon.vue";
import TowerSprite from "@/components/battletd/TowerSprite.vue";
import { defineComponent, PropType } from "vue";

export default defineComponent({
  components: {Confetti, SynergyIcon, TowerSprite},
  emits: ['clickTowerCard'],
  props: {
    card: {
      type: Object as PropType<TowerCard>,
      required: true,
    },
    selected: Boolean,
    disabled: Boolean,
    frozen: Boolean, // held in the shop for the next round
    compact: Boolean, // image only, for the bench
    tower: Object as PropType<TowerInstance>, // the owned tower, if this isn't an offer in the shop
    owned: { // copies the player already has
      type: Number,
      default: 0,
    },
    purchaseResult: String as PropType<PurchaseResult>, // for an offer in the shop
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
    title(): string {
      if (!this.tower) {
        return `${this.card.towerId}: ${this.definition.description}`;
      }
      const { damage, reloadTime, range } = towerStats(this.tower);
      return `${this.card.towerId} ${"★".repeat(this.stars)}, level ${this.level}\n${this.definition.synergies.join(", ")}\n`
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

<style lang="scss">
// registered, because only then can it be animated
@property --trail-angle {
  syntax: "<angle>";
  inherits: true;
  initial-value: 0deg;
}
</style>
<style lang="scss" scoped>
.battletd-tower-card {
  --rarity: #63b3e8;

  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  position: relative;
  width: 134px;
  padding: 6px;
  border: 1px solid var(--td-border);
  border-radius: 12px;
  background-color: var(--td-raised);
  color: var(--td-text);
  font: inherit;
  text-align: center;
  cursor: pointer;
  transition: transform 0.15s, border-color 0.15s;

  &:hover:not(:disabled), &:focus-visible {
    border-color: var(--rarity);
    transform: translateY(-3px);
  }
  &:focus-visible {
    outline: 2px solid var(--td-accent);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }

  &.compact {
    flex: none;
    width: 56px;
    padding: 3px;
    border-radius: 10px;
  }

  &.rarity-uncommon {
    --rarity: #55c98a;
  }
  &.rarity-rare {
    --rarity: #ee6f6f;
  }
  &.rarity-epic {
    --rarity: #a97bf0;
  }
  &.rarity-legendary {
    --rarity: #ffa552;
  }

  &.has-copies {
    border-color: rgba(190, 210, 245, 0.45);
    box-shadow: 0 0 10px 1px rgba(170, 200, 250, 0.4);
  }

  // a rim of ice around the card, with icicles hanging off its top edge
  &.frozen {
    border-color: #d8f4ff;

    &::before, &::after {
      content: "";
      position: absolute;
      z-index: 1;
      pointer-events: none;
      animation: freeze 0.35s ease-out;
    }
    &::before {
      inset: -3px;
      border: 4px solid #a5dfff;
      border-color: #eafaff #a5dfff #74c0ee #c4ecff;
      border-radius: 14px;
      box-shadow: 0 0 12px rgba(130, 210, 255, 0.75), inset 0 0 16px 3px rgba(165, 223, 255, 0.6);
    }
    &::after {
      top: 0;
      left: 4px;
      right: 4px;
      height: 24px;
      background: linear-gradient(#eafaff, rgba(130, 205, 250, 0.85));
      clip-path: polygon(0 0, 100% 0, 97% 85%, 92% 25%, 86% 50%, 80% 18%, 71% 70%, 64% 20%, 55% 40%, 47% 15%,
          38% 60%, 31% 20%, 24% 45%, 17% 20%, 9% 100%, 3% 30%);
    }
  }

  &.combined {
    animation: combined 0.5s ease-out;
  }
  &.max-stars {
    border-color: var(--td-accent);
    box-shadow: 0 0 12px rgba(255, 209, 92, 0.7);
  }

  &.selected {
    border-color: white;
    box-shadow: 0 0 0 2px white;
  }
}

// a light that circles the card and leaves a trail
.trail {
  position: absolute;
  inset: calc(-1px - var(--thickness));
  z-index: 2;
  pointer-events: none;
  animation: trail var(--duration) linear infinite;

  &.two-star {
    --color: #ffd22e;
    --thickness: 3px;
    --duration: 2.2s;
  }
  &.three-star {
    --color: #b04dff;
    --thickness: 5px;
    --duration: 1.1s;
  }

  // the second one is blurred, for the glow
  &::before, &::after {
    content: "";
    position: absolute;
    inset: 0;
    padding: var(--thickness);
    border-radius: 14px;
    background: conic-gradient(from var(--trail-angle), transparent 25%, var(--color) 97%, white 99%, transparent);
    mask: linear-gradient(black, black) content-box exclude, linear-gradient(black, black);
  }
  &::after {
    filter: blur(5px);
  }
}

.tower-image {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 10px 0;
  border-radius: 8px;
  background-color: var(--rarity);

  .compact & {
    padding: 2px 0;
  }
}

.stars {
  position: absolute;
  bottom: -2px;
  width: 100%;
  color: #ffe14a;
  font-size: 14px;
  line-height: 1;
  -webkit-text-stroke: 3px #3a2a00;
  paint-order: stroke fill;
}

.level {
  position: absolute;
  top: 0;
  left: 0;
  min-width: 14px;
  padding: 1px 2px;
  border-radius: 6px;
  background-color: rgba(27, 29, 42, 0.85);
  color: white;
  font-size: 11px;
}

.name {
  margin-top: 8px;
  font-size: 15px;
  font-weight: 700;
}

.synergies {
  display: flex;
  justify-content: center;
  gap: 4px;
  margin: 6px 0;
}

.description {
  min-height: 30px;
  color: var(--td-muted);
  font-size: 12px;
}

.owned {
  height: 16px;
  color: var(--td-accent);
  font-size: 12px;
  font-weight: 600;
}

.stats {
  margin: 4px 4px 8px;
  font-size: 12px;

  div {
    display: flex;
    justify-content: space-between;
  }
  dt {
    color: var(--td-muted);
  }
  dd {
    margin: 0;
    font-weight: 600;
  }
}

.cost {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: auto;
  padding: 5px;
  border-radius: 8px;
  background-color: var(--td-surface);
  font-weight: 700;
}

@keyframes trail {
  to {
    --trail-angle: 360deg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .trail {
    animation: none;
  }
}

@keyframes freeze {
  from {
    opacity: 0;
    transform: scale(1.06);
  }
}

@keyframes combined {
  from {
    transform: scale(0.2) rotate(-20deg);
  }
  60% {
    transform: scale(1.25) rotate(5deg);
  }
}
</style>
