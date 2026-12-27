<template>
  <div class="page battletd-page">
    <h1>BattleTD</h1>
    <UserInterface
        ref="ui"
        :gameState="(gameState as BattleTDGameState)"
        :saves="saves.games"
        :savesStatus="savesStatus"
        @start="start"
        @continue="continueGame"
        @retry="loadSaves"
        @restart="play(gameState.rules, true)"
        @leave="play(gameState.rules)"
        @switchMode="switchMode"
    >
      <div :id="containerId" class="game-container" />
      <template #overlay>
        <QuitButton
            v-if="gameState.started && !gameOver"
            :waveState="gameState.waveState"
            :saved="saved"
            :save="saveBeforeQuitting"
            @open="game?.pause()"
            @close="game?.resume()"
            @quit="play(gameState.rules)"
        />
      </template>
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
import QuitButton from "@/components/battletd/QuitButton.vue";
import {GameSaves, SavedGame, saveSlot, SavesStatus} from "@/components/battletd/gameSaves";
import {authStore} from "@/auth/store";
import Leaderboard from "@/components/battletd/Leaderboard.vue";
import {classicRules, dailyChallengeRules, dayNumber, GameRules, today} from "@/phaser/battletd/model/GameRules";
import {BattleTDGameSimulator} from "@/phaser/battletd/model/GameSimulator";
import {BattleTDGameState} from "@/phaser/battletd/model/GameState";

export default defineComponent({
  name: "BattleTDPage",
  components: { Leaderboard, QuitButton, UserInterface },
  data() {
    const { mode, day } = this.$route.query;
    // any other day can be played by adding it to the address, but only today's scores are saved
    const rules = mode == "classic" ? classicRules
      : dailyChallengeRules(typeof day == "string" && dayNumber(day) != undefined ? day : today());
    return {
      containerId: 'game-container',
      gameState: new BattleTDGameState(rules),
      saves: markRaw(new GameSaves()), // the games in it are reactive
      savesStatus: "loading" as SavesStatus,
      /** Whether the current game is among the saves. Until then, there can be an older one that it will replace. */
      saved: false,
      game: undefined as game.BattleTDGame | undefined,
    }
  },
  computed: {
    // the leaderboard is part of the game over screen then
    gameOver(): boolean {
      return this.gameState.playerState.castle.hp <= 0;
    },
  },
  watch: {
    gameOver(over: boolean) {
      if (over && this.saved) {
        this.saves.remove(saveSlot(this.gameState.rules.daily?.day));
        this.saved = false;
      }
    },
  },
  mounted() {
    this.launch();
    this.loadSaves();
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
      launched.gameSimulator.onSavePoint = () => this.save();
      this.game = launched;
    },
    async loadSaves() {
      this.savesStatus = "loading";
      try {
        await this.saves.load();
        this.savesStatus = "ready";
      } catch (err) {
        console.error(err);
        this.savesStatus = "failed";
      }
    },
    save() {
      if (authStore.state.loggedIn) {
        const { rules, waveState } = this.gameState;
        this.saves.put({ day: rules.daily?.day, wave: waveState.waveNumber, state: this.game!.gameSimulator.save() });
        this.saved = true;
      }
    },
    /** In the middle of a wave, the save from before that wave has to do. */
    async saveBeforeQuitting() {
      if (this.game!.gameSimulator.canSave) {
        this.save();
      }
      if (this.saved) {
        await this.saves.sync();
      }
    },
    play(rules: GameRules, started: boolean = false) {
      return this.open(new BattleTDGameState(rules, started));
    },
    async continueGame({ day, state }: SavedGame) {
      await this.open(BattleTDGameState.fromSave(state, day ? dailyChallengeRules(day) : classicRules));
      this.saved = true;
      this.showWholeGame();
    },
    async open(gameState: BattleTDGameState) {
      this.game?.destroy(true);
      this.gameState = gameState;
      this.saved = false;
      await this.$nextTick(); // the map can have a different size now
      this.launch();
    },
    start() {
      this.gameState.started = true;
      this.showWholeGame();
    },
    showWholeGame() {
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
