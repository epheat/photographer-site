<template>
  <div v-if="tower" class="battletd-selected-tower">
    <div class="about">
      <strong>{{ tower.towerId }} {{ "★".repeat(tower.stars) }}</strong>
      <span v-if="tower.stars < MAX_STARS" class="copies">
        <i v-for="copy in COPIES_TO_COMBINE" :key="copy" :class="{ owned: copy <= copies }" />
        {{ copies }}/{{ COPIES_TO_COMBINE }} for {{ "★".repeat(tower.stars + 1) }}
      </span>
      <div class="synergies">
        <span v-for="synergy in synergies" :key="synergy"><SynergyIcon :synergy="synergy" /> {{ synergy }}</span>
      </div>
      <span>Level {{ level }} ({{ progress }})</span>
      <span v-if="support">Nearby: {{ describeGains(auraOf(tower, gameState.playerState.selectedTile, gameState)) }}</span>
      <span v-else>{{ Math.round(stats.damage) }} damage, {{ rate }}, {{ range }} range{{ stats.hitsFlying ? "" : ", ground only" }}</span>
      <span v-if="huntsLeaders">Aims at bosses, then raid leaders</span>
      <span v-if="details">{{ details }}</span>
      <span v-if="onPlay" class="on-play">{{ onPlay }}</span>
      <span v-if="champion">{{ champion }}</span>
      <span v-if="boost" class="boost">{{ boost }} from support</span>
      <span v-for="buff in buffs" :key="buff" class="boost">{{ buff }}</span>
    </div>
    <div class="actions">
      <GameButton variant="danger" @click="sell">Sell <span class="coin" /> {{ sellValue(tower, gameState.rules) }}</GameButton>
      <span v-if="!placed && atTowerLimit" class="warning">Map full</span>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import GameButton from "@/components/battletd/GameButton.vue";
import SynergyIcon from "@/components/battletd/SynergyIcon.vue";
import { eventBus, events } from "@/phaser/battletd/events/EventBus";
import { GameState, TowerInstance } from "@/phaser/battletd/model/GameState";
import { towerLimit } from "@/phaser/battletd/model/Relics";
import { towerSynergies } from "@/phaser/battletd/model/Cards";
import { describeGains, describeOnPlay, onPlayStrength } from "@/phaser/battletd/model/OnPlay";
import { AbilityId, isRipe, isSupport, SynergyId, targetsLeadersFirst, towerDefinitions } from "@/phaser/battletd/model/Towers";
import {
  auraOf, championBonus, COPIES_TO_COMBINE, countCopies, levelForXp, MAX_LEVEL, MAX_STARS, sellValue, strongestTower, TowerContext, towerContext, TowerStats, towerStats, xpForLevel
} from "@/phaser/battletd/model/Upgrades";

