import { Component, type ErrorInfo, type ReactNode } from "react";
import { claimReload } from "./chunkReload";

export interface ChunkBoundaryProps {
  readonly children: ReactNode;
  /** Shown when the lazy content could not load (and no reload is attempted). */
  readonly fallback: ReactNode;
  /**
   * Reload the page once when a chunk fails. After a deploy the old hashed chunks are gone and a
   * page opened before it can only recover with the new HTML. Off for sections below the fold,
   * where a reload would throw the reader back to the top: they keep their placeholder instead.
   */
  readonly reloadOnce?: boolean;
}

interface State {
  readonly failed: boolean;
}

/**
 * Catches a `React.lazy` chunk that failed to load (404 after a deploy, a network blip) so the page
 * already on screen does not unmount into a blank one.
 */
export class ChunkBoundary extends Component<ChunkBoundaryProps, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error("A lazy chunk failed to load", error, info.componentStack);
    if (!this.props.reloadOnce) return;
    let storage: Storage;
    try {
      storage = window.sessionStorage; // the getter itself throws when storage is blocked
    } catch {
      return;
    }
    if (claimReload(storage, Date.now())) window.location.reload();
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
