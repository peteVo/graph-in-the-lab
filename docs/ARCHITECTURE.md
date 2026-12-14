# Proposed architecture

## Stack
React + TypeScript + Vite; Sigma.js/Graphology for visualization; Plotly (or similarly suitable plotting library with SVG export); Python + FastAPI + Pydantic; NetworkX initially, igraph as measured optional acceleration; NumPy/SciPy; SQLite; optional PyTorch/PyG and biology extras; Tauri desktop shell only after browser workbench is dependable. Verify licenses, platform compatibility and dependency versions during M00/M31. This is a proposed architecture, not implemented.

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
