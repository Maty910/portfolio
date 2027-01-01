# CLAUDE.md — portfolio (mchacon.dev)

Context for Claude Code sessions (local or cloud). Read this first.

## What this repo is

Matías Chacón's personal portfolio. One domain, two versions:

- **2027 "HILOS"** (default): `src/versions/modern/`. A hand-rolled WebGL2 thread engine
  (Canvas 2D fallback) behind real HTML. Read `src/versions/modern/DESIGN.md` and
  `src/versions/modern/engine/README.md` before touching it.
- **2026 classic**: `src/versions/classic/`. Keeps its original look but reads the shared content.
- Switch: floating pill, `/v/2026`, `?v=2026|2027`, localStorage `mchacon:site-version`
  (`src/features/version-switch/`). Each version is lazy-loaded; MUI exists only in classic.

## Stack and commands

React 19, TypeScript 7 (`tsc`), Vite+ (`vp`: Vite 8 + Rolldown, Vitest, Oxlint, Oxfmt), pnpm 10, Node 24.

```sh
pnpm install --frozen-lockfile
pnpm type-check   # tsc -b
pnpm check        # format + lint + types (must be 0 errors)
pnpm test         # vitest run — import test APIs from "vite-plus/test", not "vitest"
pnpm build
pnpm preview      # port 4173
```

## Architecture (dependency rule: only inward)

- `src/domain/` pure entities, imports nothing.
- `src/content/` single source of truth for all data (es + en); imports only `domain`.
- `src/application/` pure use cases; imports only `domain`.
- `src/features/{i18n,version-switch}/` shared features.
- `src/versions/{classic,modern}/` never import each other.

## Rules from Mati (non-negotiable)

- **One commit per file**: every commit touches exactly one path. English Conventional Commits
  (`feat(scope): …`, `fix`, `refactor`, `test`, `chore`, `build`, `ci`, `docs`, `style`, `perf`).
  Never amend or squash.
- Never push to `main`. Work on a branch and open a PR.
- Content: never mention English teaching; no phone numbers or salary anywhere. ForIT dates
  2025-12 → 2026-03 (Quality promotion as a highlight). `src/content/contentRules.test.ts` guards this.
- Modern version: no MUI/Tailwind, no animation or 3D libraries, CSS Modules + tokens.
  Banned: bento, glassmorphism, gradient blobs, typewriter heroes, cursor followers, particle faces.
- Performance budget: modern critical path ≤ ~90 kB gzip (React included); p90 frame ≤ 18 ms
  while scrolling at 1440×900, in WebGL and `?gl=0`. Debug with `?debug=perf`.
- Spanish copy: rioplatense-neutral. Mati writes to Claude in Spanish; answer in Spanish.

## State (2027-01-01) and next steps

Branch `feat/portfolio-2027` (PR open). All sections are wired; Heimdall review findings fixed.
Pending:

1. **Projects section is heavier than the others**: with `?gl=0`, p50 ≈ 33 ms (every frame
   dropped) vs 16.7 ms elsewhere. Profile paint/raster (clip-path masks, SVG covers, font-stretch,
   segment count in `engine/layouts/projects.ts` / `engine/canvas2d.ts`) and fix without changing
   the look.
2. **Nav legibility**: large section headings (e.g. Education, "…in Psychology") scroll under the
   fixed nav and overlap its links. Strengthen the scrim without `backdrop-filter`.
3. `sections/Projects/dialog.ts` `dimPage` timers are never cleared on unmount.
4. Duplicate nav `aria-label` in `layout/Nav.tsx` (desktop + mobile).
5. 7 remaining lint warnings in classic (need behavior changes).
6. Real-GPU WebGL frame times and real-device touch have never been measured.
7. Re-run an independent review of the branch before merging.
