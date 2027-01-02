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

- Commit identity: author `Maty910 <148008862+Maty910@users.noreply.github.com>`; no `Co-Authored-By` /
  `Claude-Session` trailers or other Claude attribution in commits. In cloud sessions run
  `git config user.name "Maty910"` and
  `git config user.email "148008862+Maty910@users.noreply.github.com"` before committing.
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

1. ~~Projects section heavier with `?gl=0`~~ (done 2027-01-01): the cost was Skia stroking long
   vertical threads in software (~20 ms/draw). `engine/threadRaster.ts` writes the pixels instead;
   Projects now p50 16.7 / p90 16.7 ms (was p90 33) in headless Chromium at 1440×900.
   The thread orbs (2027-01-02) add ~6 ms/frame of software compositing: one texture per moving
   layer. `Cover` keeps each layer cropped to its paint (`layerReach`) inside a `contain: paint`
   box, which also stops the items being promoted to layers. p90 stays at 16.7, with little headroom.
2. ~~Nav legibility~~ (done 2027-01-01): the scrim is ~95 % opaque over the whole nav height and
   fades out below it.
3. ~~`dimPage` timers~~ (done): a new dim cancels pending fade-backs; `flushFadeBack` on unmount.
4. ~~Duplicate nav `aria-label`~~ (done): the mobile sheet is "Índice de secciones" / "Section index".
5. ~~Lint warnings~~ (done): `pnpm check` reports 0 warnings. The only suppression left is the
   engine core in `EngineProvider.tsx`, an external system whose life the effect must own.
6. Real-GPU WebGL frame times and real-device touch have never been measured.
7. ~~Independent review~~ (done 2027-01-01): fixed lazy-chunk failures (`ChunkBoundary`), malformed
   hashes (`lazyGate`), WebGL chunk failure (Canvas 2D fallback) and dialog fade-back timers on unmount.
8. ~~Lazy section mounting under an open dialog~~ (done 2027-01-01): `dimPage` watches the root's
   children with a `MutationObserver`, so late arrivals (e.g. the footer) are dimmed and inert.
