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

/** Each day of the daily challenge has a leaderboard of its own. Without a day, it's the one for the classic map. */
function unsavedRunKey(day?: string): string {
  return day ? `${UNSAVED_RUN_KEY}-${day}` : UNSAVED_RUN_KEY;
}

export function unsavedRun(day?: string): Run | undefined {
  const saved = sessionStorage.getItem(unsavedRunKey(day));
  return saved ? JSON.parse(saved) : undefined;
}

/** Only the player's best run counts, so there is no need to keep more than one. */
export function keepRun(run: Run, day?: string) {
  if (run.score > (unsavedRun(day)?.score ?? 0)) {
    sessionStorage.setItem(unsavedRunKey(day), JSON.stringify(run));
  }
}

export async function fetchHighScores(day?: string): Promise<HighScore[]> {
  return (await apiGet("/games/battletd/leaderboard", day && { queryParams: { day } })).items;
}

/** Saves the unsaved run, if there is one and the player is signed in. Returns the leaderboard either way. */
export async function saveRun(day?: string): Promise<HighScore[]> {
  await refreshAuthState();
  const run = unsavedRun(day);
  if (!run || !authStore.state.loggedIn) {
    return fetchHighScores(day);
  }
  const { accessToken } = await getAuthSession();
  const { items } = await apiPost("/games/battletd/scores", {
    headers: { Authorization: `Bearer ${accessToken}` },
    body: { ...run, ...(day && { day }) },
  });
  sessionStorage.removeItem(unsavedRunKey(day));
  return items;
}
