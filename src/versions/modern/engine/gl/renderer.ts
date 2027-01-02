import type { EngineCore, FrameInfo } from "../core";
import { hash01, lerp, smoothstep } from "../math";
import {
  decideTier,
  effectiveDpr,
  initialQualityState,
  initialTier,
  median,
  TIERS,
  type QualityState,
  type Tier,
} from "../quality";
import {
  evalThread,
  layoutRevision,
  morphAmount,
  type Skeleton,
  type ThreadLayout,
  type ThreadPoint,
} from "../threads/skeleton";
import { StringField, type Finger, type FingerGeometry } from "../threads/spring";
import { INTRO_DONE, INTRO_DURATION, INTRO_HANDOFF_AT, SKIP_SPEED, introAt } from "./intro";
import {
  LAYOUT_TEX_HEIGHT,
  LAYOUT_TEX_WIDTH,
  blendHighlight,
  createLayoutBuffer,
  packSkeleton,
} from "./pack";
import { FRAGMENT, VERTEX } from "./shaders";
import { rasterizeMask, type MaskLine } from "./textMask";

/** Max strings simulated (and rows of the string texture). Thread slots index into it. */
const STRINGS = 96;
const NODES = 32;

/** Segment multiplier while a skeleton has tight curves (whole: 80 / 120 / 160 stay even). */
const SMOOTH_SEGMENTS = 1.5;

/** #0b0914-ish: oklch(0.13 0.02 290) in linear-ish sRGB. */
const BG: readonly [number, number, number] = [0.028, 0.024, 0.057];
const SIM_SLEEP_ENERGY = 0.4;

export interface MountOptions {
  readonly core: EngineCore;
  readonly canvas: HTMLCanvasElement;
  /** Play the intro (first visit of the session). */
  readonly intro: boolean;
  /** Reads the DOM lines of the name for the weave mask. */
  readonly getMaskLines?: () => MaskLine[];
  readonly onHandoff: () => void;
  readonly onIntroDone: () => void;
  readonly onFallback: () => void;
  readonly onTier?: (tier: Tier) => void;
}

export interface ThreadsHandle {
  skipIntro(): void;
  /** Plays the intro again (the hero name is re-woven). No-op while an intro is already running. */
  replayIntro(): void;
  getTier(): Tier;
  destroy(): void;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    return null;
  }
  return program;
}

