<template>
  <div class="battletd-boss-bars">
    <div v-for="(boss, index) in bosses" :key="index" class="boss">
      <span>{{ bossDefinitions[boss.enemyType]!.name }}</span>
      <div class="bar"><div :style="{ width: `${boss.hpPercent}%` }"/></div>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import { bossDefinitions } from "@/phaser/battletd/model/Enemies";
import { WaveState } from "@/phaser/battletd/model/GameState";

export default defineComponent({
  props: {
    bosses: {
      type: Array as PropType<WaveState["bosses"]>,
      required: true,
    },
  },
  data() {
    return {
      bossDefinitions,
    }
  },
})
</script>

<style lang="scss" scoped>
.battletd-boss-bars {
  position: absolute;
  top: 8px;
  left: 50%;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 300px;
  margin-left: -150px;
  pointer-events: none;
}

@container battletd (max-width: 560px) {
  .battletd-boss-bars {
    width: 170px;
    margin-left: -85px;
  }
}

.boss {
  padding: 5px 10px 8px;
  border-radius: 10px;
  background-color: rgba(27, 29, 42, 0.8);
  font-size: 13px;
  font-weight: 700;
  text-align: center;
}

.bar {
  height: 8px;
  margin-top: 4px;
  border-radius: 4px;
  overflow: hidden;
  background-color: var(--td-raised);

  div {
    height: 100%;
    background-color: #ff6b5e;
    transition: width 0.15s;
  }
}
</style>
