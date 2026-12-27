import { apiGet, apiPost } from "@/utils/api";
import { getAuthSession, refreshAuthState } from "@/auth/session";
import { authStore } from "@/auth/store";

export interface HighScore {
  username: string,
  score: number,
  wave: number,
}

export interface Run {
  score: number,
  wave: number,
}

// A run that is yet to be saved. It is kept while the player signs in, which takes them to another page.
const UNSAVED_RUN_KEY = "battletd-unsaved-run";

export function unsavedRun(): Run | undefined {
  const saved = sessionStorage.getItem(UNSAVED_RUN_KEY);
  return saved ? JSON.parse(saved) : undefined;
}

/** Only the player's best run counts, so there is no need to keep more than one. */
export function keepRun(run: Run) {
  if (run.score > (unsavedRun()?.score ?? 0)) {
    sessionStorage.setItem(UNSAVED_RUN_KEY, JSON.stringify(run));
  }
}

export async function fetchHighScores(): Promise<HighScore[]> {
  return (await apiGet("/games/battletd/leaderboard")).items;
}

/** Saves the unsaved run, if there is one and the player is signed in. Returns the leaderboard either way. */
export async function saveRun(): Promise<HighScore[]> {
  await refreshAuthState();
  const run = unsavedRun();
  if (!run || !authStore.state.loggedIn) {
    return fetchHighScores();
  }
  const { accessToken } = await getAuthSession();
  const { items } = await apiPost("/games/battletd/scores", {
    headers: { Authorization: `Bearer ${accessToken}` },
    body: { ...run },
  });
  sessionStorage.removeItem(UNSAVED_RUN_KEY);
  return items;
}
