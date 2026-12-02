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
