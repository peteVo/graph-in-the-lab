# Architecture

## Stack
The development build uses React, TypeScript and Vite with a Python, FastAPI and Pydantic API. Vite proxies same-origin `/api` calls to the loopback API in development and preview. The repository locks npm and Python dependencies.

The roadmap adds Sigma.js and Graphology for visualization, a plotting library with SVG export, NetworkX and optional igraph acceleration, NumPy and SciPy, SQLite, optional PyTorch/PyG and biology extras, and eventually a Tauri desktop shell. Verify licenses and platform compatibility when introducing each dependency.

## Repository layout
- apps/web: UI, graph canvas, project/experiment views, client contracts.
- apps/desktop: Tauri wrapper and sidecar lifecycle.
- packages/contracts: versioned JSON schemas and generated TS types.
- backend: API, persistence, graph core, algorithms, simulation, experiments, biology, ML, exports.
- tests/fixtures: synthetic/licensed minimal data; integration and scientific reference tests.
- docs: methods, architecture, development log, quickstart and release documentation.

## Boundaries
Scientific core must be callable without web or UI. API validates input, creates immutable graph revisions and run manifests; workers execute bounded jobs with progress/cancellation; results persisted atomically. Use a typed REST API and SSE or WebSocket progress when needed; avoid a distributed queue until measurements justify it. Render from graph snapshots/step streams, not duplicated scientific logic. UI state and domain state separate. SQLite migrations, project bundle with schema versions, hashes, source provenance and safe archive paths. Store large results as bounded local files with indexed metadata if needed.
Graph contract: stable IDs, edge keys, graph type, attributes, positions separate from topology; preserve directedness, weight units and missing values. Explicit capability checks per algorithm. Experiments refer to graph revision, method/version, parameters, seeds, environment and output hashes. Random streams derived per replicate, not reused accidentally.
Default local API binds loopback, no telemetry or remote writes. External data adapters are opt-in and cacheable. No arbitrary code execution from imported projects. Limit uploads, jobs and resource usage. Tauri manages sidecar without requiring users to install Python for verified packaged core mode; optional ML may need separately documented installation.
CPU-first baseline: ordinary laptop, benchmark hardware disclosed. GPU optional, no fabricated acceleration. Keep frontend responsive and report memory/time tradeoffs.

## Statistical calculations

The API computes experiment summaries from saved endpoints. [NumPy 2.4.3](https://pypi.org/project/numpy/2.4.3/) supplies bounded resampling and quantiles. [SciPy 1.17.1](https://pypi.org/project/scipy/1.17.1/) supplies the Student t distribution and inverse CDF. The lockfile includes CPython 3.14 wheels for x86-64 Linux and Windows. Both projects publish permissive licenses. Distribution builds must retain bundled dependency notices, including the native numerical libraries shipped in their wheels.

## Optional graph learning

The base install uses NumPy for dataset processing and fixed baselines. The `ml` extra pins [PyTorch 2.12.1](https://pypi.org/project/torch/2.12.1/) (BSD-3-Clause and bundled notices) from the [explicit CPU index](https://docs.astral.sh/uv/guides/integration/pytorch/) and [PyG 2.8.1](https://pypi.org/project/torch-geometric/2.8.1/) (MIT) from PyPI. The lock includes CPython 3.14 builds for x86-64 Linux and Windows. Keep third-party notices when distributing builds. PyG uses its [minimal installation](https://pytorch-geometric.readthedocs.io/en/latest/install/installation.html). The optional environment has separate CI on each supported OS. The core imports neither package at startup and performs no dataset downloads.
