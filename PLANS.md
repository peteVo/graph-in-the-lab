# graph-in-the-lab — Long-horizon roadmap

Work in dependency order. Independent tasks may run concurrently. Each milestone must meet docs/VERIFICATION.md and its specific acceptance gate. Update status to IN PROGRESS, BLOCKED, or DONE with evidence and SHA references in the development log. Dependencies below are minimum; inspect code before scheduling.

## Phase A — Core workbench

### M00 — Bootstrap and toolchain (DONE)
Dependencies: none. Create monorepo, pinned Python/JS dependencies, React/TypeScript/Vite, FastAPI, dev scripts, CPU-only setup, environment checks, formatting/lint/type checks, pytest/Vitest/Playwright and GitHub Actions Linux/Windows. Add license after verifying owner intent or defer license choice; document setup.
Gate: clean checkout starts frontend and local API, health smoke test, CI passes; no paid services.

### M01 — Graph schema and API (DONE)
Depends: M00. Stable node/edge IDs, directed/undirected, weighted/unweighted, multigraph and self-loop policy, typed attributes, schema validation, CRUD and immutable revision snapshots. Shared schemas, clear errors and deterministic ordering.
Gate: round-trip and edge-case tests including empty, disconnected and multigraph input; algorithms reject unsupported types explicitly.

### M02 — Interactive graph canvas (DONE)
Depends: M01. Sigma.js/WebGL rendering, pan/zoom, selection, create/delete/move/connect nodes, edge direction/weights, property panel, keyboard controls, undo/redo, minimap or overview, zoom-to-fit.
Gate: browser tests for editing/undo/redo, screenshot review and accessible alternate table view.

### M03 — Network generators (DONE)
Depends: M01,M02. Erdős–Rényi G(n,p), G(n,m), Barabási–Albert, Watts–Strogatz, stochastic block model, grids, trees, complete and custom graphs; size/parameters/seeds, previews and explanatory text.
Gate: invariants and seeded golden tests; empirical degree/density checks with justified tolerance, no misleading scale-free claim.

### M04 — Data import/export (DONE)
Depends: M01. CSV edge/node lists with column mapping, JSON, GraphML, GEXF, adjacency/edge lists; graph validation, encoding, duplicate handling, preview and error diagnostics. Export graph, attributes and optional positions.
Gate: lossless supported-format round trips, malformed/oversize input tests and clear incompatibility warnings.

### M05 — Layouts and visual exploration (DONE)
Depends: M02,M03. Force-directed, circular, grid, hierarchical and community layouts; size/color mappings, legends, labels, search, filters, ego networks, component selection, directed/weighted display, table sorting.
Gate: deterministic layout option, no frozen UI on benchmark fixtures, keyboard alternatives and visual regression.

### M06 — Persistence and project workspace (DONE)
Depends: M01,M04. SQLite-backed projects, revisions, metadata, saved views, autosave, recovery, backups, import/export portable project bundle, migrations, recent projects.
Gate: restart recovery, migrations, corrupt-file and backup restore tests; no silent data loss.

### M07 — Workbench UX and learning shell (DONE)
Depends: M02,M05,M06. Cohesive scientific-lab visual identity, light/dark theme, responsive panel layout, command palette, contextual help, onboarding, offline example gallery, accessibility, localization-ready strings.
Gate: new-user browser journey from blank project to saved graph; keyboard and contrast checks; real features not dummy screens.

## Phase B — Algorithms and network science

### M08 — Core graph analytics (DONE)
Depends: M01,M05. Degree distributions, density, connected/strongly connected components, clustering coefficients, assortativity, shortest-path statistics, diameter conventions, triangles, centrality (degree, closeness, betweenness, eigenvector), PageRank; tables and plots.
Gate: reference graphs and NetworkX/igraph parity where applicable; explicit disconnected/directed/weighted conventions.

### M09 — Animated graph algorithms (DONE)
Depends: M02,M08. BFS, DFS, Dijkstra, Bellman–Ford, A*, topological sort, minimum spanning tree, max flow/min cut, graph coloring. Step stream, play/pause/seek/speed, highlights, pseudocode, complexity and explanations.
Gate: each supported algorithm has known-answer and animation replay tests; reject invalid negative weights or cycles where required.

