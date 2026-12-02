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
