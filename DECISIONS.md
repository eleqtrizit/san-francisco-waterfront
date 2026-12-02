# Decisions

Newest last. Keep this file current (see AGENTS.md). Format: date, decision, why, consequences.

## 2026-12-01 Work from a personal fork
- Forked `TomBunting1243/san-francisco-waterfront` to `eleqtrizit/san-francisco-waterfront`. Remotes: `origin` = fork, `upstream` = original.
- Why: we want to change tooling and possibly rewrite parts without being bound to the upstream mirror process.
- Consequences: `CITY-SOURCE.json` hash tracking no longer gates anything here; its hashes will drift. Do not expect upstream sync to work. Pull upstream changes manually with `git fetch upstream` and merge deliberately.

## 2026-12-01 Add AGENTS.md, justfile, ESLint, Prettier
- ESLint 10 (flat config, typescript-eslint, react-hooks) plus a local plugin in `eslint-rules/` for custom rules (first: `local/no-math-random`, for deterministic scenes). Prettier is configured but `.prettierignore` excludes all existing files, to avoid a repo-wide reformat of the dense existing style. New files can opt in with `!path` lines.
- Pre-existing findings (unused vars, empty blocks, useless escapes) are `warn`, not `error`.
- `just` wraps the npm scripts; `just check` = lint, format-check, test, build.

## 2026-12-01 Disable the data import code
- Moved all Python importers, `import-approach.mjs`, `import-bay-relief.mjs`, `survey-promenade-light-grades.mjs` and `fremont-marking-traces.json` to `scripts/disabled-imports/`. Removed the ruff config and `lint-py`. ESLint ignores that folder.
- Why: they depend on cached OSM/DataSF/terrain extracts that are not in the repo, plus undeclared Python deps (shapely), so they cannot run here. A rewrite may replace them later.
- Consequences: `public/data/*.json` (56 files, ~9.5 MB) is the source of truth; edit or regenerate it by new means. The test "the survey importer rebuilds the committed paving byte for byte" is `test.skip`ped in `tests/fremont-approach-curbs.test.mjs`. `scripts/pack-*.ts` (Vite build plugins) and `render-city-poster.mjs`, `verify-waterfront.mjs`, `catalog-city-references.mjs` are kept. References docs still mention the old script paths.

## 2026-12-01 Fork is public; assuming free use (user's assumption, unverified)
- The fork `eleqtrizit/san-francisco-waterfront` is public.
- Basis: the upstream author posted the repo publicly on Reddit, and the user is assuming that means free use.
- Caveat: this is an assumption, not a license. The README says "This public repository does not add a separate open-source license" for the original code and artwork (© 2026 Tom Bunting), and there is no LICENSE file. Legally that means all rights reserved. Third-party data (OSM ODbL, Mapzen terrain, Fraunces and Helvetiker fonts) keeps its own terms, see `THIRD-PARTY-NOTICES.md`.
- Consequences: keep the README attribution and `THIRD-PARTY-NOTICES.md` intact. Do not add a LICENSE file or claim authorship of the original work. If the author states terms or objects, revisit this entry (ask for explicit permission, or take the fork private).

## 2026-12-01 `just serve` listens on the LAN, port 5566
- `just serve` builds, then runs `vite preview` on `0.0.0.0:5566` (`--strictPort`). Reachable from other devices at `http://<machine-ip>:5566/`.
- `just dev` is unchanged (`localhost:5173`); the poster tooling expects that.
- Consequence: the preview server has no auth and is exposed to the local network while it runs.

## 2026-12-01 Full-screen game shell and phone controls
- The page is now a non-scrolling full-viewport game: `src/game.css` fixes `html/body`, sets `.world` to `100dvh`, and makes the scene `touch-action:none` (one-finger vertical scroll no longer exists; drag orbits, two fingers tilt). `index.html` gains `viewport-fit=cover`, `theme-color` and the web-app-capable meta tags so it can be added to a home screen and run chromeless.
- The OSM/ODbL/Mapzen/NOAA attribution footer is kept (license requirement) but is now a small fixed overlay at top-left.
- `src/GameControls.tsx` adds phone controls: a virtual stick (WASD, 8-way), hold buttons for turn (Q/E), tap buttons for ferry (F) and talk (Enter), and a Fullscreen API button (hidden where unsupported, e.g. iPhone Safari; use Add to Home Screen there). Zoom, reset and pause remain in the existing bottom-right toolbar. They show on `(hover:none) and (pointer:coarse)` or with `?touch` in the URL. Hidden controls during rides (drag to look instead).
- Design choice: the controls dispatch synthetic key events at `.world-scene`, so `app/CityWorld.tsx` is unchanged. If the keyboard handling there changes, update `GameControls.tsx` to match.
- Verified headless Chrome with touch emulation: stick drag emits `w`/`d` keydown and keyup on release; world height equals viewport height. Not tested on a physical phone.

## 2026-12-01 Performance work, measured under 6x CPU throttle
- Harness: `just perf` / `scripts/perf.mjs`; results and rejected ideas in `PERF-LOG.md`. Add every perf change there with before/after numbers.
- `just build` now also writes brotli `.br` files (`scripts/compress-dist.mjs`); `just serve` runs `scripts/serve.mjs` (brotli, immutable cache for `/assets/`, Range for video) instead of `vite preview`.
- Atlas textures load after the first frame (`app/after-first-frame.ts`). `renderer.compileAsync` before first draw was tried and rejected (no parallel compile on SwiftShader; slower).
- Limitation: software GL means frame rate and GPU costs are not measured; only load cost is.

## 2026-12-01 FPS counter on by default; worker/build-time baking not pursued
- `src/FpsCounter.tsx` shows fps, quality tier and triangle count at top-left (`?fps=0` hides it). Reads `.world-scene` dataset values published by `CityWorld`; no changes to the renderer.
- Moving `bakeRigidChunk` to a worker or build time was investigated and rejected (per-vertex JS callbacks, ~10-15% ceiling, high risk); see PERF-LOG.md step 4. The credible next step is lazy, distance-ordered construction of the city.

## 2026-12-01 FPS counter also shows the GPU
- `FpsCounter` reads `WEBGL_debug_renderer_info` from a throwaway canvas (context released immediately) and shows the renderer name under the fps line; SwiftShader/llvmpipe/software names are flagged "CPU (software)". Browsers may mask the string (Safari reports "Apple GPU"; Firefox can be generic).

## 2026-12-01 Delete feature branches after merging
- Standing instruction from the user: once a branch is merged to `main` and pushed, delete it locally and on `origin` without asking. Use `git branch -d`. Merges so far were `--no-ff` merge commits.
