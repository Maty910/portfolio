/**
 * Adaptive quality. Pure decisions only: the renderer feeds frame-time samples in and applies
 * the returned tier. We degrade quickly and never flap back up once we had to degrade.
 */

export type Tier = 0 | 1 | 2;

export interface TierConfig {
  /** Thread count (instances). */
  readonly threads: number;
  /** Segments per thread. */
  readonly segments: number;
  /** Multiplier applied to the capped devicePixelRatio. */
  readonly dprScale: number;
}

export const TIERS: Readonly<Record<Tier, TierConfig>> = {
  0: { threads: 48, segments: 80, dprScale: 0.7 },
  1: { threads: 72, segments: 120, dprScale: 0.85 },
  2: { threads: 96, segments: 160, dprScale: 1 },
};

export interface DeviceHints {
  readonly mobile: boolean;
  readonly cores: number;
  /** navigator.deviceMemory in GB when known. */
  readonly memory?: number;
  readonly saveData?: boolean;
}

export function initialTier(hints: DeviceHints): Tier {
  if (hints.saveData) return 0;
  if (hints.mobile)
    return hints.cores <= 4 || (hints.memory !== undefined && hints.memory <= 3) ? 0 : 1;
  if (hints.cores <= 4 || (hints.memory !== undefined && hints.memory <= 4)) return 1;
  return 2;
}

/** Desktop <= 1.75, mobile <= 1.25, then scaled by the tier. */
export function effectiveDpr(deviceDpr: number, mobile: boolean, tier: Tier): number {
  const cap = mobile ? 1.25 : 1.75;
  return Math.max(0.75, Math.min(deviceDpr, cap) * TIERS[tier].dprScale);
}

export interface QualityState {
  readonly tier: Tier;
  /** Consecutive windows slower than the budget. */
  readonly slow: number;
  readonly fast: number;
  /** Once we downgraded, never upgrade again (prevents flapping). */
  readonly locked: boolean;
}

export const initialQualityState = (tier: Tier): QualityState => ({
  tier,
  slow: 0,
  fast: 0,
  locked: false,
});

/** > 21 ms median = under ~48 fps. */
export const SLOW_MS = 21;
/** < 11.5 ms median = comfortably above 60 fps. */
export const FAST_MS = 11.5;
const SLOW_WINDOWS = 2;
const FAST_WINDOWS = 6;

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Feed one window's median frame time (ms). Returns the next state. */
export function decideTier(state: QualityState, medianMs: number): QualityState {
  if (medianMs > SLOW_MS) {
    const slow = state.slow + 1;
    if (slow >= SLOW_WINDOWS && state.tier > 0) {
      return { tier: (state.tier - 1) as Tier, slow: 0, fast: 0, locked: true };
    }
    return { ...state, slow, fast: 0 };
  }
  if (medianMs < FAST_MS && !state.locked) {
    const fast = state.fast + 1;
    if (fast >= FAST_WINDOWS && state.tier < 2) {
      return { tier: (state.tier + 1) as Tier, slow: 0, fast: 0, locked: false };
    }
    return { ...state, slow: 0, fast };
  }
  return { ...state, slow: 0, fast: 0 };
}
