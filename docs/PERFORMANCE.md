# Layout performance and limits

## Regression budgets

The interactive baseline is the seeded force-directed layout of a 15 × 16 undirected grid (240 nodes, 449 edges, seed 42). On the production build in Chromium using SwiftShader, require more than two animation frames and a maximum frame gap below 600 ms. Measure from before Apply through the response, the updated canvas and two subsequent frames. This is a coarse stall detector. It cannot certify smooth animation or input latency on other machines.

Budget one active layout subprocess per local server, 15 seconds of worker time, a 16 MiB request body and no waiting job queue. Require cancellation to leave the graph unchanged and release the worker slot. Keep up to 40 undo snapshots with at most 250,000 historical node and edge entries in total. The graph schema itself caps each graph at 50,000 nodes and 200,000 edges. These limits bound record counts, not exact resident memory. Attribute sizes and GPU buffers matter.

Profile sparse rectangular grids with 240, 1,000 and 10,000 nodes. Compare the same hierarchical method at all three sizes. Also measure the interactive force fixture. Report elapsed time separately from traced Python allocation peaks to avoid charging tracing overhead to the algorithm. Require less than 128 MiB of peak traced allocations for each layout call on the reference machine. Report larger browser fixtures separately without extrapolating the small-graph interactivity budget.

## Optional components backend

