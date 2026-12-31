/**
 * "Tuning": the physics of one skill string. Pure and frame-rate independent (everything is a
 * function of elapsed time, not of how many frames it took), so it is tested without a DOM.
 *
 * A plucked string rings at its own pitch and decays as exp(-t / 0.6). The word hanging on it
 * gets thicker with the rectified displacement. A string that a course fed also eases toward a
 * static weight, which is what reduced motion shows with no ringing at all.
 */

/** Amplitude decay time constant, seconds. */
export const DECAY_TAU = 0.6;
/** Static weight of a word whose string was fed by the active education row (0..1). */
export const FED_WEIGHT = 0.85;
/** Seconds for the fed weight to ease in/out. */
const FED_TAU = 0.14;
/** Below this envelope the string is considered at rest. */
const REST = 0.004;

export interface StringState {
  /** Radians per second. */
  readonly omega: number;
  /** Amplitude at the last pluck (0..1). 0 = at rest. */
  amp: number;
  /** Seconds since the last pluck. */
  age: number;
  /** +1 pulled to the right, -1 to the left. */
  dir: 1 | -1;
  /** Strum: a pluck that has not happened yet. */
  pendingAmp: number;
  pendingDir: 1 | -1;
  delay: number;
  /** Eased static weight and where it is heading. */
  fed: number;
  fedTarget: number;
}

export const makeString = (omega: number): StringState => ({
  omega,
  amp: 0,
  age: 0,
  dir: 1,
  pendingAmp: 0,
  pendingDir: 1,
  delay: 0,
  fed: 0,
  fedTarget: 0,
});

/** Visible pitch of the string for a skill: ascends down a column, detuned per category. */
export function omegaFor(categoryIndex: number, indexInCategory: number): number {
  const hz = Math.min(9, 4.4 + categoryIndex * 0.45 + indexInCategory * 0.32);
  return 2 * Math.PI * hz;
}

/** A hand brushing over the string pulls it harder the faster it moves. */
export const pluckAmplitude = (speedPxPerSecond: number): number =>
  Math.min(1, 0.45 + Math.max(0, speedPxPerSecond) / 2500);

/** Current amplitude envelope, 0..1. */
export const envelope = (s: StringState): number =>
  s.amp === 0 ? 0 : s.amp * Math.exp(-s.age / DECAY_TAU);

/** Signed displacement, -1..1 (the string bows to one side and back through the rest line). */
export function displacement(s: StringState): number {
  if (s.amp === 0) return 0;
  return s.dir * envelope(s) * Math.cos(s.omega * s.age);
}

/** Weight of the word, 0..1: whichever is larger, the ringing or the fed weight. */
export const weightOf = (s: StringState): number =>
  Math.min(1, Math.max(Math.abs(displacement(s)), s.fed));

export const isAtRest = (s: StringState): boolean =>
  s.amp === 0 && s.pendingAmp === 0 && s.fed === s.fedTarget;

function ringNow(s: StringState, amp: number, dir: 1 | -1): void {
  s.amp = Math.min(1, envelope(s) + amp);
  s.age = 0;
  s.dir = dir;
}

/** Pulls the string. With `delay` > 0 it is a strum: the string rings on until its turn. */
export function pluck(s: StringState, amp: number, dir: 1 | -1, delay = 0): void {
  if (delay > 0) {
    s.pendingAmp = Math.min(1, amp);
    s.pendingDir = dir;
    s.delay = delay;
    return;
  }
  ringNow(s, Math.min(1, amp), dir);
}

export function setFed(s: StringState, fed: boolean): void {
  s.fedTarget = fed ? FED_WEIGHT : 0;
}

export function advance(s: StringState, dt: number): void {
  if (s.amp > 0) s.age += dt;
  if (s.pendingAmp > 0) {
    s.delay -= dt;
    if (s.delay <= 0) {
      const carry = -s.delay;
      ringNow(s, s.pendingAmp, s.pendingDir);
      s.age = carry;
      s.pendingAmp = 0;
      s.delay = 0;
    }
  }
  if (s.amp > 0 && envelope(s) < REST) s.amp = 0;

  if (s.fed !== s.fedTarget) {
    s.fed += (s.fedTarget - s.fed) * (1 - Math.exp(-dt / FED_TAU));
    if (Math.abs(s.fedTarget - s.fed) < REST) s.fed = s.fedTarget;
  }
}