### M10 — Community and structure analysis (DONE)
Depends: M08. Louvain, label propagation, optional Leiden, modularity, community comparison, k-core, bridges, articulation points, motifs and bipartite structure; color groups and export membership.
Gate: planted-community tests with stochastic tolerances and reproducible seeds; handle degenerate networks.

### M11 — Simulation engine (DONE)
Depends: M01,M06. Generic time-step/event engine, seed handling, state snapshots, playback, progress, pause/cancel, bounded jobs, timeline and metrics. Separate simulation core from UI; record parameter and graph revisions.
Gate: known deterministic toy process, cancellation, replay, state conservation when applicable and persisted run recovery.

### M12 — Epidemic models (DONE)
Depends: M03,M11. SI, SIS, SIR, SEIR on network edges; homogeneous-mixing reference, infectious period, initial conditions, weighted-contact assumptions, vaccination, isolation, random and degree-targeted strategies; animated infection and time series.
Gate: no impossible states, zero-transmission and recovery limits, mass balance, seeded stochastic repetitions; clearly distinguish model parameters from real-world estimates.

### M13 — Diffusion and collective dynamics (DONE)
Depends: M11. Independent cascade, linear threshold, random walks, opinion dynamics and optional simple synchronization models; selectable seeds, thresholds, interventions and visual playback.
Gate: hand-verifiable small networks and boundary cases; documented update semantics.

### M14 — Robustness and resilience (DONE)
Depends: M08,M11. Random and targeted node/edge removal, static/adaptive degree or centrality ordering, largest component, connectivity, efficiency, percolation curves, recovery strategies.
Gate: analytically checkable path/star/complete graphs and paired-seed comparisons; distinguish original vs remaining denominator.

### M15 — Experiment designer and batch jobs (DONE)
Depends: M11,M12,M14. Parameter grids/ranges, factorial and sampled sweeps, network families, repetitions, seed strategy, run queue, progress, cancellation, CPU/memory limits, resumable jobs, experiment templates.
Gate: run a 3-family robustness experiment with independent repetitions; identical manifest rerun under pinned environment yields expected reproducibility.

### M16 — Statistics and comparative reports (DONE)
Depends: M15. Aggregates, uncertainty intervals, effect sizes, distributions, paired vs independent designs, bootstrap options, appropriate tests and multiple-comparison warnings; compare vaccination, topology and robustness.
Gate: validate against SciPy/reference fixtures; distinguish standard deviation/SE/CI and avoid pseudoreplication.

### M17 — Research export and reproducibility (DONE)
Depends: M15,M16. CSV/JSON result tables, SVG/PNG/PDF figures, publication-quality plot styling, notebook and standalone Python export, dependency/version manifest, dataset hashes, seeds, method metadata and project bundle.
Gate: execute generated notebook/script in clean environment, compare results with original within documented tolerances; export contains provenance.

## Phase C — Computational biology

### M18 — Biological data adapters and provenance (DONE)
Depends: M04,M06. Optional STRING, BioGRID, Reactome and UniProt adapters, identifier mapping, organism selection, evidence and confidence, caching, rate limits, offline fixtures, source versions and license notices. No mandatory keys; check terms before implementing.
Gate: mocked contract tests, opt-in live smoke where permitted, meaningful offline and API-failure behavior; no unlicensed datasets committed.

### M19 — Protein interaction workbench (DONE)
Depends: M10,M18. Search/import PPI networks, confidence/evidence filters, protein annotations, hubs, functional clusters, neighborhood exploration, enrichment where legitimate background sets and data available, export.
Gate: documented fixture analysis; correct identifier/species handling, adjusted p-values where applicable, no causal or clinical claims from associations.

### M20 — Gene regulatory networks (DONE)
Depends: M11,M18. Directed signed edges, activation/inhibition, Boolean network models with synchronous/asynchronous update rules, perturbations, attractor exploration on bounded networks; visualize regulation.
Gate: small known circuits, seed tests and explicit model assumptions; no unsupported biological inference.

### M21 — Metabolic network exploration (DONE)
Depends: M11,M18. Metabolite/reaction bipartite graphs, stoichiometric representation, directionality and pathway exploration, constrained toy flux analysis (optional COBRApy), perturbation comparison; distinguish topology from chemistry.
Gate: balanced toy pathway, feasible/infeasible flux fixtures, explain limits and no claim that removing a graph node predicts real physiology.

