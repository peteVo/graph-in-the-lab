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
