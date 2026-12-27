<template>
  <div class="battletd-start-screen">
    <div class="content">
      <template v-if="daily">
        <span class="date">{{ date }}</span>
        <h2>{{ themeName }}</h2>
        <ul class="rules">
          <li v-for="rule in daily.rules" :key="rule">
            <GameIcon :path="ruleIcons[rule]" />
            <div>
              <strong>{{ rule }}</strong>
              <span>{{ dailyRules[rule].description }}</span>
            </div>
          </li>
        </ul>
        <div class="synergies">
          <div v-for="synergy in rules.synergies" :key="synergy">
            <SynergyIcon :synergy="synergy" />
            {{ synergy }}
          </div>
        </div>
      </template>
      <h2 v-else>Classic</h2>
      <div class="actions">
        <GameButton v-if="save" :variant="isSameMap ? 'primary' : 'default'" @click="$emit('continue', save)">
          <span>Continue<small>{{ saveDescription }}</small></span>
        </GameButton>
        <GameButton :variant="isSameMap ? 'default' : 'primary'" :disabled="savesStatus == 'loading'" @click="$emit('start')">
          {{ isSameMap ? "New game" : "Play" }}
        </GameButton>
      </div>
      <p v-if="savesStatus == 'failed'">Couldn't look for a saved game. <button type="button" @click="$emit('retry')">Try again</button></p>
      <router-link v-else-if="savesStatus == 'ready' && !auth.loggedIn" :to="{ path: '/auth/login', query: { redirect: $route.fullPath } }">
        Sign in to save your game
      </router-link>
      <button type="button" class="switch" @click="$emit('switchMode')">
        {{ daily ? "Classic map" : "Daily challenge" }}<template v-if="otherSave">, wave {{ otherSave.wave }}</template>
      </button>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";
import GameButton from "@/components/battletd/GameButton.vue";
import GameIcon from "@/components/battletd/GameIcon.vue";
import SynergyIcon from "@/components/battletd/SynergyIcon.vue";
import { GameSaves, SavedGame, SavesStatus } from "@/components/battletd/gameSaves";
import { ruleIcons } from "@/components/battletd/icons";
import { authStore } from "@/auth/store";
import { dailyRules } from "@/phaser/battletd/model/DailyRules";
import { DailyChallenge, dayNumber, GameRules, today } from "@/phaser/battletd/model/GameRules";
import { themeDefinitions } from "@/phaser/battletd/model/Themes";

export default defineComponent({
  components: {GameButton, GameIcon, SynergyIcon},
  emits: ['start', 'continue', 'switchMode', 'retry'],
  props: {
    rules: {
      type: Object as PropType<GameRules>,
      required: true,
    },
    saves: {
      type: Object as PropType<GameSaves["games"]>,
      required: true,
    },
    savesStatus: {
      type: String as PropType<SavesStatus>,
      required: true,
    },
  },
  data() {
    return {
      auth: authStore.state as { loggedIn: boolean },
      dailyRules,
      ruleIcons,
    }
  },
  computed: {
    daily(): DailyChallenge | undefined {
      return this.rules.daily;
    },
    dailySave(): SavedGame | undefined {
      const { daily: save } = this.saves;
      const isRecent = save && (save.day == this.daily?.day || dayNumber(today())! - dayNumber(save.day!)! <= 1);
      return isRecent ? save : undefined; // it's too late to get on the leaderboard with an older one
    },
    save(): SavedGame | undefined {
      return this.daily ? this.dailySave : this.saves.classic;
    },
    /** The one for the map that this screen can switch to. */
    otherSave(): SavedGame | undefined {
      return this.daily ? this.saves.classic : this.dailySave;
    },
    /** A saved game can be from yesterday's challenge. */
    isSameMap(): boolean {
      return this.save != undefined && this.save.day == this.daily?.day;
    },
    saveDescription(): string {
      const { day, wave } = this.save!;
      const date = !this.isSameMap && new Date(day!).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
      return `${date ? `${date}, wave` : "Wave"} ${wave}`;
    },
    themeName(): string {
      return themeDefinitions[this.daily!.theme].name;
    },
    date(): string {
      return new Date(this.daily!.day).toLocaleDateString("en-US", {
        weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
      });
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-start-screen {
  position: absolute;
  z-index: 4;
  inset: 0;
  display: flex;
  overflow-y: auto;
  background-color: rgba(27, 29, 42, 0.72);
}

.content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  box-sizing: border-box;
  width: 320px;
  max-width: calc(100% - 24px);
  margin: auto;
  padding: 20px 16px;
  border-radius: 16px;
  background-color: rgba(27, 29, 42, 0.92);
}

.date {
  color: var(--td-accent);
  font-size: 14px;
  font-weight: 600;
}

h2 {
  margin: -10px 0 0;
  font-size: 30px;
}

.rules {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: grid;
    grid-template-columns: 26px 1fr;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 12px;
    background-color: var(--td-raised);
    color: var(--td-muted);
    font-size: 13px;
  }
  strong {
    display: block;
    color: var(--td-text);
    font-size: 15px;
  }
  .battletd-game-icon {
    width: 26px;
    height: 26px;
    color: var(--td-accent);
  }
}

.synergies {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  width: 100%;

  div {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    font-size: 11px;
  }
  .battletd-synergy-icon {
    width: 34px;
    height: 34px;
    border-radius: 50%;
  }
}

.actions {
  display: flex;
  gap: 8px;
  width: 100%;

  .battletd-button {
    flex: 1;
    min-height: 52px; // enough for both lines, so that nothing moves once a saved game turns up
    font-size: 18px;
  }
  small {
    display: block;
    font-size: 12px;
  }
}

p {
  margin: 0;
  color: var(--td-muted);
  font-size: 14px;
}

a, p button {
  padding: 0;
  border: none;
  background: none;
  color: var(--td-accent);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.switch {
  padding: 6px;
  border: none;
  background: none;
  color: var(--td-muted);
  font: inherit;
  font-size: 14px;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--td-accent);
  }
}
</style>
