<template>
  <button type="button" class="quit" @click="open">Quit</button>
  <div v-if="isOpen" class="dialog" role="dialog" aria-modal="true" aria-label="Quit" @keydown.esc="close">
    <div class="content">
      <h2>{{ failed ? "Couldn't save the game" : "Quit?" }}</h2>
      <p v-if="notice && !failed">{{ notice }}</p>
      <GameButton ref="confirm" variant="primary" :disabled="saving" @click="quit">
        {{ failed ? "Try again" : saved ? "Save and quit" : "Quit" }}
      </GameButton>
      <GameButton v-if="failed" @click="$emit('quit')">Quit without saving</GameButton>
      <GameButton :disabled="saving" @click="close">Keep playing</GameButton>
    </div>
  </div>
</template>
<script lang="ts">
import { ComponentPublicInstance, defineComponent, PropType } from "vue";
import GameButton from "@/components/battletd/GameButton.vue";
import { WavePhase, WaveState } from "@/phaser/battletd/model/GameState";

export default defineComponent({
  components: {GameButton},
  /** The game should be paused from `open` until `close`. */
  emits: ['open', 'close', 'quit'],
  props: {
    waveState: {
      type: Object as PropType<WaveState>,
      required: true,
    },
    /** Whether there is a save of this game to come back to. */
    saved: {
      type: Boolean,
      required: true,
    },
    /** Makes sure that the save is up to date. */
    save: {
      type: Function as PropType<() => Promise<void>>,
      required: true,
    },
  },
  data() {
    return {
      isOpen: false,
      saving: false,
      failed: false,
    }
  },
  computed: {
    /** What the player is about to lose. */
    notice(): string | undefined {
      const { phase, waveNumber } = this.waveState;
      return !this.saved ? "This game won't be saved."
        : phase != WavePhase.BuyPhase ? `Wave ${waveNumber} will start over.` : undefined;
    },
  },
  methods: {
    async open() {
      this.failed = false;
      this.isOpen = true;
      this.$emit('open');
      await this.$nextTick();
      (this.$refs.confirm as ComponentPublicInstance).$el.focus();
    },
    close() {
      if (!this.saving) {
        this.isOpen = false;
        this.$emit('close');
      }
    },
    async quit() {
      this.saving = true;
      try {
        await this.save();
        this.$emit('quit');
      } catch (err) {
        console.error(err);
        this.failed = true;
      } finally {
        this.saving = false;
      }
    },
  },
})
</script>

<style lang="scss" scoped>
// next to the title of the page, because the shop covers most of the map
.quit {
  position: absolute;
  right: 4px;
  bottom: 100%;
  min-height: 36px;
  padding: 0 12px;
  border: none;
  background: none;
  color: #2c3e50;
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
  &:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -4px;
  }
}

.dialog {
  position: absolute;
  z-index: 5;
  inset: 0;
  display: flex;
  border-radius: 14px;
  background-color: rgba(27, 29, 42, 0.72);
}

.content {
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  width: 280px;
  max-width: calc(100% - 24px);
  margin: auto;
  padding: 20px 16px;
  border: 1px solid var(--td-border);
  border-radius: 16px;
  background-color: var(--td-surface);
  text-align: center;

  h2 {
    margin: 0;
    font-size: 24px;
  }
  p {
    margin: -4px 0 4px;
    color: var(--td-muted);
  }
  .battletd-button {
    min-height: 44px;
    font-size: 16px;
  }
}
</style>
