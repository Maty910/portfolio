# 2027 / HILOS — design

## Direction

**One idea: threads.** Threads of execution (one orchestrator, five parallel implementers, one
reviewer), threads you weave, strings you pluck. The site is a single continuous living field of
luminous threads (WebGL2) behind real HTML. Scrolling does not change _sections_, it changes the
_configuration of the same threads_: a vortex of pluckable strings (hero) → one thread that forks into five
cables, crosses a claims band, converges through a review gate and merges into one (How I work) → … The
page reads as one organism. It is the author's real workflow (Odin → Thor ×5 → Heimdall → merge → Saga;
Hemogram claims) made visible, and this very site is the case study.

Mode: **Experience** (a portfolio). The artifact leads from the first viewport; UI recedes.

## Color (OKLCH, dark-first)

| Token          | Value                                           | Role                                                 |
| -------------- | ----------------------------------------------- | ---------------------------------------------------- |
| `--c-ink-0`    | `oklch(0.13 0.02 290)`                          | page (near-black tinted toward violet)               |
| `--c-ink-1/2`  | `oklch(0.17 0.03 290)` / `oklch(0.22 0.04 290)` | raised, hairlines                                    |
| `--c-violet`   | `oklch(0.541 0.247 293)`                        | brand `#7C3AED`: threads, primary action             |
| `--c-indigo`   | `oklch(0.555 0.228 280)`                        | brand `#6353F2`: second thread tone, hover           |
| `--c-lavender` | `oklch(0.78 0.12 290)`                          | tinted secondary accents (verbs, focus)              |
| `--c-cream`    | `oklch(0.98 0.023 98)`                          | brand `#FCF9E8`: text, and the "hot" end of a thread |
| `--c-ember`    | `oklch(0.80 0.15 65)`                           | **the one hot accent**                               |

Why ember: a single warm point in a cold violet field is where the eye lands. It is used **only** for
the Heimdall review gate (and the live "available" dot), so it always means _checkpoint_. Everywhere
else heat is expressed with cream: a plucked/pulsing thread goes violet → cream-white, like a filament.
Text is cream, secondary text is tinted cream (never gray). Contrast ≥ 4.5:1 for body, ≥ 3:1 for large.

## Type

| Role    | Face                                         | Why                                                                                                                   |
| ------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Display | **Anybody** (OFL, wght 100–900, wdth 50–150) | Widest width range of any OFL display variable: giant, characterful caps; the width axis is the kinetic lever. 60 kB. |
| Text    | **Instrument Sans** (OFL, wght 400–700)      | Calm, slightly condensed, readable at small sizes; stays out of the way. 29 kB.                                       |
| Labels  | **Martian Mono** (OFL, wght 100–800)         | Branch names, roles, nav. Wide, distinct, honest "data" voice. 23 kB.                                                 |

Self-hosted woff2, latin subset, `font-display: swap`, metric-adjusted fallbacks (`size-adjust`,
`ascent/descent-override`) so the swap does not move layout. Total 112 kB (budget 120 kB).
Scale is fluid (`clamp`), tokens in `design-system/tokens.css`. The hero name is `--t-name`, capped by
`23svh` so name + role + CTAs always fit one screen. Mono is only for code/data/measurement.

## Motion grammar

| What moves                                   | How                                                                                               | Duration / curve                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Threads (WebGL)                              | vertex shader, uniforms: scroll blend + per-section `t`, time, pointer string sim                 | morph wave travels along the thread (`MORPH_WAVE`), scroll smoothed with τ = 75 ms |
| Intro (≤ 1.5 s, once per session, skippable) | pulse line → fork → weave (threads crossing the name light up) → DOM handoff                      | 0–0.38 s line, 0.34–0.86 s fork, 0.7–1.2 s weave, handoff 1.08 s                   |
| Hero reveal                                  | role, tagline, CTAs, availability, one beat apart                                                 | 640 ms, expo-out, 70 ms stagger                                                    |
| Pluck                                        | CPU wave-equation per string; pointer pulls + kicks by velocity; brightness follows tension       | rings back ~1–2 s, `MAX_DISPLACEMENT` 140 px                                       |
| Scroll scrub (How I work)                    | one CSS var `--t`; every label reads it with `clamp()`; the lit "front" runs along the path       | no triggers, fully reversible                                                      |
| Kinetic titles                               | `transform` only: `scaleX` + `skewX` from smoothed scroll velocity (attack 25 ms, release 175 ms) | compositor-only, ≤ 16 % wider / 7° skew; off for reduced motion                    |
| Press / hover                                | `scale(.97)` on press, bead slides on hover (fine pointers only)                                  | 140–280 ms, expo-out                                                               |

Rules: motion has a _meaning_ (a thread is built, reviewed, merged), exponential ease-out from a
visible default, nothing animates on keyboard actions, never block native scroll, never scroll-jack.
Reduced motion: no intro, no ambient wander/pulses, no pluck, no kinetic skew; the scene snaps to the
nearest section configuration and labels follow the scroll position.

## Per-section plan (later agents: follow this)

All sections register a layout via the contract in `engine/README.md`. Same field, new configuration.
HTML is always the real content (SEO, a11y); the threads are decorative (`aria-hidden`).

- **Hero** (done): **the vortex**. Eight lanes (arms) spiral in from beyond the screen into one hollow
  eye, up and to the right of the name (top third on phones): every thread of execution converging on
  one knot. The ribbons twist (half-width breathes), pulses fall into the eye, glow drops to ~25 % where
  an arm runs behind the text (`heroShade`), and scrolling turns and unwinds it into How I work.
  Pluckable; the name is woven in the intro by the arms that pass behind it. No full-width parallel
  lines. The Canvas 2D fallback draws three strokes per thread and honours the shade (`Lane.detail`).
