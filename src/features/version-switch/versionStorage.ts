import type { SiteVersion } from "./version";

export const STORAGE_KEY = "mchacon:site-version";

export interface VersionStore {
  read(): string | null;
  write(version: SiteVersion): void;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

/** Safe against missing storage (SSR) and throwing storage (privacy mode, quota). */
export function createVersionStore(storage: StorageLike | null): VersionStore {
  return {
    read() {
      try {
        return storage ? storage.getItem(STORAGE_KEY) : null;
      } catch {
        return null;
      }
    },
    write(version) {
      try {
        storage?.setItem(STORAGE_KEY, version);
      } catch {
        // ignore: persistence is best-effort
      }
    },
  };
}

function getLocalStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export const localVersionStore: VersionStore =
  createVersionStore(getLocalStorage());
