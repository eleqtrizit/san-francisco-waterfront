# Performance log

Method: `just perf` (`scripts/perf.mjs`). Headless Chrome, **CPU throttled 6x**, software WebGL (SwiftShader), cache disabled, median of 3 runs, `vite preview` serving `dist/` (gzip). Metrics are load costs only: frame rate is not meaningful with software GL.
- readyMs: navigation to `.world-scene[data-ready=true]`
- blockingS: sum of (long task - 50 ms), main thread blocked time
- longestTaskMs: single longest main-thread task
- scriptS: JS execution time; transferMB: compressed bytes over the wire

Rebuild before each measurement: `npm run build`, with `just serve` running.

## 0. Baseline (main @ 0339f27)

| viewport | readyMs | blockingS | longestTaskMs | scriptS | transferMB | requests | heapMB | triangles |
|---|---|---|---|---|---|---|---|---|
| desktop 1440x900 | 19900 | 12.16 | 1945 | 4.35 | 5.05 | 28 | 353 | 3.29M |
| phone 390x844 @3x | 26893 | 19.16 | 6744 | 10.53 | 4.98 | 28 | 277 | 2.55M |

Run spread (readyMs): desktop 19758-19995, phone 25379-26946. Unthrottled profile showed ~3.8 s of load in three.js shader compile/link.

Note: from step 1 on, the server is `scripts/serve.mjs` (see step 2); baseline used `vite preview` (gzip). Steps are cumulative unless marked rejected.

## 1. `renderer.compileAsync` before the first draw (REJECTED, reverted)
Idea: avoid the synchronous shader link stall (3.8 s unthrottled in three.js `WebGLProgram`).
Result, desktop: readyMs 19900 -> 22250 (+12%), blockingS 12.16 -> 14.27, longestTaskMs 1945 -> 3184. Worse.
Why: the test GPU (SwiftShader) has no `KHR_parallel_shader_compile`, so `compileAsync` just compiles synchronously, and the post-processing pipeline still compiles its own programs on first render, so work is duplicated. **Unverifiable here; needs a real-GPU measurement before retrying.** Better first step: count distinct programs (`renderer.info.programs`) and dedupe materials / add `customProgramCacheKey`.

## 2. Brotli precompression + static server with long-lived caching
`scripts/compress-dist.mjs` (run by `just build`) writes `.br` files; `scripts/serve.mjs` (used by `just serve`) serves them with `Cache-Control: immutable` on hashed assets and Range support for the opening MP4s. dist text assets 17.5 MB -> 6.2 MB.
| viewport | readyMs | blockingS | transferMB |
|---|---|---|---|
| desktop | 19900 -> 19867 | 12.16 -> 12.07 | 5.05 -> 4.59 (-9%) |
| phone | 26893 -> 26517 | 19.16 -> 19.02 | 4.98 -> 4.52 (-9%) |
CPU-bound on localhost so ready time does not move (within noise). The win is on real networks: ~0.5 MB less per cold load, and zero bytes on repeat visits thanks to immutable caching (not measured: cache is disabled in the harness).

## 3. Defer the billboard and kiosk atlases until after the first frame
`app/after-first-frame.ts` (+ `markFirstFrame()` in `CityWorld.tsx`); both atlas textures now start loading when the first frame is presented. Totals bytes unchanged (4.59 / 4.52 MB) but they no longer compete with startup.
| viewport | readyMs | blockingS | longestTaskMs | scriptS |
|---|---|---|---|---|
| desktop | 19867 -> 19871 | 12.07 -> 12.25 | 1977 -> 1511 | 4.33 -> 4.25 |
| phone | 26517 -> 24649 (-7%) | 19.02 -> 17.24 | 6903 -> 5774 | 10.92 -> 9.09 |
Desktop: no change in ready time. Phone: about 7%, just above the ~6% run spread, so treat as a small real gain. Full test suite passes (1029).

## Where the time actually goes (profile at 6x, unminified build)
Self time during load: `bakeRigidChunk` 1.6 s, `packedBounds` 0.6 s, `Float32BufferAttribute` 0.7 s, `Object3D` construction 0.7 s, GC 0.7 s, texture upload 0.5 s, `installOrderedArchitecture` 0.5 s. So startup is dominated by building geometry in JS on the main thread, not downloads. `bakeRigidChunk` is already hand-optimised; real gains need a structural change.

## Not attempted (and why)
- Binary `urban-context` data: needs the (disabled) importers to regenerate the data; see DECISIONS.md.
- LOD / lower phone triangle budget, DPR cap 2, faster quality monitor: GPU-side. SwiftShader frame rates are not representative, so they cannot be measured honestly with this harness. Needs a real phone or GPU.
## Suggested next steps (largest expected win first)
1. Move geometry baking (`bakeRigidChunk`, ~3-4 s of the throttled load) into a Web Worker or precompute baked buffers at build time and fetch them as binary.
2. Retry `compileAsync` on real hardware after deduping programs.
3. Measure GPU-side items on a physical phone.

## 4. Geometry baking in a worker / at build time: investigated, NOT implemented
Per-stage wall time of the city build at 6x throttle (temporary instrumentation of the `landscapeStages` loop in `CityWorld.tsx`, desktop, ms since stage loop start):

| stage | what | ms |
|---|---|---|
| 1 | setup | 1640 |
| 2 | every building, gardens, Embarcadero Center, ferry, bridge (mesh construction) | 5700 |
| 3 | bridge/ground/streets | 1520 |
| 4 | | 1010 |
| 5 | `bakeBlockGroups` / `bakeRigidChunk` (merge meshes into chunks) | 4160 |
| 6 | relief, remaining survey data | 2090 |
| total | until the world is added to the scene | 16130 |
Total ready time 19.7 s, so ~3.5 s more is first-frame work (shader links, upload, first render).

Why a worker / build-time bake is not worth it now:
- Baking (stage 5) is ~4.2 s but only ~2.2 s of that is the hot loops (`bakeRigidChunk` 1.6 s, `packedBounds` 0.6 s). The rest is allocating buffers/objects, which a worker would not remove.
- `bakeRigidChunk` calls per-vertex JavaScript callbacks stored on the meshes (`userData.uplight`, `userData.authoredWindowSpill`; 18 uses). Functions cannot be sent to a worker, so those chunks could not move without redesigning how lighting is described.
- Stage 2 (5.7 s, the biggest) builds the *source* meshes, which must exist on the main thread before baking anyway. A worker only helps if the whole generation moves, and that code reads many modules and fonts.
- Ceiling: ~10-15% of load for a high-risk refactor of the core scene, with no GPU available here to verify the picture is unchanged.

What would actually help (not done): build far buildings and survey stages lazily by distance from the opening view, so the first frame needs only a fraction of stage 2 and 5. That is a scene-semantics change needing visual verification on real hardware.

## 5. On-screen FPS counter (feature, not a speedup)
`src/FpsCounter.tsx`: top-left readout `N fps · Q<quality> · X.XXM tris`, fed by values `CityWorld` already publishes on the scene element (`data-fps`, `data-quality`, `data-triangles`). `?fps=0` hides it. The scene idles at 30 fps by design when nothing moves, so a stationary view reading 30 is expected. Checked live in headless Chrome: values update each second, and with software GL the adaptive quality monitor visibly steps Q2 -> Q1 -> Q0 within ~25 s.
