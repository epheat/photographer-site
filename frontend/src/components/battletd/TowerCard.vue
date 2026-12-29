<template>
  <button
      type="button"
      class="battletd-tower-card"
      :class="[`rarity-${card.rarity}`, { selected, compact, combined: celebrating, 'max-stars': stars == 3, frozen, 'has-copies': copy || (owned > 0 && !purchaseResult) }]"
      :disabled="disabled"
      :aria-label="tower && label"
      @click="$emit('clickTowerCard', card.towerId)"
  >
    <div v-if="purchaseResult" class="trail" :class="purchaseResult" />
    <div class="tower-image">
      <TowerSprite :towerId="card.towerId" :scale="compact ? 2.5 : 3" />
      <Confetti v-if="celebrating" :count="stars == 2 ? 18 : 42" :reach="stars == 2 ? 80 : 150" />
      <div class="stars" v-if="stars > 1">{{ "★".repeat(stars) }}</div>
      <div class="level" v-if="level > 1">{{ level }}</div>
      <div class="owned" v-if="owned > 0" :aria-label="`${owned} owned`">x{{ owned }}</div>
    </div>
    <template v-if="!compact">
      <div class="name">{{ card.towerId }}</div>
      <div class="synergies">
        <SynergyIcon v-for="synergy in synergies" :key="synergy" :synergy="synergy" />
      </div>
      <div class="description">{{ description }}</div>
      <dl class="stats">
        <div v-for="(value, name) in stats" :key="name"><dt>{{ name }}</dt><dd>{{ value }}</dd></div>
      </dl>
      <div class="cost">
        <div class="coin" />
        {{ towerCost(card.towerId, rules) }}
      </div>
    </template>
  </button>
</template>
<script lang="ts">
import { TowerCard, towerCost, towerSynergies } from "@/phaser/battletd/model/Cards";
import { GameRules } from "@/phaser/battletd/model/GameRules";
import { describeOnPlay } from "@/phaser/battletd/model/OnPlay";
import { AbilityId, AURA_REACH, isSupport, SynergyId, TowerDefinition, towerDefinitions } from "@/phaser/battletd/model/Towers";
import { TowerInstance } from "@/phaser/battletd/model/GameState";
import { hitsFlying, levelForXp, PurchaseResult } from "@/phaser/battletd/model/Upgrades";
import Confetti from "@/components/battletd/Confetti.vue";
import SynergyIcon from "@/components/battletd/SynergyIcon.vue";
import TowerSprite from "@/components/battletd/TowerSprite.vue";
import { defineComponent, PropType } from "vue";

// a bit longer than the confetti takes
const CELEBRATION_MILLIS = 1300;

