# Threads engine

One fixed canvas behind the page draws **one continuous field of luminous threads**. Every section is a
new _configuration_ of those same threads. Sections never touch WebGL: they register a **layout**.

```
src/versions/modern/engine
  core.ts            frame loop, scroll/pointer smoothing, section registry (React-free)
  scene.ts           scroll -> { from, to, blend, tFrom, tTo }  (pure)
  threads/skeleton.ts  the Skeleton contract + CPU mirror of the shader math
  threads/spring.ts  string simulation for pluck (CPU, 96 x 32 nodes)
  layouts/*.ts       one pure layout per section: (t, viewport) -> Skeleton
  gl/                WebGL2 renderer (own chunk, loaded after first paint)
  canvas2d.ts        no-WebGL2 fallback (same layouts, cheap)
  quality.ts         adaptive tier decisions (pure)
  hooks.ts / EngineProvider.tsx / ThreadsStage.tsx   React glue
```

## The section registry contract

A section = **an id, a DOM anchor, a layout**. That is all.

```tsx
import { useThreadSection } from "../../engine/hooks";
import { projectsLayout } from "../../engine/layouts";

function Projects() {
  const ref = useThreadSection({ id: "projects", layout: projectsLayout, progress: "enter" });
  return (
    <section id="projects" ref={ref}>
      …
    </section>
  );
}
```

- `id`: unique; same as the nav anchor.
- anchor element (`ref`): its box defines the scroll range. The engine caches `top/height` and only
  re-measures on resize / `ResizeObserver` / fonts ready, never per frame.
- `layout: (t, vp) => Skeleton`, pure. `t` is the section's own progress (0..1), `vp` is `{ w, h }` in css px.
- `progress`:
  - `"pinned"` (default): `t` scrubs 0→1 across `height - viewportHeight`. Make the section tall and put a
    `position: sticky; height: 100dvh` stage inside (see `HowIWork`). Native scroll, no scroll-jacking.
  - `"enter"`: `t` 0→1 while the section travels from one viewport below up to the viewport top.
  - `"exit"`: `t` 0→1 while the section scrolls out (used by the hero).
  - `"track"` (enter-aware): `t` is **negative** during the first-viewport entrance (−1 when the
    section is one viewport below, 0 when its top reaches the viewport top), then 0→1 over the
    section's own scroll (`height − viewport` when taller than the viewport, else its height). Use it
    when threads must line up with moving content while morphing in from the previous layout:
    `t < 0` means "my top is `−t` viewports below the viewport top", so e.g. offset your lanes'
    `y` by `−t * vp.h`. Only layouts registered with `"track"` ever receive `t < 0`; check for it
    explicitly, everything else keeps `t ∈ [0, 1]`.

The engine blends layout _k_ into layout _k+1_ while _k+1_ enters, then runs _k+1_'s own `t`. You get
the morph for free; every layout only has to be good on its own.

### Skeleton (what a layout returns)

```ts
interface Skeleton {
  lanes: Lane[]; // 1..8 ribbons; slot ranges partition [0,1)
  fx: { intensity; front; pulses; braid; pluck }; // all 0..1
  highlights: [Highlight, Highlight]; // vertical bands (claims band, review gate)
}
interface Lane {
  slotStart;
  slotEnd;
  knots: Knot[32];
} // Knot = { x, y, hw, glow } in viewport px
```

A **lane is a ribbon**: a centerline of 32 knots (Catmull-Rom) and a half-width `hw`. The GPU spreads the
threads that belong to the lane (`slotStart..slotEnd` of the thread population) across `[-hw, +hw]`. A
lane owning all threads with a huge `hw` is a full-screen field; one owning a fifth of the threads with
`hw: 16` is a thin cable. Use `buildLane(a, b, u => ({ x, y, hw, glow }))` and `slotRanges(n)`.

Rules for layout authors:

1. Pure and cheap: it runs on every scroll frame for two sections. No DOM, no allocation beyond the knots.
2. Keep `x,y` in viewport px so HTML labels can be placed from the same constants (see `howAnchors`).
3. Lower `fx.intensity` (0.5-0.7) under dense text. Raise `fx.pluck` where the pointer should play the
   threads (hero 1, stubs 0.6-0.9, how-i-work 0.35).
4. `front` < 1 renders the unbuilt part of the threads as a dim scaffold with a bright head: scrub it
   with `t` to "draw" a path as the user scrolls.