export default defineComponent({
  components: {GameButton, SynergyIcon},
  props: {
    gameState: {
      type: Object as PropType<GameState>,
      required: true,
    },
  },
  data() {
    return {
      COPIES_TO_COMBINE,
      MAX_STARS,
    }
  },
  computed: {
    /** On the bench and on the map, including this one. */
    copies(): number {
      return countCopies(this.gameState, this.tower!.towerId, this.tower!.stars);
    },
    placed(): boolean {
      return this.gameState.playerState.selectedTile != undefined;
    },
    tower(): TowerInstance | undefined {
      const { bench, selectedCard, selectedTile } = this.gameState.playerState;
      if (selectedTile != undefined) {
        return this.gameState.mapState.towers[selectedTile];
      }
      return selectedCard == undefined ? undefined : bench[selectedCard];
    },
    // leaves out the plot bonus, since that belongs to the spot and not to the tower
    stats(): TowerStats {
      return towerStats(this.tower!, this.context);
    },
    context(): TowerContext {
      return towerContext(this.gameState, this.gameState.playerState.selectedTile);
    },
    support(): boolean {
      return isSupport(towerDefinitions[this.tower!.towerId]);
    },
    /** A storm doesn't have to choose. */
    huntsLeaders(): boolean {
      const { towerId } = this.tower!;
      const definition = towerDefinitions[towerId];
      return !isSupport(definition) && definition.ability != AbilityId.Storm && targetsLeadersFirst(towerId);
    },
    /** What it gets from the support towers around it. */
    boost(): string {
      return this.support ? "" : describeGains(this.context.aura);
    },
    progress(): string {
      return this.level == MAX_LEVEL ? "max" : `${Math.round(this.tower!.xp)} / ${xpForLevel(this.level + 1)} XP`;
    },
    synergies(): SynergyId[] {
      return towerSynergies(this.tower!.towerId, this.gameState.rules);
    },
    range(): string {
      const { minRange, range } = this.stats;
      if (range == Infinity) {
        return "unlimited";
      }
      return minRange > 0 ? `${minRange}-${Math.round(range)}` : `${Math.round(range)}`;
    },
    rate(): string {
      const { reloadTime } = this.stats;
      const definition = towerDefinitions[this.tower!.towerId];
      // most abilities take several seconds
      return !isSupport(definition) && definition.ability && reloadTime > 1000 ? `every ${(reloadTime / 1000).toFixed(1)} s`
        : `${(1000 / reloadTime).toFixed(1)} shots/s`;
    },
    details(): string | undefined {
      const { towerId, roundsSurvived } = this.tower!;
      const { details, description, onPlay } = towerDefinitions[towerId];
      return isRipe(towerId, roundsSurvived) ? "Fully grown" : details ?? (onPlay && description);
    },
    /** Only before that happens, which is when it is placed. */
    onPlay(): string | undefined {
      const { onPlay } = towerDefinitions[this.tower!.towerId];
      return onPlay && !this.placed ? describeOnPlay(onPlay, onPlayStrength(this.tower!, this.gameState)) : undefined;
    },
    /** For the tower that crowns one: which one that is. */
    champion(): string | undefined {
      const definition = towerDefinitions[this.tower!.towerId];
      const strongest = strongestTower(this.gameState);
      return isSupport(definition) && definition.champion && this.placed && strongest
        ? `Champion: ${strongest.towerId} ${"★".repeat(strongest.stars)}, +${Math.round(100 * championBonus(this.gameState))}% damage`
        : undefined;
    },
    /** What it got from towers that were played. */
    buffs(): string[] {
      return (this.tower!.buffs ?? []).map(({ rounds, ...gains }) =>
        `${describeGains(gains)} ${rounds == undefined ? "for good" : rounds == 1 ? "for 1 round" : `for ${rounds} rounds`}`);
    },
    level(): number {
      return levelForXp(this.tower!.xp);
    },
    atTowerLimit(): boolean {
      return Object.keys(this.gameState.mapState.towers).length
        >= towerLimit(this.gameState);
    },
  },
  methods: {
    auraOf,
    sellValue,
    describeGains,
    sell() {
      eventBus.emit(events.sellSelected);
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-selected-tower {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--td-muted);
  font-size: 12px;

  .about {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .copies {
    display: flex;
    align-items: center;
    gap: 3px;
    color: var(--td-text);

    i {
      width: 8px;
      height: 8px;
      border: 1px solid var(--td-accent);
      border-radius: 50%;
    }
    i.owned {
      background-color: var(--td-accent);
    }
  }
  .boost {
    color: #7ddc9a;
  }

  strong {
    color: var(--td-text);
    font-size: 14px;
  }
}

.synergies {
  display: flex;
  gap: 8px;
  margin: 2px 0;
  color: var(--td-text);

  span {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .battletd-synergy-icon {
    width: 20px;
    height: 20px;
    border-radius: 6px;
  }
}

.actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  pointer-events: auto; // even when the rest of it lets taps through to the map

  .battletd-button {
    min-height: 38px;
  }
}

.warning {
  color: #ff8a8a;
  font-weight: bold;
}
</style>