For directed hierarchical layouts of at least 1,000 vertices, use [igraph strong components](https://python.igraph.org/en/main/api/igraph.GraphBase.html#connected_components) when installed with the locked `leiden` extra. Otherwise use NetworkX. Assign integer indices in sorted ID order, include isolates, ignore weights and loops, preserve direction and sort each component's members. Both implementations must produce identical positions after the existing condensation, layer and tie-breaking rules. This changes only the component search. A fresh worker still pays import costs and the end-to-end request may be slower.

## Reference measurements on 2026-12-18

AMD Ryzen 5 PRO 4650U, 6 cores and 12 logical CPUs, 14.8 GiB reported RAM, Linux 7.3.6-17-omarchy x86_64, CPython 3.14.10, NetworkX 3.6.1 and Node 26.13.1. All grids are unweighted, simple and undirected. Density is edges divided by the number of unordered pairs.

Run `uv run --locked python -m scripts.benchmark_layouts`. After a warm-up, the script checks five repeats against the first result and reports median elapsed time. It then traces one more call with Python's tracemalloc. Inputs were already constructed. Native buffers, child startup, validation of HTTP input and rendering are outside this measurement.

| Nodes | Edges | Density | Method | Median | Traced peak |
| ---: | ---: | ---: | --- | ---: | ---: |
| 240 | 449 | 1.566% | Hierarchical | 1.31 ms | 0.21 MiB |
| 240 | 449 | 1.566% | Force-directed | 416.61 ms | 0.21 MiB |
| 1,000 | 1,935 | 0.387% | Hierarchical | 5.14 ms | 0.86 MiB |
| 10,000 | 19,800 | 0.040% | Hierarchical | 61.45 ms | 6.81 MiB |

Run `npm run build && npm run test:e2e -- explore.spec.ts editor.spec.ts` with the locked Playwright browser. Reports appear as `layout-responsiveness.json` under `apps/web/test-results/`. One observed run with Chromium 160.0.8195.19, SwiftShader, 1280 × 720, one worker and the local API follows. Each measurement begins after opening the project. It includes the click, worker startup, JSON transfer, canvas update and assertion overhead. Frame counts measure animation callbacks, not GPU throughput.

| Nodes | Method | Elapsed | Frames | Largest gap |
| ---: | --- | ---: | ---: | ---: |
| 240 | Force-directed | 968 ms | 59 | 35 ms |
| 1,000 | Hierarchical | 1,199 ms | 33 | 652 ms |
| 10,000 | Hierarchical | 2,987 ms | 92 | 405 ms |

The 240-node fixture passed the interactive budget. Larger graphs can visibly stall, including a 652 ms pause at 1,000 nodes. Timing depends on load, WebGL and the number of batches. At 10,000 nodes the whole test took 14.4 seconds including opening, rendering the initial graph, taking a screenshot and cleanup. These samples do not predict performance on dense graphs or other hardware.

### Repeat measurements on 2026-12-20

On the same host with the 240-node fixture, Chromium 160.0.8195.19 recorded maximum frame gaps of 211 ms in a clean source checkout and 257 ms in the extracted core package when run separately. Under load the same check exceeded 600 ms. Two runs saw gaps of 1,550 ms (concurrent browser suites) and 1,229 ms (ML archive, one suite). In the latter trace, Playwright began the click about 1.3 seconds before the browser sent the layout request. The measured interval includes the interaction leading up to submission. The app can visibly stall even on this small graph. Avoid concurrent browser benchmarks and compare repeated measurements on the target hardware.

## Working with larger graphs

The canvas adds at most 3,000 nodes or edges per batch and yields between batches. Above 200 nodes or 2,000 edges it shrinks marks, with a second reduction above 2,000 nodes. Zoom to bring labels above the five-pixel node-size threshold. The overview samples up to 2,000 nodes and omits edges above 4,000. Use filters and the paged data table for exact IDs and values. Position calculation, graph storage and exports use the complete graph. Graphs with many attributes can reach the request byte limit well before the node cap.

The API runs each layout in its own child and rejects concurrent layouts. Graph training has a separate process and simulation jobs have a separate queue. The 15-second layout timeout is for computation and pipe communication. An abandoned client can leave computation running until that timeout. The workbench sends an explicit cancellation request and discards late results. The server validates graph size before spawning. See [layout methods](GRAPH-LAYOUTS.md) for lower method-specific caps.

## M35 instrumented measurements

The Chromium layout checks record a frame series from before the Apply click through two frames after the response, the editor update and canvas readiness. The benchmark includes Playwright actionability and scrolling time before the click. It is an upper bound on the wait a person may experience here, with automation overhead. The window test invokes the button programmatically in a disposable profile.

- `beforeClickMs` ends at the click capture listener. `submitMs` runs from the click to the start of the fetch, including request construction.
- `requestToHeadersMs` includes local transfer, validation, the worker and response preparation. The API's `Server-Timing` header reports `workerMs` **inside** that interval. It includes process startup, pipe communication and validation of the returned positions. The standalone benchmark times the algorithm separately.
- `downloadMs` measures first response byte to response end. `afterDownloadMs` covers decoding, React state, canvas work, assertion overhead and the final two frames. Neither measure isolates GPU time.
- The first layout uses a newly opened graph. The repeat follows Undo in the same window. Each layout starts a fresh worker. The 240-node browser case also cancels a previous attempt before timing. These measurements do not represent a cold operating-system cache.

### Linux source comparison

Measured on 2026-12-20 (before) and 2026-12-21 (after) with the Ryzen 5 PRO 4650U above running Omarchy Linux (7.3.6-17 before and 7.3.10-1 after), Chromium 160.0.8195.19 with SwiftShader, the production build and one Playwright worker. Both versions use the timing instrumentation, the same saved grids and the same interaction. Before uses the renderer from `389727a`. After reuses completed graph data for position changes when the topology, attributes, settings and appearance are unchanged. Changing topology or interrupting a partial load still requires population of the graph. The implementation uses one Graphology attributes update and retains the existing renderer and edges.

| Nodes | Attempt | Total before → after (ms) | Maximum gap before → after (ms) | After download before → after (ms) |
| ---: | --- | ---: | ---: | ---: |
| 240 | First | 1052 → 919 | 111 → 72 | 104 → 72 |
| 240 | Repeat | 863 → 892 | 38 → 30 | 96 → 88 |
| 1,000 | First | 931 → 1115 | 330 → 524 | 404 → 642 |
| 1,000 | Repeat | 581 → 572 | 68 → 25 | 107 → 81 |
| 10,000 | First | 3195 → 1900 | 509 → 361 | 1764 → 460 |
| 10,000 | Repeat | 2646 → 1795 | 336 → 315 | 1270 → 436 |

The 10,000-node first attempt after the change spent 47 ms before click, 76 ms submitting, 1298 ms waiting for headers (893 ms in the worker), 19 ms downloading 578,648 bytes, then 460 ms after download. Values are rounded. The large graph improved on these samples. The smaller graphs had mixed results, including a longer rendering pause on the first 1,000-node layout. The 240-node ceiling still passed. Keep the prior outliers visible when estimating interactive limits.

| Nodes | Layout | First call (ms) | Median of five later calls (ms) | Peak traced allocation (MiB) |
| ---: | --- | ---: | ---: | ---: |
| 240 | Hierarchical | 1.74 | 1.39 | 0.21 |
| 240 | Force | 619.70 | 597.30 | 0.21 |
| 1,000 | Hierarchical | 7.02 | 5.98 | 0.86 |
| 10,000 | Hierarchical | 131.52 | 81.41 | 6.81 |

### Reproduce the comparison

Run `uv run --locked python -m scripts.benchmark_layouts` for Python timing and memory. Run `npm run build` then `GRAPH_IN_THE_LAB_PROFILE=1 npm run test:e2e -- explore.spec.ts` in a POSIX shell for the browser profile. Set the environment variable separately in PowerShell.

For a trusted local core archive, run `uv run --locked python -m scripts.profile_package <archive>`. Linux without a display needs `xvfb-run -a` before the command. The script verifies the archive checksum, extracts to a temporary directory, tests native then browser, and repeats with one concurrent 240-node force layout process. The competing process loops until both tests finish, with a 12-minute upper limit. It never writes to the project library. The script writes hardware, archive SHA-256 and per-attempt JSON to `dist/profile`. The portable workflow has an optional `profile_layouts` input for this comparison on both hosted systems.

Run `uv run --locked pytest tests/test_layout_api.py tests/test_experiments.py tests/test_simulation.py tests/test_project_store.py -q --tb=short` to check the single-worker limit, cancellation, timeout, lost leases, checkpoint atomicity, revision integrity, backup restore and batch replay. A restored interrupted batch must match a clean rerun for every endpoint and output digest.

### Preliminary Linux packaged comparison

**Superseded measurements.** Screenshot review showed that the initial optimization reused the old viewport when coordinates changed. The numbers here and in the following Wayland check describe that faulty build. The corrected source comparison above uses explicit viewport fitting and checks the rendered overview and Undo.

Local x86-64 core archive SHA-256 `9d13ea46ae59609500fa77c3c438f42c59b3760b5f7e2433746b2b55eac229f1`, built with the M35 coordinate change and Rust profiling script. Same 12-thread host, Xvfb with software rendering, native WebKitGTK at 1320 × 900 and Chromium at 1280 × 720. The competing workload ran one independent force layout process alongside the application. Each cell gives **elapsed time / largest frame gap** in rounded milliseconds.

| Nodes | Workload | Native open | Native first | Native repeat | Chromium first | Chromium repeat |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 240 | Isolated | 135 / 61 | 1460 / 29 | 1678 / 46 | 1978 / 346 | 1870 / 20 |
| 240 | Competing | 112 / 52 | 1394 / 39 | 1532 / 35 | 1775 / 123 | 1769 / 26 |
| 1,000 | Isolated | 284 / 122 | 1178 / 20 | 1417 / 106 | 1696 / 643 | 1417 / 37 |
| 1,000 | Competing | 271 / 128 | 1077 / 21 | 1252 / 101 | 1544 / 428 | 1377 / 60 |
| 10,000 | Isolated | 3447 / 1033 | 1944 / 37 | 1684 / 26 | 3371 / 315 | 2329 / 168 |
| 10,000 | Competing | 2980 / 895 | 2281 / 619 | 2137 / 583 | 3743 / 400 | 2470 / 180 |

The small fixture met the Chromium budget in both runs. Larger projects can stall on initial open and after a layout. In particular the 10,000-node native open stalled for over a second. Save before large edits and use a filtered or smaller network for interactive work. The native measurement includes polling for readiness and uses a programmatic click. A single first and repeat pair per workload cannot rank platforms or estimate the effect of contention reliably.

### Omarchy desktop on 2026-12-21

On the same physical Ryzen host running Linux 7.3.10-1 and the matching archive above, run `GDK_BACKEND=wayland GRAPH_IN_THE_LAB_PROFILE=1 .venv/bin/python -m scripts.smoke_desktop dist/graph-in-the-lab-linux-x64.tar.gz --mode native`. This used the logged-in Wayland session and the default renderer. It passed graph creation, save, reopen, layout and Undo with a disposable library. These are elapsed times and maximum frame gaps in ms.

| Nodes | Open | First | Repeat |
| ---: | ---: | ---: | ---: |
| 240 | 75 / 43 | 1634 / 29 | 1666 / 24 |
| 1,000 | 114 / 67 | 1384 / 36 | 1319 / 42 |
| 10,000 | 1054 / 199 | 2129 / 149 | 2034 / 185 |

This run used the portable build. The installer, signature and update checks in M36 remain separate.

### Corrected viewport and contention

M35 disables Sigma's one-time freeze of the node extent and keeps an explicit bounding box until a fit is requested. Applying a layout and travelling through bulk coordinate changes request a fresh fit. Tests check the occupied pixel span inside the overview, compare the pre-layout and restored overview, and verify the graph's edge count.

On December 21, Linux core archive `489af2b8a6986b8ae690c46e315f001d39e48898a645c55d51b158b23983ddac` used that fix. On the above Omarchy Wayland host, native and packaged Chromium passed the isolated run. In the competing run Chromium failed the 240-node limit once with a 774.8 ms gap on first application. Its repeat saw 23.5 ms. The worker lasted 1,958 ms inside a 1,977 ms request. Submission took 1.4 ms after a 49 ms click wait and the post-download phase took 111 ms. Other test processes were active on this computer near the failed run. These observations cannot isolate a single cause.

The layout worker now starts at below-normal priority on Windows and lowers its own priority by five nice units where permitted on Linux. Only this disposable child changes priority. The 15-second timeout and 600 ms frame-gap threshold still apply. The browser report also records the start of the largest gap as `maxGapStartMs` relative to the beginning of measurement.

### Omarchy retest with worker priority

On the same Wayland host (Linux 7.3.10-1), archive SHA-256 `2294d740f168424fd8163722a95f85c87ad049c05cc13cf9496f2af619b0bf2b` passed both runs. The table shows elapsed time / largest gap in milliseconds. “Isolated” excludes the scripted competing layout. This is a shared desktop, so other load can vary. These samples do not establish that priority alone fixed the outlier.

| Nodes | Workload | Native open | Native first | Native repeat | Chromium first | Chromium repeat |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 240 | Isolated | 72 / 44 | 1596 / 22 | 1482 / 18 | 1700 / 355 | 1564 / 18 |
| 240 | Competing | 68 / 56 | 1684 / 23 | 2012 / 24 | 1714 / 241 | 1485 / 24 |
| 1,000 | Isolated | 78 / 52 | 1196 / 36 | 1228 / 39 | 1523 / 355 | 1448 / 63 |
| 1,000 | Competing | 125 / 80 | 1894 / 57 | 1778 / 43 | 1499 / 503 | 1454 / 50 |
| 10,000 | Isolated | 990 / 188 | 1900 / 147 | 1726 / 130 | 3542 / 348 | 3262 / 261 |
| 10,000 | Competing | 1249 / 209 | 2163 / 145 | 1703 / 137 | 3349 / 325 | 3263 / 268 |

### Hosted packages at 8f86ea2

[Portable profile run 50763754979](https://github.com/peteVo/graph-in-the-lab/actions/runs/50763754979) used the core build at `8f86ea20fa8c52256bf4c085ff4e17ed08200143`. Times below are elapsed / largest frame gap in ms. Each runner measured the same three grids in its native webview and in Chromium 160.0.8195.19 with SwiftShader. These virtual machines exercise the operating systems and packaged runtimes. M36 has separate physical device checks.

#### Ubuntu 24.04

Intel Xeon 6975P-C, 4 logical CPUs, 15.3 GiB RAM, Linux 7.0.0-1018-aws, Xvfb with software rendering. Archive SHA-256 `9b122cbb6f1fadd6545aff2fff3070847d9708cfc70a5039d75e9c783787c507`.

| Nodes | Workload | Native open | Native first | Native repeat | Chromium first | Chromium repeat |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 240 | Isolated | 87 / 40 | 1098 / 25 | 1057 / 21 | 1278 / 18 | 1231 / 18 |
| 240 | Competing | 88 / 46 | 1099 / 31 | 1058 / 28 | 1296 / 83 | 1186 / 18 |
| 1,000 | Isolated | 174 / 85 | 922 / 71 | 935 / 73 | 1167 / 291 | 1097 / 24 |
| 1,000 | Competing | 175 / 91 | 918 / 72 | 929 / 79 | 1271 / 564 | 1172 / 32 |
| 10,000 | Isolated | 2047 / 612 | 1695 / 487 | 1594 / 479 | 1425 / 158 | 1966 / 194 |
| 10,000 | Competing | 2200 / 679 | 1724 / 509 | 1580 / 477 | 2123 / 279 | 1931 / 197 |

The 240-node browser case passed both times. On the first isolated 10,000-node run, the click wait took 29 ms, submission 28 ms, time to headers 1171 ms including 966 ms in the worker, download 1 ms and the subsequent update 195 ms. Peak traced allocations in CPython 3.14.10 were 0.21 MiB for both 240-node methods, 0.86 MiB at 1,000 and 6.81 MiB at 10,000.

#### Windows Server 2025

AMD EPYC 9V45, 4 logical CPUs, 16.0 GiB RAM, Windows build 26100. Archive SHA-256 `988ce2c839f1f927330d583c03124bce32ad315ecfbd8fc1e7268a85091cbe27`.

| Nodes | Workload | Native open | Native first | Native repeat | Chromium first | Chromium repeat |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 240 | Isolated | 81 / 37 | 1304 / 26 | 1280 / 24 | 1731 / 58 | 1608 / 54 |
| 240 | Competing | 90 / 32 | 1737 / 27 | 1819 / 18 | 1801 / 67 | 1958 / 92 |
| 1,000 | Isolated | 138 / 73 | 1163 / 104 | 1141 / 96 | 1743 / 190 | 1826 / 232 |
| 1,000 | Competing | 155 / 71 | 1609 / 104 | 1684 / 100 | 1942 / 381 | 1921 / 410 |
| 10,000 | Isolated | 2266 / 773 | 2749 / 1102 | 2691 / 1089 | 4761 / 2000 | 4684 / 2229 |
| 10,000 | Competing | 2875 / 872 | 3511 / 1122 | 3469 / 1122 | 5362 / 2578 | 4968 / 2579 |

The 240-node browser fixture passed in both conditions. Traced Python peaks matched Ubuntu. The isolated first 10,000-node application spent 33 ms waiting for the click, 22 ms submitting, 1825 ms to headers (1555 ms in the worker), 16 ms downloading and 2865 ms after download. The 2000 ms gap began 2646 ms after measurement started, well after transfer completed. The competing repeat stalled for 2579 ms. Use smaller or filtered graphs for interactive exploration. Allow several seconds for large layout changes, even when the worker finishes quickly. These hosted numbers cannot predict hardware-accelerated performance on a personal Windows PC.

## Omarchy package retest on 2026-12-22

The 240-node test in the clean Linux package at `3dd395a` missed the 600 ms limit once on battery power. Chromium 160.0.8195.19 recorded a 962.4 ms gap starting 241.2 ms into the 2558.5 ms sample, while the 2414.5 ms worker request was outstanding. Only 81.1 ms elapsed after download. A repeat on the same binaries recorded a 211.5 ms maximum gap and 1805.4 ms elapsed. Both runs delivered 99 frames. This remains an intermittent responsiveness risk. The measurements do not identify a cause. Keep the 600 ms check and record outliers as well as successful runs.

The separate production web test also recorded a 727.9 ms gap during the 240-node worker request. Three isolated repeats of that test measured 17.5, 35.0 and 33.2 ms. The 10,000-node test allows 20 seconds to observe the updated graph, matching the canvas readiness check. It still records the entire wait in elapsed time.

## Chromium compositor timing on 2026-12-24

The core Linux archive at `51db33a` missed the 240-node limit twice on Omarchy in a full run with a shared Chromium process (714.1 and 1350.7 ms). Five isolated repeats of the identical fixture on that archive had maximum gaps between 19.6 and 32.6 ms. The full CPU archive run had a 488.7 ms gap.

A separate diagnostic replay of the first 21 checks used a 25 ms timer, a long-animation-frame observer and a Chromium performance trace. The page stayed visible. In a 1208.7 ms frame gap the timer was delayed for 1203 ms. The renderer spent about 1201 ms in a delayed Blink widget shutdown, including `LayerTreeHost` destruction. The compositor waited about 1200 ms in `FinishGLOnImplThread` and the GPU process spent about 1199 ms in a command-buffer flush. The layout request was outstanding during the gap. This trace identifies one source of interference in the shared browser. It cannot explain every earlier outlier.

The three layout timing tests now use a dedicated browser process with the configured rendering options. This keeps other tests' widget cleanup out of the measured session. The fixture still includes cancellation, the original graphs and rendering checks, and the 600 ms limit. Rerunning the complete offline suites against the same downloaded archives gave 28.0 ms on core and 25.8 ms on CPU. This is a measurement change. Large graphs can still stall, and the isolated figures do not represent every interactive session.

## Coordinate-only refresh on 2026-12-25

When a layout replaces only coordinates, Graphology sends Sigma 4.1.0 a bulk x/y update. A subsequent full `refresh()` also discarded the edge indices and evaluated all styles again. The canvas now flushes that pending update with `refresh({ partialGraph: {} })` on this path. Fit still recomputes the viewport. Changes to nodes, edges, settings, attributes or appearance use the full refresh. Verify this behavior when upgrading Sigma.

On the same Omarchy host in Chromium 160.0.8195.19 with SwiftShader, the 10,000-node, 19,800-edge hierarchical layout produced these timings in milliseconds. Use `GRAPH_IN_THE_LAB_PROFILE=1 npm run test:e2e -- explore.spec.ts` against the production build. Each row gives the first application and a repeat in the same page. Post-download time includes client processing and two subsequent animation frames.

| Build | Worker | Post-download | Largest frame gap |
| --- | ---: | ---: | ---: |
| 23c9404 | 998 / 1060 | 553 / 486 | 419 / 353 |
| Same source with the coordinate change | 1150 / 1017 | 160 / 204 | 177 / 184 |
| Second run with the change | 1042 / 1105 | 160 / 211 | 147 / 191 |

These samples show less time on the client after the response. They do not measure initial open, establish a cross-platform bound or remove all visible stalls. The 240-node limit is unchanged. The test checks cancellation, successful responses, coordinate counts and the rendered overview. A separate browser check covers redraw, undo, styling and topology.