### M22 — Ecological and food-web dynamics (DONE)
Depends: M11,M14. Trophic direction, species attributes, predator-prey toy dynamics, extinction/removal cascades, biodiversity and stability indicators, scenario comparison.
Gate: conservation/positivity where applicable, reference predator-prey behavior, stated parameter assumptions.

## Phase D — Graph machine learning

### M23 — Graph datasets, splits and baselines (DONE)
Depends: M04,M15. Optional PyTorch/PyG environment, feature/label schemas, synthetic datasets and appropriately licensed public examples, transductive/inductive split choices, leakage-safe preprocessing; heuristic and classical baselines.
Gate: CPU smoke tests, deterministic splits, no train/test leakage, graceful missing-ML dependency path.

### M24 — Embeddings and graph clustering (DONE)
Depends: M23. Spectral embeddings, random-walk embeddings (e.g. node2vec), dimensionality reduction, embedding visualization, clustering comparison and export.
Gate: known structural fixture, reproducibility, honest metrics and out-of-sample limitations.

### M25 — GNN node classification (DONE)
Depends: M23. GCN, GraphSAGE and optional GAT; train/validation/test workflow, hyperparameters, loss curves, metrics, confusion matrix, node predictions, checkpoints, CPU defaults and optional GPU.
Gate: tiny seeded training fixture, baseline comparison, held-out metrics and cancellation; no claim that accuracy proves scientific validity.

### M26 — Link prediction, graph classification and autoencoders (DONE)
Depends: M24,M25. Common-neighbor/other baselines, GNN link predictor, graph-level classification, graph autoencoders, negative sampling, ranking metrics and visual prediction confidence.
Gate: held-out edges excluded from training message passing when protocol requires, graph-level disjoint splits, reproducible metrics.

### M27 — Reinforcement learning on graphs (DONE)
Depends: M11,M23. Small graph-based environments for navigation, resource allocation or network intervention; explicit state/action/reward, random/heuristic baselines, bounded training, reward and evaluation visualization.
Gate: validated toy environment transitions/rewards, seed-separated evaluation, no claims beyond simulation.

### M28 — Causal graph learning (DONE)
Depends: M08,M23. DAG editor, d-separation, synthetic structural causal models, observational/interventional simulation, basic discovery methods (PC on suitable data), uncertainty and assumptions, compare learned vs known synthetic graphs.
Gate: known DAG independence/intervention fixtures, report equivalence classes/latent-confounding limitations; never interpret ordinary graph associations as causality.

## Phase E — Productization

### M29 — Performance and scaling (DONE)
Depends: M05,M15,M25. Profiling on declared hardware, WebGL level-of-detail, batching, cancellable layout workers, memory bounds, backend job isolation and optional igraph acceleration. Benchmark small/medium/large sparse graphs, publish actual numbers.
Gate: no UI lockup on declared baseline fixture; documented limitations, regression budget and memory/cancellation tests.

### M30 — Security, privacy and accessibility (DONE)
Depends: M06,M18,M23. Threat model; loopback-only service by default, origin/token protections as needed, safe archive/XML parsing, no untrusted pickle or arbitrary notebook execution, dependency scans, offline defaults, accessible keyboard/table alternatives, data controls.
Gate: adversarial import fixtures, security and accessibility regression, no critical known unresolved release-blocking findings.

### M31 — Desktop distribution and release CI (DONE)
Depends: M07,M17,M29,M30. Tauri shell with managed local Python sidecar, portable web mode, Windows and Linux packaging, startup/shutdown handling, optional ML extras, documented updates, checksums, automated artifact smoke and release pipeline.
Gate: tested packaged startup and actual core journey on supported CI platforms; if OS signing or real hardware unavailable state exactly what is unverified. No fake installer links.

### M32 — Documentation, tutorials and final acceptance (DONE)
Depends: M19–M22,M24–M28,M31. Beginner walkthroughs, algorithm math and scientific references, biology/ML examples, API and developer docs, reproducibility tutorials, limitations, privacy, changelog, troubleshooting, README with verified quickstart and artifacts.
Gate: fresh clone + package smoke, all supported workflows and exported notebook checks, full test suite and remote CI on release SHA, no critical open bugs; record deferred optional limitations.

## Progress
M00–M32 are done. Application revision `7215283550755dd8714f1194da87491896d76c08` passed source, core package and optional CPU package checks on Windows and Ubuntu. See the [development log](docs/DEVELOPMENT-LOG.md) for verification evidence.
