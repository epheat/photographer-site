<template>
  <div class="page battletd-page">
    <h1>BattleTD</h1>
    <UserInterface :gameState="(gameState as BattleTDGameState)" @restart="restart">
      <div :id="containerId" class="game-container" />
    </UserInterface>
    <div v-if="!gameOver" class="battletd-panel scores">
      <Leaderboard />
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, markRaw } from "vue";
import * as game from '@/phaser/battletd/BattleTD';
import UserInterface from "@/components/battletd/UserInterface.vue";
import Leaderboard from "@/components/battletd/Leaderboard.vue";
import {BattleTDGameState} from "@/phaser/battletd/model/GameState";

export default defineComponent({
  name: "BattleTDPage",
  components: { Leaderboard, UserInterface },
  data() {
    return {
      containerId: 'game-container',
      gameState: new BattleTDGameState(), // TODO: get from save
      game: undefined as game.BattleTDGame | undefined,
    }
  },
  computed: {
    // the leaderboard is part of the game over screen then
    gameOver(): boolean {
      return this.gameState.playerState.castle.hp <= 0;
    },
  },
  mounted() {
    this.launch();
  },
  beforeUnmount() {
    this.game?.destroy(true);
  },
  methods: {
    launch() {
      this.game = markRaw(game.launch(this.containerId, this.gameState as BattleTDGameState));
    },
    restart() {
      this.game?.destroy(true);
      this.gameState = new BattleTDGameState();
      this.launch();
    },
  },
})
</script>

<style scoped>
.battletd-page {
  padding-bottom: 15px;
}
.scores {
  display: flex;
  justify-content: center;
  margin-top: 16px;
  padding: 16px;
}
.game-container {
  height: 480px;
}
</style>
