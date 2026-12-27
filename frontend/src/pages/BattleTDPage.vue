<template>
  <div class="page battletd-page">
    <h1>BattleTD</h1>
    <UserInterface
        ref="ui"
        :gameState="(gameState as BattleTDGameState)"
        @start="start"
        @restart="play(gameState.rules, true)"
        @leave="play(gameState.rules)"
        @switchMode="switchMode"
    >
      <div :id="containerId" class="game-container" />
    </UserInterface>
    <div v-if="!gameOver" class="battletd-panel scores">
      <Leaderboard :day="gameState.rules.daily?.day" />
    </div>
  </div>
</template>

<script lang="ts">
import { ComponentPublicInstance, defineComponent, markRaw } from "vue";
import * as game from '@/phaser/battletd/BattleTD';
import UserInterface from "@/components/battletd/UserInterface.vue";
import Leaderboard from "@/components/battletd/Leaderboard.vue";
import {classicRules, dailyChallengeRules, dayNumber, GameRules, today} from "@/phaser/battletd/model/GameRules";
import {BattleTDGameSimulator} from "@/phaser/battletd/model/GameSimulator";
import {BattleTDGameState} from "@/phaser/battletd/model/GameState";

export default defineComponent({
  name: "BattleTDPage",
  components: { Leaderboard, UserInterface },
  data() {
    const { mode, day } = this.$route.query;
    // any other day can be played by adding it to the address, but only today's scores are saved
    const rules = mode == "classic" ? classicRules
      : dailyChallengeRules(typeof day == "string" && dayNumber(day) != undefined ? day : today());
    return {
      containerId: 'game-container',
      gameState: new BattleTDGameState(rules), // TODO: get from save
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
    launch(simulator?: BattleTDGameSimulator) {
      const launched = markRaw(game.launch(this.containerId, this.gameState as BattleTDGameState, simulator));
      launched.onGraphicsLost(() => {
        launched.destroy(true);
        this.launch(launched.gameSimulator);
      });
      this.game = launched;
    },
    async play(rules: GameRules, started: boolean = false) {
      this.game?.destroy(true);
      this.gameState = new BattleTDGameState(rules, started);
      await this.$nextTick(); // the map can have a different size now
      this.launch();
    },
    start() {
      this.gameState.started = true;
      // on a phone, the game takes up the whole screen
      (this.$refs.ui as ComponentPublicInstance).$el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    },
    switchMode() {
      this.play(this.gameState.rules.daily ? classicRules : dailyChallengeRules(today()));
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-page {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding-bottom: 15px;

  @media (max-width: 700px) {
    padding: 0 0 15px;

    h1 {
      margin: 8px 0;
      font-size: 20px;
    }
  }
}
.scores {
  display: flex;
  justify-content: center;
  margin-top: 16px;
  padding: 16px;
}
.game-container {
  height: 100%;

  // it would otherwise leave room for text underneath
  :deep(canvas) {
    display: block;
    touch-action: none;
  }
}
</style>
