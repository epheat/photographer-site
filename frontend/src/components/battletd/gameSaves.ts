import { reactive } from "vue";
import { apiGet, apiPost } from "@/utils/api";
import { getAuthSession, refreshAuthState } from "@/auth/session";
import { authStore } from "@/auth/store";
import { BattleTDGameState } from "@/phaser/battletd/model/GameState";

export interface SavedGame {
  /** Only for a daily challenge. */
  day?: string,
  /** The last wave that was finished. */
  wave: number,
  /** See BattleTDGameState.fromSave(). */
  state: string,
}

export type SavesStatus = "loading" | "ready" | "failed";

/** A player can have one of each. */
export type SaveSlot = "daily" | "classic";

export function saveSlot(day?: string): SaveSlot {
  return day ? "daily" : "classic";
}

/** The games that the player can continue. Only players who are signed in have any. */
export class GameSaves {
  public readonly games: { [key in SaveSlot]?: SavedGame } = reactive({});
  /** What the server doesn't know about yet, where undefined stands for a deleted game. Only the latest change to a slot matters. */
  private readonly changes: Map<SaveSlot, SavedGame | undefined> = new Map();
  private sending?: Promise<void>;

  public async load() {
    await refreshAuthState();
    if (!authStore.state.loggedIn) {
      return;
    }
    const { items } = await apiGet("/games/battletd/saves", { headers: await authHeaders() });
    (items as SavedGame[])
      .filter(({ day, state }) => BattleTDGameState.canLoad(state, day != undefined))
      .forEach(game => this.games[saveSlot(game.day)] = game);
  }

  public put(game: SavedGame) {
    this.change(saveSlot(game.day), game);
  }

  public remove(slot: SaveSlot) {
    this.change(slot, undefined);
  }

  /** Waits until the server knows about all changes. Tries again if that has failed before. */
  public sync(): Promise<void> {
    return this.sending ??= this.sendChanges().finally(() => this.sending = undefined);
  }

  private change(slot: SaveSlot, game?: SavedGame) {
    this.games[slot] = game;
    this.changes.set(slot, game);
    // it's sent along with the next change otherwise, or when the player quits
    this.sync().catch(err => console.error("Couldn't save the game", err));
  }

  /** One at a time, so that an older change never overwrites a newer one. */
  private async sendChanges() {
    while (this.changes.size > 0) {
      const [slot, game] = [...this.changes][0];
      const headers = await authHeaders();
      if (game) {
        await apiPost("/games/battletd/saves", { headers, body: { ...game } });
      } else {
        await apiPost("/games/battletd/saves/delete", { headers, body: { daily: slot == "daily" } });
      }
      if (this.changes.get(slot) === game) {
        this.changes.delete(slot);
      }
    }
  }
}

async function authHeaders() {
  const { accessToken } = await getAuthSession();
  return { Authorization: `Bearer ${accessToken}` };
}
