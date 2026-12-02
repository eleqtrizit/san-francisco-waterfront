# AGENTS.md

Interactive 3D San Francisco Embarcadero scene (Three.js + React 19 + Vite 8, TypeScript). Static site, no backend. Node >= 22.18.

## Read this first: keep DECISIONS.md current
`DECISIONS.md` records why this fork is the way it is. **Whenever you make or change a decision** (dependency, tooling, removed/disabled code, architecture, conventions, anything a future agent would otherwise have to rediscover), add or update an entry in the same commit. If a decision here becomes outdated, edit or supersede the entry; do not leave stale ones. Read it before changing tooling, data pipelines or the mirror setup.

## Branch hygiene
After merging a feature branch to `main` and pushing, **always delete it locally and on `origin`** (`git branch -d <b>` then `git push origin --delete <b>`). Never push to `upstream`. Use `git branch -d` (not `-D`) so unmerged work is never lost.

## Read this next: managed mirror (now a fork)
This is a personal fork (`origin`); the original is remote `upstream` (TomBunting1243). Treat the mirror notes below as history of upstream's process: the fork is not synced automatically.
This repo is auto-exported from a private source project (see `CITY-SOURCE.json`: source commit + per-file hashes). Commits are named `Update waterfront city from <hash>`. The sync stops if a managed file was changed here, so **prefer small, deliberate edits and tell the user** that upstream must receive the same change. Never hand-edit `CITY-SOURCE.json`. `package.json`, `package-lock.json` and `.gitignore` are managed too; lint/format deps were added locally and must be mirrored upstream. Do not run a repo-wide formatter: it would touch hundreds of hashed files.

## Commands (`just` wraps npm; run `just` to list)
| Task | just | npm |
|---|---|---|
| install | `just install` | `npm ci` |
| dev server (:5173) | `just dev` | `npm run dev` |
| build to `dist/` | `just build` | `npm run build` |
| serve built output on the LAN (0.0.0.0:5566; brotli static server) | `just serve` | `node scripts/serve.mjs` |
| load-perf probe (6x CPU throttle; log results in PERF-LOG.md) | `just perf` (`--phone`, `--profile`) | `node scripts/perf.mjs` |
| lint (ESLint + tsc) | `just lint` (`just lint-fix`) | `npm run lint`, `npm run typecheck` |
| tests | `just test` | `npm test` |
| full check (lint, format-check, test, build) | `just check` | `npm run check && npm run build` |
| format (Prettier, opted-in files only) | `just format`, `just format-check` | `npm run format` |
| regenerate posters | `just poster` (needs dev server + Chrome) | `npm run poster` |

Tests are `node --experimental-strip-types --test tests/*.test.mjs`; run one with `node --experimental-strip-types --test tests/<name>.test.mjs`. CI (`.github/workflows/check.yml`) runs `npm ci`, `npm run check`, `npm run build`.

## Linting and custom rules
- `eslint.config.js` (flat config): typescript-eslint, react-hooks, plus the local plugin in `eslint-rules/` (`local/*`). To add a rule: new file in `eslint-rules/`, register in `eslint-rules/index.js`, enable in `eslint.config.js`, add a `tests/lint-<rule>.test.mjs` using `RuleTester` (see `no-math-random`).
- A few pre-existing findings in mirrored files are downgraded to `warn`; don't fix them here, fix upstream.
- `.prettierignore` excludes everything by default (mirrored files). Opt new, unmanaged files in with `!path` lines.

## Entry points
- `index.html`: static shell with poster/loading markup; loads `src/arrival.ts`. A Vite plugin in `vite.config.ts` inlines `src/opening-head.ts` at the `<!-- waterfront-opening-head -->` marker.
- `src/arrival.ts`: starts cinematic opening and clock arrival, preloads `app/landscape`, then dynamically imports `src/main.tsx`.
- `src/main.tsx`: mounts React, palette handling, `CustomConditions` (time/weather/ride UI), renders `app/CityWorld`.
- `app/CityWorld.tsx`: the scene: renderer, render loop, camera, input, ride modes. Large; most runtime wiring lives here.
- `app/landscape.ts`: builds the city by assembling the per-building / per-feature modules.

## Layout
- `app/` (~340 flat files, no subfolders): one module per building or feature, named by street address (`333-market.ts`) or feature (`ferry-*.ts`, `bridge-*.ts`, `*-lighting.ts`, `camera.ts`, `motion.ts`, `sky.ts`, `lighting.ts`, `city-conditions.ts`). Add new features as a new file here and wire it through `landscape.ts` or `CityWorld.tsx`.
- `src/`: page shell, React controls, `FpsCounter.tsx` (on-screen fps/quality/tris, hide with `?fps=0`), `GameControls.tsx` (phone stick/buttons; dispatches synthetic key events, add `?touch` to the URL to show it on desktop), `game.css` (full-screen, no-scroll shell), `conditions.ts` (saved time/weather, localStorage), CSS (`city.css`, `standalone.css`, `cinematic.css`).
- `public/data/*.json`: baked geometry/survey data loaded at runtime (OSM, DataSF, terrain). Generated; don't hand-edit.
- `scripts/disabled-imports/`: former data importers (Python/shapely and two `.mjs`); disabled, unmaintained, not linted, paths broken. Do not run or fix them unless asked; see DECISIONS.md. `scripts/` proper: `pack-*.ts` (Vite plugins imported by `vite.config.ts`), `render-city-poster.mjs` (Chrome capture + `--check-interactions --check-fog`), `verify-waterfront.mjs`, `catalog-city-references.mjs`. `public/data/*.json` is now the source of truth and is edited or replaced directly.
- `tests/*.test.mjs`: roughly one per `app/` module (same base name), plus cross-cutting geometry, lighting, camera and animation tests. Tests import `.ts` from `app/` directly via Node type stripping, so keep those modules free of Vite-only imports where a test covers them.
- `public/*.webp`, `public/openings/`: rendered posters and opening films; `public/openings/index.html` is a standalone viewer.
- `references/`: research catalog, source audit, `SURVEY-ASSETS.csv`. Update when adding modeled places or data sources.
- `THIRD-PARTY-NOTICES.md`, README attribution: keep OSM/ODbL and font licenses intact.

## Conventions
- TypeScript `strict`, ESM, imports commonly include the `.ts` extension (`allowImportingTsExtensions`); style is compact, minimal spacing: match the neighboring file.
- Exact dependency pins for react, vite, postprocessing; don't bump casually.
- Scene must be deterministic and testable: geometry is built from data, then validated by tests (finite batched geometry, water contact, clearances).
- No AI-generated bitmaps. Posters are rendered from the scene itself.

## Verifying changes
1. `just check` (typecheck, tests, build). Sufficient for logic/geometry changes.
2. For visual or interaction changes, `just dev`, open `http://localhost:5173`, and optionally `just poster --check-interactions --check-fog`. WebGL 2 is required; there are no automated frame-rate benchmarks.
