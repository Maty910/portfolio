/** Reload bookkeeping for ChunkBoundary: pure apart from the storage it is handed. */

const RELOAD_KEY = "mchacon:chunk-reload";
/** One automatic reload per this window: a second failure right after it is not a stale deploy. */
const RELOAD_WINDOW_MS = 15_000;

/** May we reload now? Records the attempt, so a failure right after a reload does not loop. */
export function claimReload(storage: Pick<Storage, "getItem" | "setItem">, now: number): boolean {
  try {
    const last = Number(storage.getItem(RELOAD_KEY) ?? 0);
    if (now - last < RELOAD_WINDOW_MS) return false;
    storage.setItem(RELOAD_KEY, String(now));
    return true;
  } catch {
    return false; // storage blocked: never risk a reload loop
  }
}
