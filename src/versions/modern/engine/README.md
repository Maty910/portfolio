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

### Syncing HTML with the lanes

Pin labels by **sharing the geometry**, not by reading the GPU: export a `xxxGeometry(vp)` and
`xxxAnchors(vp)` from the layout file and position labels from them. Drive reveals from one CSS custom
property: the engine's smoothed progress is written once per frame with `useFrame` and read in CSS:

```css
.node {
  opacity: clamp(0, calc((var(--t) - var(--at)) * 16), 1);
}
```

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
- Canvas 2D fallback: redraws only when the scene changed, at most 30 fps, no filters, batched strokes.
- Debug: `?debug=perf` shows a p50/p90/p99 readout (separate 1 kB chunk, only fetched with the flag).
  `?gl=0` forces the Canvas 2D fallback. `?intro=0` skips the intro.
