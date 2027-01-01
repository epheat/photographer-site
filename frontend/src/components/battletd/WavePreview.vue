<template>
  <button type="button" class="battletd-wave-preview" @click="showTraits = !showTraits">
    <div class="squads">
      <div v-for="squad in squads" :key="squad.type" class="squad">
        <div class="sprite" :style="squad.sprite" />
        <div>
          <div class="count" :class="{ 'raid-leader': squad.raidLeader }">{{ squad.name ?? `x${squad.count}` }}</div>
          <div v-if="squad.flying" class="trait flying">
            <GameIcon :path="flyingIcon" /> Flying
          </div>
          <div v-if="squad.trait" class="trait" :class="squad.trait.toLowerCase()">
            <GameIcon :path="traitIcons[squad.trait]" /> {{ squad.trait }}
          </div>
        </div>
      </div>
    </div>
    <template v-if="showTraits">
      <div v-for="squad in squads.filter(({ raidLeader }) => raidLeader)" :key="squad.type" class="trait raid-leader">
        {{ squad.name }}: {{ squad.description }}
      </div>
      <div v-if="squads.some(squad => squad.flying)" class="trait flying">
        <GameIcon :path="flyingIcon" /> {{ FLYING_DESCRIPTION }}
      </div>
      <div v-for="trait in traits" :key="trait" class="trait" :class="trait.toLowerCase()">
        <GameIcon :path="traitIcons[trait]" /> {{ traitDescriptions[trait] }}
      </div>
    </template>
  </button>
</template>
<script lang="ts">
import { defineComponent, PropType, StyleValue } from "vue";
import GameIcon from "@/components/battletd/GameIcon.vue";
import { flyingIcon, traitIcons } from "@/components/battletd/icons";
import { enemyImages } from "@/phaser/battletd/model/EnemyImages";
import {
  bossDefinitions, enemyDefinitions, EnemyTrait, EnemyType, FLYING_DESCRIPTION, getEnemySheet, raidLeaderDefinitions, traitDescriptions
} from "@/phaser/battletd/model/Enemies";
import { enemyTrait, Modifiers } from "@/phaser/battletd/model/DailyRules";
import { Direction } from "@/phaser/battletd/model/Common";

interface Squad {
  type: EnemyType,
  /** Only for bosses and raid leaders. */
  name?: string,
  description?: string,
  raidLeader: boolean,
  count: number,
  trait?: EnemyTrait,
  flying?: boolean,
  sprite: StyleValue,
}

export default defineComponent({
  components: {GameIcon},
  props: {
    enemies: {
      type: Array as PropType<EnemyType[]>,
      required: true,
    },
    modifiers: {
      type: Object as PropType<Modifiers>,
      required: true,
    },
  },
  data() {
    return {
      showTraits: false,
      flyingIcon,
      FLYING_DESCRIPTION,
      traitDescriptions,
      traitIcons,
    }
  },
  computed: {
    traits(): EnemyTrait[] {
      return Object.values(EnemyTrait).filter(trait => this.squads.some(squad => squad.trait == trait));
    },
    squads(): Squad[] {
      const squads = [...new Set(this.enemies)].map(type => ({
        type,
        name: (bossDefinitions[type] ?? raidLeaderDefinitions[type])?.name,
        description: raidLeaderDefinitions[type]?.description,
        raidLeader: raidLeaderDefinitions[type] != undefined,
        count: this.enemies.filter(enemy => enemy == type).length,
        trait: enemyTrait(type, this.modifiers),
        flying: enemyDefinitions[type].flying,
        sprite: this.spriteStyle(type),
      }));
      return [...squads.filter(({ name }) => name), ...squads.filter(({ name }) => !name)];
    },
  },
  methods: {
    /** The first frame of the enemy walking towards the player, always 32 pixels big. */
    spriteStyle(type: EnemyType): StyleValue {
      const { columns, walkStart, rows } = getEnemySheet(type);
      return {
        backgroundImage: `url(${enemyImages[type]})`,
        backgroundSize: `${columns * 32}px auto`,
        backgroundPosition: `${-walkStart * 32}px ${-rows.indexOf(Direction.DOWN) * 32}px`,
      };
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-wave-preview {
  position: absolute;
  bottom: 6px;
  left: 8px;
  max-width: calc(100% - 60px); // leaves the synergies in view
  padding: 5px 10px;
  border: none;
  border-radius: 10px;
  background-color: rgba(27, 29, 42, 0.85);
  color: var(--td-text);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;

  > .trait {
    margin: 4px 0;
  }
}

.squads {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
}

.squad {
  display: flex;
  align-items: center;
  gap: 6px;
}

.sprite {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}

.count {
  font-weight: 700;
}

.raid-leader {
  color: #ffd22e;
}

.trait {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;

  .battletd-game-icon {
    width: 13px;
    height: 13px;
  }

  &.flying {
    color: #c9b4ff;
  }
  &.armored {
    color: #d5dbe6;
  }
  &.shielded {
    color: #8fd4ff;
  }
  &.swift {
    color: #ffe14a;
  }
  &.leaping {
    color: #ffa04a;
  }
}
</style>