- **How I work** (done, polished): pinned, scrubbed. Trunk (Odin) → fork into 5 lanes (`p27/*`) with labels → Hemogram
  claims band crossing the lanes → gate (Heimdall, ember) → merge `feat/portfolio-2027` → Saga. Every label has a reserved slot
  (nav → title → lane label → lanes → Hemogram label; Heimdall / Saga stacked in the column right of the
  gate), budgeted from the viewport so nothing collides at any size; short or narrow viewports drop
  secondary lines (lane duty, stats) instead of overlapping. Commit
  count computed at build time (`__P27_COMMITS__`), omitted when git is unavailable. On compact screens the labels
  shrink to names and a caption block narrates the current beat. Portrait phones run the
  same pipeline top to bottom (`howVertical`): five lanes side by side with their names written down them, the claims band
  across, the gate and merge below, Saga at the end, and the lit front travelling down with the scroll.
- **Projects** (done; lazy): the thread becomes a **spool**: each project is a
  knot on one vertical thread; the thread tightens through a giant HTML `<h3>` (display face, width
  60→150 on centring), loops ~540 ms (`cubic-bezier(.2,.8,.2,1)`) around a clip-path-masked thumbnail
  and leaves it fixed. Projects without a screenshot (terminal, agent, contract work) get no box at all:
  a borderless **thread orb** that says what it is (Hemogram a read-only lens with three sources in
  orbit, Pantheon an orchestrator with five agents and a reviewer, odin-voice a ring of speech,
  KipuBankV3 a diamond in a combination dial), wrapped by the thread as a circle. The wind pulls its
  layers together and lights it; motion is transform-only, runs only on screen, and is still with
  reduced motion (`sections/Projects/cover.ts`). Real `<ol>`, native links. Alt: "tapestry of states", columns of threads that
  tighten on hover/focus (width 1→2.5 px, spring k≈180 c≈22) and reveal stack + role + metric.
- **Experience** (done; lazy, `"track"` progress, one tone per job, absent strands hidden with `Lane.opacity`): the timeline **is a braid**: each job
  is a thread of its own tone that enters braided and separates; dates are labels on the thread; scrub
  tied to scroll, no pin > 1 screen; reaching the present merges the threads into one.
- **Education + Skills** (done; lazy): a **loom**. Weft = education
  (horizontal), warp = skills (vertical); intersections glow by level/use. Skills stay a real `<ul>`.
  Alt: "tuning", each skill is a string the pointer plucks (decay `exp(-t/0.6)`) and its word's weight
  oscillates; reduced motion = static value.
- **Contact + Finale** (done; lazy; back-to-start replays the intro weave): all threads converge into the email, a giant
  link. Copy tightens the knot 260 ms (`power4.out`) and releases at ~700 ms (soft elastic). No cursor
  follower.
- **Project detail**: the project's thread forks from the list; detail is an HTML layer over the same
  canvas with threads organised in lanes (problem / decisions / result); own URL (SEO), `Esc` closes.
- **Version switch (2026 ⇄ 2027) transition**: the "flood" (threads sweep, hold ≤ 150 ms during the DOM
  swap, drain; ~900 ms) or "fray" (current version's lines fade 450 ms and reconfigure). Persistent WebGL
  context; crossfade 200 ms when WebGL is not ready.

## Do / Don't

Do: one idea, real HTML text, threads as meaning (build / review / merge), fluid scroll, tint every neutral
toward violet, expo-out, fine-pointer hover only, 44 px targets, visible focus.
Don't: bento, glass cards, gradient blobs/text, typewriter hero, custom cursor, particle faces, neon-glow
cards, fade-up-on-everything, `whoami` terminals, eyebrow labels above headings, section numbers, emoji as
UI, scroll-jacking, `will-change`/filters on many layers, per-frame React state.

## Performance budget

- Modern JS ≤ 90 kB gzip incl. libs: **no animation or 3D libs** (hand-rolled engine). Actual critical
  path: ~85 kB (React 57 + modern 18 + entry 6 + profile/skeleton/small shared 4); the WebGL chunk
  (~7 kB gz) loads after first paint. Below-the-fold sections (Projects, Experience, Education +
  Skills, Contact, Finale) are `React.lazy` chunks (~21 kB gz JS + ~14 kB gz CSS): a placeholder with
  the same `id` and the measured height stands in (see `layout/DeferredSection.tsx`), the chunks are
  fetched and rendered one after another on idle, rendered early when the reader nears them (1.5
  screens), on the first Tab, on an in-page link, or when the URL targets them (`#skills`,
  `?project=`). The whole page is therefore in the DOM within seconds for crawlers and screen readers.
- Fonts ≤ 120 kB (112 kB), self-hosted OFL; hero name is LCP and renders in the final font.
- DPR ≤ 1.75 desktop / ≤ 1.25 mobile (Canvas 2D fallback: 1), then scaled by the tier.
- Single canvas, instanced draw, thread count 48/72/96 by tier; rAF only while something moves, 30 fps
  when idle, paused when hidden.
- No layout reads in the frame loop; no React state per frame; kinetic type is transform-only.
- Verify with `?debug=perf`; target p90 ≤ 18 ms at 1440×900.

## Smoothness decision log (why there is no smooth-scroll library)

Native scroll is kept (keyboard, anchors, find-in-page, a11y, sticky pinning). Fluidity comes from
_following_ the scroll: the engine reads the native position once per frame and exponentially smooths it
(τ 75 ms) before deriving the scene, so threads glide while the page stays native. A Lenis-style layer
would add weight and risk for no gain here. `scroll-behavior: smooth` is applied only to anchor jumps
(and off for reduced motion).