5. Add a test next to the layout (`layouts.test.ts` runs every registered layout through the contract).

### Lane look: `tone` and `opacity` (optional)

```ts
buildLane(a, b, at, { tone: TONES.ember, opacity: 0.6 });
// or on a hand-built lane: { slotStart, slotEnd, knots, tone, opacity }
```

- `tone` (0..1) tints the lane across the brand palette: `TONES.violet` 0, `TONES.indigo` 1/3,
  `TONES.cream` 2/3, `TONES.ember` 1 (ember keeps its meaning: _checkpoint_; use it sparingly). Values
  in between blend. Absent = the default, each thread its own violet→indigo mix. Between two layouts
  the tone blends along the same morph wave as positions.
- `opacity` (0..1, default 1) scales the **whole** lane in both renderers: threads, halo, pulses,
  lit head, bands (claims / gate) and the intro weave. `0` truly hides it: the GL vertex shader
  discards every vertex (no fill cost) and Canvas 2D skips the threads, so `glow: 0` tricks and stray
  band light are no longer needed.
- Transport: `tone` / `opacity` ride in the previously unused `uMeta.z / .w` of the lane's meta row
  (`gl/pack.ts`, tone `-1` = default). Canvas 2D groups threads by (tone, opacity); the default field
  is still two groups.

`detail` (optional, Canvas 2D only) is the number of strokes per thread (default 1). A lane that
sets it also has its knot `glow` honoured by the fallback, which otherwise ignores glow. The hero
uses it so that its shape and text shading read with the fallback's few threads. Those lanes
are also sampled twice as finely there, so long curves and glow steps do not read as blocks.

`smooth` (optional) samples a lane more finely in both renderers, for tight curves such as the
project loops around the orbs, which would otherwise read as polygons.

### Live layout inputs: `revision()` (optional)

A layout is a pure function of `(t, viewport)`, and renderers cache its skeleton until `t`, the
viewport or the scene changes. If a layout also depends on something that changes outside scroll
(e.g. a "copy email" tension), attach a `revision` to it. Renderers (WebGL **and** Canvas 2D) fold it
into their cache key and rebuild the skeleton whenever it changes:

```ts
let tension = 0;
export const contactLayout: ThreadLayout = Object.assign(
  (t: number, vp: Viewport): Skeleton => buildContact(t, vp, tension),
  { revision: () => tension }
);
// when the input changes: update it, then ask for a frame
core.wake();
```

`revision()` must be cheap and monotonic-ish (any change of value invalidates); layouts without it
behave exactly as before (`layoutRevision(layout)` is 0).

### Time-based, non-scroll animations: `invalidate()`

Renderers only rebuild a skeleton when scroll, the viewport or a layout's `revision()` changed, and
the frame loop sleeps when nothing moves. For tweens that are not driven by scroll (a wind gust, a
fork opening over 600 ms) call `invalidate` instead of re-registering the layout:

```tsx
const invalidate = useInvalidate(); // stable; no-op before the engine exists
invalidate({ forMs: 600 }); // rebuild every frame for 600 ms, loop kept alive, then back to sleep
invalidate(); // a single rebuilt frame (e.g. a discrete state change)
```

`core.invalidate(options?)` is the same on the core (`EngineCore`). It bumps `FrameInfo.epoch`, which
both renderers fold into their cache key; repeated calls only extend the window, so calling it from
an event handler or every frame is fine. Use `revision()` when the input is a value you can read
(rebuild exactly when it changes); use `invalidate({ forMs })` when "time passing" is the input. Your
layout still has to read its own clock (e.g. a module-level `performance.now()` based tween value).

### Syncing HTML with the lanes

Pin labels by **sharing the geometry**, not by reading the GPU: export a `xxxGeometry(vp)` and
`xxxAnchors(vp)` from the layout file and position labels from them. Drive reveals from one CSS custom
property: the engine's smoothed progress is written once per frame with `useFrame` and read in CSS:

```css
.node {
  opacity: clamp(0, calc((var(--t) - var(--at)) * 16), 1);
}
```

### Section metrics, active section, anchors

- `FrameInfo.metrics` is the cached document-space geometry of `FrameInfo.sections` (`id`, `top`,
  `height`, `progress`), measured on resize / `ResizeObserver` / fonts, never per frame.
