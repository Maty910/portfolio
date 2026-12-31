/**
 * StringField: M independent strings, P nodes each, simulated as damped 1-D wave equations
 * (fixed ends). The pointer acts as a finger: it drags nearby nodes toward itself and kicks them
 * with its velocity, then the strings ring back when it leaves.
 *
 * CPU cost: M * P nodes * substeps per frame (96 * 32 * 4 ~ 12k updates). The result is uploaded
 * as a small texture; all rendering stays in the vertex shader.
 */

export interface StringFieldOptions {
  readonly strings: number;
  readonly nodes: number;
  /** Wave speed in nodes per second. Fundamental frequency is about speed / (2 * nodes). */
  readonly waveSpeed?: number;
  /** Velocity damping, 1/s. Higher = shorter ring. */
  readonly damping?: number;
  /** Weak pull to rest so strings never drift. */
  readonly restore?: number;
}

export interface Finger {
  /** Position in the same unit as `restY` / node x (px). */
  readonly x: number;
  readonly y: number;
  /** px/s */
  readonly vx: number;
  readonly vy: number;
  readonly active: boolean;
}

export interface FingerGeometry {
  /** Rest y of string `i` at node `j`, in px. */
  readonly restY: (i: number, j: number) => number;
  /** Rest x of string `i` at node `j`, in px. */
  readonly restX: (i: number, j: number) => number;
  /** Influence radius in px. */
  readonly radius: number;
}

const SUBSTEP = 1 / 240;
const MAX_FRAME = 0.05;
/** Maximum displacement in px; keeps a violent flick from folding strings over themselves. */
export const MAX_DISPLACEMENT = 140;

export class StringField {
  readonly strings: number;
  readonly nodes: number;
  /** Displacement per node in px, row-major [string][node]. */
  readonly y: Float32Array;
  /** Node velocity in px/s. */
  readonly v: Float32Array;
  private readonly c2: number;
  private readonly damping: number;
  private readonly restore: number;

  constructor(options: StringFieldOptions) {
    this.strings = options.strings;
    this.nodes = options.nodes;
    const waveSpeed = options.waveSpeed ?? 150;
    this.c2 = waveSpeed * waveSpeed;
    this.damping = options.damping ?? 3.2;
    this.restore = options.restore ?? 30;
    this.y = new Float32Array(this.strings * this.nodes);
    this.v = new Float32Array(this.strings * this.nodes);
    if (waveSpeed * SUBSTEP > 1) {
      throw new RangeError("StringField: wave speed violates the CFL stability bound");
    }
  }

  /** Sum of kinetic and elastic energy (arbitrary units). Drives the idle/sleep decision. */
  energy(): number {
    let e = 0;
    const { y, v, nodes } = this;
    for (let i = 0; i < this.strings; i += 1) {
      const row = i * nodes;
      for (let j = 0; j < nodes; j += 1) {
        const k = row + j;
        e += v[k] * v[k] * 0.0001 + y[k] * y[k];
      }
    }
    return e;
  }

  /** Largest absolute displacement, px. */
  peak(): number {
    let p = 0;
    for (let k = 0; k < this.y.length; k += 1) {
      const a = Math.abs(this.y[k]);
      if (a > p) p = a;
    }
    return p;
  }

  reset(): void {
    this.y.fill(0);
    this.v.fill(0);
  }

  /** Applies a one-off impulse (e.g. a touch tap) around node `j` of string `i`. */
  pluck(i: number, j: number, amount: number, spread = 3): void {
    if (i < 0 || i >= this.strings) return;
    const row = i * this.nodes;
    for (let n = 0; n < this.nodes; n += 1) {
      const d = (n - j) / spread;
      this.v[row + n] += amount * Math.exp(-d * d);
    }
  }

  /**
   * Advances the simulation. `finger` may be null (nothing touching).
   * Returns the energy afterwards (cheap enough to run per frame).
   */
  step(dt: number, finger: Finger | null, geometry: FingerGeometry | null): number {
    let remaining = Math.min(Math.max(dt, 0), MAX_FRAME);
    while (remaining > 0) {
      const h = Math.min(remaining, SUBSTEP);
      this.substep(h, finger, geometry);
      remaining -= h;
    }
    return this.energy();
  }

  private substep(h: number, finger: Finger | null, geometry: FingerGeometry | null): void {
    const { y, v, nodes, c2, damping, restore } = this;
    const last = nodes - 1;
    const pull = finger?.active && geometry ? 1 : 0;
    const speed = finger ? Math.hypot(finger.vx, finger.vy) : 0;
    // Faster fingers grab harder and kick more: pointer velocity matters.
    const stiffness = 900 + Math.min(speed, 2400) * 0.9;
    const radius = geometry?.radius ?? 1;

    for (let i = 0; i < this.strings; i += 1) {
      const row = i * nodes;
      for (let j = 1; j < last; j += 1) {
        const k = row + j;
        let a = c2 * (y[k - 1] - 2 * y[k] + y[k + 1]) - damping * v[k] - restore * y[k];
        if (pull && finger && geometry) {
          const dx = (geometry.restX(i, j) - finger.x) / radius;
          if (dx > -2.5 && dx < 2.5) {
            const rest = geometry.restY(i, j);
            const dy = (finger.y - (rest + y[k])) / radius;
            const wy = Math.exp(-dy * dy * 1.4);
            const w = Math.exp(-dx * dx * 1.6) * wy;
            // Pull the node toward the finger, but only while the finger is close to the string.
            a += stiffness * w * (finger.y - rest - y[k]);
            a += 3 * w * Math.max(-3000, Math.min(3000, finger.vy));
          }
        }
        v[k] += a * h;
      }
      for (let j = 1; j < last; j += 1) {
        const k = row + j;
        let next = y[k] + v[k] * h;
        if (next > MAX_DISPLACEMENT) {
          next = MAX_DISPLACEMENT;
          v[k] *= 0.5;
        } else if (next < -MAX_DISPLACEMENT) {
          next = -MAX_DISPLACEMENT;
          v[k] *= 0.5;
        }
        y[k] = next;
      }
      // Fixed ends.
      y[row] = 0;
      y[row + last] = 0;
      v[row] = 0;
      v[row + last] = 0;
    }
  }
}
