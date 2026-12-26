# Architecture and development

## How a save reaches disk

1. The React and TypeScript editor in `apps/web/src/editor` manages the draft, selection, views and undo history. Graphology and Sigma.js draw the canvas. The table and Inspector share the same graph with the canvas.
2. **Save graph** posts a graph or puts a replacement with an expected revision. Vite proxies same-origin `/api` calls to FastAPI during development. In a portable build, `backend/desktop.py` serves the compiled client and API together. Both modes use loopback.
3. `backend/app.py` wires the routers and lifespan. Pydantic validates IDs, graph settings, attributes and endpoint references in `backend/graph.py`. The [revision API](GRAPH-SCHEMA.md) returns canonical snapshots. A stale base revision causes a conflict.
4. The running service uses `SQLiteGraphStore` in `backend/project_store.py`. A named revision and a browser draft have separate lifetimes. See [storage and recovery](PROJECT-STORAGE.md). Tests that call `create_app()` without a database path use an in-memory graph store. Pass a temporary database path and enter the application lifespan to exercise worker and persistence behavior.

## Scientific operations

Keep methods callable without a browser. For example, `backend/layouts.py` computes positions, `backend/layout_api.py` manages the child process and the editor applies a successful result to its own draft. The [layout](GRAPH-LAYOUTS.md) and [performance](PERFORMANCE.md) guides describe cancellation and bounds.

NetworkX supplies graph algorithms and generators alongside workbench implementations. Optional igraph and Leiden support selected methods in source environments. Algorithm animations replay ordered traces. Simulations run through a SQLite queue with leases and atomic frame batches. The browser polls for progress. A run retains its own graph, settings, seeds, versions and output digest for [replay](SIMULATION-ENGINE.md). Experiment reports use replicate endpoints. Matplotlib produces the [exported figures](RESEARCH-EXPORT.md).

The offline examples use local fixtures. Live biology requests pass through the provider-specific adapters in `backend/biology`. Check [provider terms](BIOLOGY-SOURCES.md) before adding data. Training uses a separate Python process. The signed-in operating system user controls the library. See [trust boundaries](SECURITY.md).

## Change a feature

- Start the two servers described in the repository README. Use a disposable absolute path in `GRAPH_IN_THE_LAB_DATABASE` for development. Keep test data synthetic or appropriately licensed.
- Define the method and invariants in the relevant guide. Add a small reference fixture under `tests` and check invalid inputs, seed behavior and expected tolerances. Use `uv run --locked pytest tests/test_desktop.py` as an example of a focused test command.
- Change the Python models and route together. Run `npm run contracts` from the root to regenerate `packages/contracts/openapi.json` and the TypeScript definitions. Check the resulting diff and use the generated types in the client. Keep editor commands and keyboard alternatives aligned.
- Add a browser journey in `apps/web/e2e`. Run `npm run build` then `npm run test:e2e -- graph-api.spec.ts` for the revision example. Check [the full verification sequence](VERIFICATION.md) before integration.

## Workbench languages

`apps/web/src/locale.tsx` sets the document language and stores the preference under `graph-in-the-lab.language` for the current origin. An unsupported or unreadable preference selects English. Switching languages preserves the mounted editor, including unsaved edits and playback state. Biology and simulation panels load their local code and resources on demand.

Use the panel's `useMessages` catalog for visible and accessible text. English keys map to German and Vietnamese entries in that order. Pass names and IDs as named substitutions. Keep option values, model keys, user text, API payloads and export data independent of the displayed label. Use the display formatter for decimal values and preserve each view's fixed, significant or exponential precision.

The API keeps its English diagnostics. Map recognized validation messages in `validation.ts` and algorithm explanations in `editor/traceMessages.ts`. Preserve the original text for unknown messages. Run the [language checks](VERIFICATION.md#check-the-workbench-languages) when changing copy or scientific output.

## Native window

The Rust entry point under `apps/desktop/src` starts the packaged Python interpreter in isolated mode, waits for its readiness line and opens the returned loopback origin in Tauri. Navigation stays on that origin. Closing the window closes the input pipe, which asks the service to shut down. The shell waits up to eight seconds before terminating a stuck service. Browser mode runs the service directly. See [build and smoke commands](DESKTOP.md).

## Statistical calculations

The API computes experiment summaries from saved endpoints. [NumPy 2.4.3](https://pypi.org/project/numpy/2.4.3/) supplies bounded resampling and quantiles. [SciPy 1.17.1](https://pypi.org/project/scipy/1.17.1/) supplies the Student t distribution and inverse CDF. The lockfile includes CPython 3.14 wheels for x86-64 Linux and Windows. Both projects publish permissive licenses. Distribution builds must retain bundled dependency notices, including the native numerical libraries shipped in their wheels.

## Optional graph learning

The base install uses NumPy for dataset processing and fixed baselines. The `ml` extra pins [PyTorch 2.13.0](https://pypi.org/project/torch/2.13.0/) (BSD-3-Clause and bundled notices) from the [explicit CPU index](https://docs.astral.sh/uv/guides/integration/pytorch/) and [PyG 2.8.1](https://pypi.org/project/torch-geometric/2.8.1/) (MIT) from PyPI. The lock includes CPython 3.14 builds for x86-64 Linux and Windows. Keep third-party notices when distributing builds. PyG uses its [minimal installation](https://pytorch-geometric.readthedocs.io/en/latest/install/installation.html). The optional environment has separate CI on each supported OS. The core imports neither package at startup and performs no dataset downloads.

## Short comparison requests

Single-failure studies, repair plans and nested removal experiments are bounded, read-only calculations. They run in a worker thread outside the event loop. The HTTP handler checks for a disconnected client while the task is running. It signals the calculation to stop at the next snapshot, removal, repair, random draw or process repetition. An interrupted request does not persist results. The queued simulation and generated experiment workers keep their existing storage and cancellation semantics.

The workbench can verify a single-failure study without a local project. Graph and result digests are computed by the Python models. The browser preserves the raw JSON for download so signed zero survives. A link choice, a separate node mapping, a multi-edge disruption report and a nested repetition report have their own scope. Only the single-failure study is replayed by the read-only reader.