- `activeSectionIndex(metrics, scrollY, vh)` (`scene.ts`) is the section the reader is _in_: the last
  one whose top is above a probe line 40 % down the viewport. The nav uses it, so short sections are
  current as soon as their heading is comfortably on screen (the scene blend is for threads, not for
  "where am I").
- Anchor jumps land **exactly on the section top** (so `"enter"` progress is 1 and the threads are in
  that section's configuration). Give every section at least `var(--nav-h) + var(--s-5)` of top
  padding so its heading never sits under the fixed nav.
- Pinned sections that place labels over lanes should budget their vertical space (nav, title, label
  rows) from one geometry function shared with the layout. See `howGeometry` / `howAnchors`: labels
  have reserved slots, so they cannot collide with the nav, the title, each other or a thread at any
  viewport; `howIWork.test.ts` checks it over a grid of viewports.
- Ribbons crease where the centerline bends tighter than their own half-width. Keep `hw` small
  where a lane curves hard (the hero scales it with the spiral's radius; `hero.test.ts` checks it).

## Lazy sections (registering after mount)

Sections may be `React.lazy`-loaded below the fold. The registry is order-independent (sorted by
measured `top`) and tolerant of late registration:

- `register` / unregister only mark the registry dirty; it is re-measured **once, at the start of the
  next frame**, so several sections mounting in one commit cost one measurement and no forced layout,
  and the first frame that draws them already knows their geometry.
- After a registry change the scene blend **eases** (about 0.5 s, τ 120 ms) from what was on screen
  to the new target, so a section that appears right below the viewport morphs in instead of popping.
- Give the Suspense fallback the section's anchor: an element with the **same `id`** and a
  `min-height` close to the real section (and the section's top padding), so nav anchors resolve,
  scroll position does not jump when the real section replaces it, and lower sections keep their
  place. The placeholder itself is not registered, so it contributes no layout until the real
  section mounts.
- The section's own `ResizeObserver` keeps later geometry (images, fonts) in sync.

## Window events

| Constant             | Effect                                                                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SKIP_INTRO_EVENT`   | Fast-forwards a running intro (any key / click / real scroll does the same).                                                                                            |
| `REPLAY_INTRO_EVENT` | Re-weaves the hero name (e.g. from a "back to top" link). Waits up to 1.6 s for the scroll to reach the top; ignored with reduced motion and in the Canvas 2D fallback. |

Both live in `engine/events.ts`; dispatch with `window.dispatchEvent(new Event(NAME))`.

## Frame loop & performance rules

- One rAF loop (`core.ts`). It runs only while something moves; scroll/pointer/resize wake it. It pauses
  when the tab is hidden.
- Scroll is read **once per frame** from `window.scrollY` (passive listener only schedules the frame).
  No `getBoundingClientRect` in the loop. No React state updates per frame: use `useFrame` + refs / CSS vars.
- WebGL2: one instanced draw, no vertex buffers; everything is in the vertex shader driven by uniforms.
  CPU work per frame: two layouts (32 knots × lanes) and, only while a finger is down or strings still
  ring, the string simulation.
- Adaptive tier (`quality.ts`): median frame time over 45-frame windows; 2 slow windows → lower thread
  count/segments/DPR; never upgrades again after a downgrade. Idle (nothing moving 2.5 s) → 30 fps.
- Canvas 2D fallback: redraws only when the scene changed, at most 30 fps, no filters. Threads are
  written into a pixel buffer by `threadRaster.ts` and put with one `putImageData`: without a GPU,
  `ctx.stroke()` costs ~20 ms for the vertical threads of the Projects spool (~3 ms horizontal); the
  buffer costs the same in any direction and matches the additive strokes pixel for pixel on average.
  Pluck works here too (same string field, one string per drawn thread, plucked strings re-stroked in
  cream); a resting mouse costs nothing, only a moving pointer or a finger wakes the simulation.
- Intro: starts right after the first paint (the WebGL chunk is fetched in parallel), waits at most
  350 ms for the display font, is skipped by any key / pointer / wheel / scroll away from the top,
  plays once per session (also when skipped), and has a 2.6 s hard failsafe so a stalled GPU never
  holds the hero back.
- Debug: `?debug=perf` shows a p50/p90/p99 readout (separate 1 kB chunk, only fetched with the flag).
  `?gl=0` forces the Canvas 2D fallback. `?intro=0` skips the intro.
