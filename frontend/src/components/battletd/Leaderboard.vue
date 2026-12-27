<template>
  <div class="battletd-leaderboard">
    <h3>{{ day ? "Today's high scores" : "High scores" }}</h3>
    <p v-if="failed">Couldn't reach the leaderboard. <button type="button" @click="load">Try again</button></p>
    <p v-else-if="scores?.length == 0">No scores yet</p>
    <ol v-else-if="scores">
      <li v-for="(entry, index) in scores" :key="index" :class="{ you: entry.username == username }">
        <span class="rank">{{ index + 1 }}</span>
        <span class="name">{{ entry.username }}</span>
        <span class="wave">Wave {{ entry.wave }}</span>
        <strong>{{ entry.score.toLocaleString() }}</strong>
      </li>
    </ol>
    <router-link v-if="signInNeeded" :to="{ path: '/auth/login', query: { redirect } }">Sign in to save your score</router-link>
  </div>
</template>
<script lang="ts">
import { defineComponent } from "vue";
import { authStore } from "@/auth/store";
import { HighScore, saveRun, unsavedRun } from "@/components/battletd/highScores";

// Saves the last run too, if that hasn't happened yet.
export default defineComponent({
  props: {
    /** The day of a daily challenge, or nothing for the classic map. */
    day: String,
  },
  data() {
    return {
      scores: undefined as HighScore[] | undefined,
      failed: false,
      signInNeeded: false,
      auth: authStore.state as { loggedIn: boolean, user?: { username: string } },
    }
  },
  computed: {
    redirect(): string {
      return this.day ? "/games/BattleTD" : "/games/BattleTD?mode=classic";
    },
    // the same short version of it that the leaderboard shows
    username(): string | undefined {
      return this.auth.user?.username.split("@")[0];
    },
  },
  mounted() {
    this.load();
  },
  watch: {
    day() {
      this.scores = undefined;
      this.load();
    },
  },
  methods: {
    async load() {
      const { day } = this;
      this.failed = false;
      try {
        const scores = await saveRun(day);
        if (day == this.day) {
          this.scores = scores;
        }
      } catch (err) {
        console.error(err);
        this.failed = true;
      }
      this.signInNeeded = !this.auth.loggedIn && unsavedRun(this.day) != undefined;
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-leaderboard {
  width: 300px;
  font-size: 14px;
  text-align: left;

  h3 {
    margin: 0 0 8px;
    font-size: 16px;
  }
  p {
    margin: 0;
    color: var(--td-muted);
  }
  a, button {
    padding: 0;
    border: none;
    background: none;
    color: var(--td-accent);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  a {
    display: inline-block;
    margin-top: 10px;
  }
}

ol {
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  gap: 8px;
  padding: 4px 8px;
  border-radius: 6px;
  font-variant-numeric: tabular-nums;

  &.you {
    background-color: rgba(255, 209, 92, 0.2);
  }
  .rank {
    width: 18px;
    color: var(--td-muted);
  }
  .name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .wave {
    color: var(--td-muted);
  }
}
</style>
