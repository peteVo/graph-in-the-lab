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