export default defineComponent({
  components: {Confetti, SynergyIcon, TowerSprite},
  emits: ['clickTowerCard'],
  props: {
    card: {
      type: Object as PropType<TowerCard>,
      required: true,
    },
    rules: {
      type: Object as PropType<GameRules>,
      required: true,
    },
    selected: Boolean,
    disabled: Boolean,
    frozen: Boolean, // held in the shop for the next round
    copy: Boolean, // the same tower as the selected one
    compact: Boolean, // image only, for the bench
    tower: Object as PropType<TowerInstance>, // the owned tower, if this isn't an offer in the shop
    owned: { // copies the player already has
      type: Number,
      default: 0,
    },
    purchaseResult: String as PropType<PurchaseResult>, // for an offer in the shop
  },
  data() {
    return {
      // Only while the card is new. The browser plays animations again when the bench is rearranged, because that puts
      // the card in another place on the page.
      celebrating: this.compact && (this.tower?.stars ?? 1) > 1,
      celebrationTimer: undefined as number | undefined,
    }
  },
  mounted() {
    if (this.celebrating) {
      this.celebrationTimer = window.setTimeout(() => this.celebrating = false, CELEBRATION_MILLIS);
    }
  },
  beforeUnmount() {
    window.clearTimeout(this.celebrationTimer);
  },
  methods: {
    towerCost,
  },
  computed: {
    definition(): TowerDefinition {
      return towerDefinitions[this.card.towerId];
    },
    description(): string {
      const { onPlay, description } = this.definition;
      return onPlay ? describeOnPlay(onPlay) : description;
    },
    stars(): number {
      return this.tower?.stars ?? 1;
    },
    level(): number {
      return levelForXp(this.tower?.xp ?? 0);
    },
    label(): string {
      return `${this.card.towerId}, ${this.stars} star, level ${this.level}`;
    },
    synergies(): SynergyId[] {
      return towerSynergies(this.card.towerId, this.rules);
    },
    stats(): { [name: string]: string } {
      if (isSupport(this.definition)) {
        const { damage, fireRate, range } = this.definition.aura;
        const percent = (fraction: number) => `+${Math.round(100 * fraction)}%`;
        return {
          ...(damage && { Damage: percent(damage) }),
          ...(fireRate && { Speed: percent(fireRate) }),
          ...(range && { Range: percent(range) }),
          Reach: `${AURA_REACH} tiles`,
        };
      }
      const { projectile: { impactDamage, volley }, reloadTime, range, ability } = this.definition;
      return {
        Damage: volley ? `${volley.count}x${impactDamage}` : `${impactDamage}`,
        ...(ability && ability != AbilityId.Dragon
          ? { Every: `${reloadTime / 1000} s` }
          : { "Shots/s": (1000 / reloadTime).toFixed(1) }),
        Hits: hitsFlying(this.card.towerId, this.rules.synergies) ? "all" : "ground",
        Range: range == Infinity ? "map" : `${range}`, // the details of a tower on the bench have its minimum range too
      };
    },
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
  width: 100%;
  min-width: 0;
  padding: 6px;
  border: 1px solid var(--td-border);
  border-radius: 12px;
  background-color: var(--td-raised);
  color: var(--td-text);
  font: inherit;
  text-align: center;
  cursor: pointer;
  transition: transform 0.15s, border-color 0.15s;

  &:focus-visible {
    border-color: var(--rarity);
  }
  // a touch screen would leave the last card that was tapped like this
  @media (hover: hover) {
    &:hover:not(:disabled) {
      border-color: var(--rarity);
      transform: translateY(-3px);
    }
  }
  &:focus-visible {
    outline: 2px solid var(--td-accent);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }

  &.compact {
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
  padding: 4px 0;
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

.level, .owned {
  position: absolute;
  top: 0;
  min-width: 14px;
  padding: 1px 2px;
  border-radius: 6px;
  background-color: rgba(27, 29, 42, 0.85);
  color: white;
  font-size: 11px;
}
.level {
  left: 0;
}
.owned {
  right: 0;
  color: var(--td-accent);
  font-size: 12px;
  font-weight: 700;
}

.name {
  margin-top: 6px;
  font-size: 14px;
  font-weight: 700;
}

// next to the image
.synergies {
  position: absolute;
  top: 9px;
  left: 9px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.description {
  min-height: 45px;
  margin-top: 2px;
  color: var(--td-muted);
  font-size: 12px;
}

.stats {
  margin: 4px 4px 8px;
  font-size: 12px;
  white-space: nowrap;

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

// up to four of them have to fit side by side
@container battletd (max-width: 560px) {
  .battletd-tower-card:not(.compact) {
    padding: 4px;

    .tower-image {
      padding: 2px 0;
    }
    .name {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 30px;
      margin-top: 4px;
      font-size: 13px;
      line-height: 1.1;
    }
    // no room for them next to the image
    .synergies {
      position: static;
      flex-direction: row;
      justify-content: center;
      gap: 4px;
      margin: 4px 0;
    }
    .description, .stats {
      font-size: 11px;
    }
    .description {
      min-height: 65px;
    }
    .stats {
      margin: 2px 0 6px;
    }
  }
}

@container battletd (max-width: 380px) {
  .battletd-tower-card:not(.compact) .stats {
    margin: 0 0 4px;
    font-size: 10px;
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
