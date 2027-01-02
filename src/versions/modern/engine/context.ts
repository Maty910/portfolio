import { createContext, useContext } from "react";
import type { EngineCore } from "./core";
import type { RuntimeStore } from "./runtime";

export interface EngineContextValue {
  readonly core: EngineCore | null;
  readonly store: RuntimeStore;
  readonly reducedMotion: boolean;
}

export const EngineContext = createContext<EngineContextValue | null>(null);

export function useEngineContext(): EngineContextValue {
  const ctx = useContext(EngineContext);
  if (!ctx) throw new Error("EngineProvider is missing");
  return ctx;
}