function makeTexture(gl: WebGL2RenderingContext, filter: number): WebGLTexture | null {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

const UNIFORMS = [
  "uLayout",
  "uString",
  "uText",
  "uMeta",
  "uFx",
  "uBlend",
  "uRes",
  "uTime",
  "uPhase",
  "uThreads",
  "uSegments",
  "uPluck",
  "uLife",
  "uIntro",
  "uHi0",
  "uHi1",
  "uHiAxis",
] as const;
type UniformName = (typeof UNIFORMS)[number];

export function mountThreads(options: MountOptions): ThreadsHandle | null {
  const { core, canvas } = options;
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: "default",
  });
  if (!gl) return null;
  const program = createProgram(gl);
  if (!program) return null;

  const loc = {} as Record<UniformName, WebGLUniformLocation | null>;
  for (const name of UNIFORMS) loc[name] = gl.getUniformLocation(program, name);

  const vao = gl.createVertexArray();
  const layoutTex = makeTexture(gl, gl.NEAREST);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA32F,
    LAYOUT_TEX_WIDTH,
    LAYOUT_TEX_HEIGHT,
    0,
    gl.RGBA,
    gl.FLOAT,
    null
  );
  const stringTex = makeTexture(gl, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, NODES, STRINGS, 0, gl.RG, gl.FLOAT, null);
  let textTex: WebGLTexture | null = makeTexture(gl, gl.LINEAR);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 0, 255])
  );

  const mobile = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  let quality: QualityState = initialQualityState(
    initialTier({
      mobile,
      cores: navigator.hardwareConcurrency || 4,
      memory: nav.deviceMemory,
      saveData: nav.connection?.saveData === true,
    })
  );

  const layoutBuffer = createLayoutBuffer();
  const meta = new Float32Array(16 * 4);
  const fxBuffer = new Float32Array(8);
  const sim = new StringField({ strings: STRINGS, nodes: NODES });
  const stringBuffer = new Float32Array(STRINGS * NODES * 2);
  const restX = new Float32Array(STRINGS * NODES);
  const restY = new Float32Array(STRINGS * NODES);
  const geometry: FingerGeometry = {
    restX: (i, j) => restX[i * NODES + j],
    restY: (i, j) => restY[i * NODES + j],
    radius: mobile ? 90 : 70,
  };
  const finger: { -readonly [K in keyof Finger]: Finger[K] } = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    active: false,
  };

  let destroyed = false;
  let skeletonKey = "";
  let skA: Skeleton | null = null;
  let skB: Skeleton | null = null;
  let layoutA: ThreadLayout | null = null;
  let layoutB: ThreadLayout | null = null;
  let phase = 0;
  let introTime = 0;
  let skipping = false;
  let handoffFired = !options.intro;
  let introDone = !options.intro;
  let simAwake = false;
  let frames = 0;
  let idleFor = 0;
  let throttleTick = 0;
  const samples: number[] = [];
  let lastW = 0;
  let lastH = 0;
  let lastDpr = 0;
  const tmpA: ThreadPoint = { x: 0, y: 0 };
  const tmpB: ThreadPoint = { x: 0, y: 0 };

  const resize = (w: number, h: number): void => {
    const dpr = effectiveDpr(window.devicePixelRatio || 1, mobile, quality.tier);
    if (w === lastW && h === lastH && dpr === lastDpr) return;
    lastW = w;
    lastH = h;
    lastDpr = dpr;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const buildMask = (force = false): void => {
    if ((!options.intro && !force) || !options.getMaskLines || !textTex) return;
    const lines = options.getMaskLines();
    const source = rasterizeMask(lines, window.innerWidth, window.innerHeight);
    if (!source) return;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, textTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  };
  buildMask();

  const releaseMask = (): void => {
    if (textTex) {
      gl.deleteTexture(textTex);
      textTex = makeTexture(gl, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(4)
      );
    }
  };

  const fireHandoff = (): void => {
    if (handoffFired) return;
    handoffFired = true;
    options.onHandoff();
  };
  const fireDone = (): void => {
    if (introDone) return;
    introDone = true;
    fireHandoff();
    releaseMask();
    options.onIntroDone();
  };

  // First frame of the pipeline must not be dark if the intro is off.
  if (!options.intro) {
    queueMicrotask(() => {
      options.onHandoff();
      options.onIntroDone();
    });
  }

  const updateSim = (f: FrameInfo, blend: number): number => {
    const p = f.pointer;
    finger.x = p.x;
    finger.y = p.y;
    finger.vx = p.vx;
    finger.vy = p.vy;
    finger.active = p.active && !f.reduced && (skA?.fx.pluck ?? 0) + (skB?.fx.pluck ?? 0) > 0.05;
    if (!finger.active && !simAwake) return 0;

    if (finger.active && skA && skB) {
      // Rest positions of every string (the pointer can only touch the ones near it).
      for (let i = 0; i < STRINGS; i += 1) {
        const slot = (i + 0.5) / STRINGS;
        const jit = hash01(slot * 311.7);
        for (let j = 0; j < NODES; j += 1) {
          const u = j / (NODES - 1);
          const k = i * NODES + j;
          evalThread(skA, slot, u, tmpA);
          evalThread(skB, slot, u, tmpB);
          const m = morphAmount(blend, u, jit);
          restX[k] = lerp(tmpA.x, tmpB.x, m);
          restY[k] = lerp(tmpA.y, tmpB.y, m);
        }
      }
    }

    const energy = sim.step(f.dt, finger.active ? finger : null, finger.active ? geometry : null);
    simAwake = finger.active || energy > SIM_SLEEP_ENERGY;
    if (!simAwake) sim.reset();

    for (let k = 0; k < STRINGS * NODES; k += 1) {
      stringBuffer[k * 2] = sim.y[k];
      stringBuffer[k * 2 + 1] = Math.abs(sim.v[k]);
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, stringTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODES, STRINGS, gl.RG, gl.FLOAT, stringBuffer);
    return energy;
  };

  const frame = (f: FrameInfo): boolean => {
    if (destroyed) return false;
    const { scene, sections, viewport } = f;
    if (sections.length === 0) return true;

    // --- Skeletons (only rebuilt when their inputs changed) ---
    const secA = sections[scene.from];
    const secB = sections[scene.to];
    const key = `${scene.from}:${scene.to}:${scene.tFrom.toFixed(4)}:${scene.tTo.toFixed(4)}:${viewport.w}x${viewport.h}:${layoutRevision(secA.layout)}:${layoutRevision(secB.layout)}:${f.epoch}`;
    if (key !== skeletonKey || secA.layout !== layoutA || secB.layout !== layoutB) {
      skeletonKey = key;
      layoutA = secA.layout;
      layoutB = secB.layout;
      skA = layoutA(scene.tFrom, viewport);
      skB = scene.from === scene.to ? skA : layoutB(scene.tTo, viewport);
      packSkeleton(skA, 0, layoutBuffer, meta);
      packSkeleton(skB, 1, layoutBuffer, meta);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, layoutTex);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        LAYOUT_TEX_WIDTH,
        LAYOUT_TEX_HEIGHT,
        gl.RGBA,
        gl.FLOAT,
        layoutBuffer
      );
    }
    if (!skA || !skB) return true;

    // --- Intro clock ---
    if (!introDone) {
      introTime += f.dt * (skipping ? SKIP_SPEED : 1);
      if (introTime >= INTRO_HANDOFF_AT) fireHandoff();
      if (introTime >= INTRO_DURATION) fireDone();
    }
    const intro = introDone ? INTRO_DONE : introAt(introTime);

    // --- Pluck simulation ---
    const blendEased = smoothstep(0, 1, scene.blend);
    updateSim(f, scene.blend);
    const pluck = lerp(skA.fx.pluck, skB.fx.pluck, blendEased);

    // --- Pulse clock speeds up with scroll velocity ---
    phase += f.dt * (1 + Math.abs(f.velocity) * 3.5) * (f.reduced ? 0 : 1);
    const time = f.reduced ? 2.0 : f.time;
    if (f.reduced) phase = 0.35;

    // --- Idle throttle: a calm field only needs 30 fps ---
    const active = Math.abs(f.velocity) > 0.004 || simAwake || !introDone;
    idleFor = active ? 0 : idleFor + f.dt;
    const throttled = !f.reduced && idleFor > 2.5;
    throttleTick += 1;
    if (throttled && throttleTick % 2 === 1) return true;

    // --- Quality sampling (only unthrottled frames count) ---
    frames += 1;
    if (!throttled && frames > 40) {
      samples.push(f.dt * 1000);
      if (samples.length >= 45) {
        const next = decideTier(quality, median(samples));
        samples.length = 0;
        if (next.tier !== quality.tier) {
          quality = next;
          lastDpr = 0;
          options.onTier?.(next.tier);
        } else {
          quality = next;
        }
      }
    }

    resize(viewport.w, viewport.h);
    const tier = TIERS[quality.tier];
    // Tight curves (`Lane.smooth`) need shorter segments than the straight runs of a thread.
    const tight = [skA, skB].some((sk) => sk.lanes.some((lane) => lane.smooth));
    const segments = tight ? tier.segments * SMOOTH_SEGMENTS : tier.segments;

    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.clearColor(BG[0], BG[1], BG[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, layoutTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, stringTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, textTex);
    gl.uniform1i(loc.uLayout, 0);
    gl.uniform1i(loc.uString, 1);
    gl.uniform1i(loc.uText, 2);

    gl.uniform4fv(loc.uMeta, meta);
    const fa = skA.fx;
    const fb = skB.fx;
    fxBuffer.set([
      fa.intensity,
      fa.front,
      fa.pulses,
      fa.braid,
      fb.intensity,
      fb.front,
      fb.pulses,
      fb.braid,
    ]);
    gl.uniform4fv(loc.uFx, fxBuffer);
    gl.uniform1f(loc.uBlend, scene.blend);
    gl.uniform2f(loc.uRes, viewport.w, viewport.h);
    gl.uniform1f(loc.uTime, time);
    gl.uniform1f(loc.uPhase, phase);
    gl.uniform1f(loc.uThreads, tier.threads);
    gl.uniform1f(loc.uSegments, segments);
    gl.uniform1f(loc.uPluck, pluck);
    gl.uniform1f(loc.uLife, f.reduced ? 0 : 1);
    gl.uniform4f(loc.uIntro, intro.spread, intro.front, intro.weave, intro.glyph);
    const h0 = blendHighlight(skA.highlights[0], skB.highlights[0], blendEased);
    const h1 = blendHighlight(skA.highlights[1], skB.highlights[1], blendEased);
    gl.uniform4f(loc.uHi0, h0.x, h0.hw, h0.strength, h0.hue);
    gl.uniform4f(loc.uHi1, h1.x, h1.hw, h1.strength, h1.hue);
    gl.uniform2f(loc.uHiAxis, h0.axis === "y" ? 1 : 0, h1.axis === "y" ? 1 : 0);

    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (segments + 1) * 2, tier.threads);
    // Ambient motion (wander, pulses) is always alive unless reduced motion is on.
    return !f.reduced || !introDone;
  };

  const onLost = (event: Event): void => {
    event.preventDefault();
    destroyed = true;
    options.onFallback();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const unsubscribe = core.subscribe(frame);

  return {
    skipIntro() {
      if (!introDone) skipping = true;
    },
    replayIntro() {
      if (destroyed || !introDone || !options.getMaskLines) return;
      introTime = 0;
      skipping = false;
      introDone = false;
      handoffFired = false;
      buildMask(true);
      core.wake();
    },
    getTier: () => quality.tier,
    destroy() {
      destroyed = true;
      unsubscribe();
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteProgram(program);
      gl.deleteTexture(layoutTex);
      gl.deleteTexture(stringTex);
      gl.deleteTexture(textTex);
      gl.deleteVertexArray(vao);
      // No GL buffers exist (attribute-less draw); release the context itself so repeated
      // 2027 <-> 2026 switches do not pile up live WebGL contexts (browsers cap them).
      // The listener is already removed, so this does not trigger the 2D fallback.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
