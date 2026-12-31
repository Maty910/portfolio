import { useEffect, useState, type ReactNode } from "react";
import { EngineContext } from "./context";
import { createEngineCore, type EngineCore } from "./core";
import { createRuntimeStore, shouldPlayIntro } from "./runtime";

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function EngineProvider({ children }: { children: ReactNode }) {
  const [reducedMotion] = useState(prefersReducedMotion);
  const [store] = useState(() =>
    createRuntimeStore({
      gl: "pending",
      intro: shouldPlayIntro(prefersReducedMotion()) ? "pending" : "off",
    })
  );
  const [core, setCore] = useState<EngineCore | null>(null);

  useEffect(() => {
    const created = createEngineCore({ reducedMotion });
    setCore(created);
    return () => {
      created.destroy();
      setCore(null);
    };
  }, [reducedMotion]);

  // Never block content: if the engine has not taken over shortly, reveal the DOM anyway.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const { intro } = store.get();
      if (intro === "pending") store.set({ intro: "done" });
    }, 1600);
    return () => window.clearTimeout(id);
  }, [store]);

  return (
    <EngineContext.Provider value={{ core, store, reducedMotion }}>
      {children}
    </EngineContext.Provider>
  );
}
