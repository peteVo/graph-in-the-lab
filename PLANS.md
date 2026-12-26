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

## Phase F — Quality, Scientific Trust and Beta Readiness

Target **`v0.2.0-beta.1`**. Start with M33. M34 and M35 can investigate the same baseline independently. Finish all three critical milestones before expanding the product. M36 and M37 can then proceed in parallel. Use M38 to decide whether to offer the candidate publicly under the [beta verification criteria](docs/VERIFICATION.md#public-beta-decision).

### M33 — Usability and visual design audit (DONE)

**Critical · Depends on M32.** Walk through the five [audience journeys](GOAL.md#audiences-and-user-journeys) and inventory every screen. Start with a blank library and follow a beginner through generating a network, running an experiment, interpreting the result and reopening saved work. Check discoverability, visual hierarchy, terminology, controls, empty states, errors and recovery. Include keyboard navigation, the table alternative, both themes and narrow screens.

**Acceptance criteria**

Record each finding with severity, steps and screenshots. Fix blockers, compare before and after, and cover the corrected journeys with browser tests. Document the tasks to observe with first-time users in M38.

### M34 — Independent scientific review (DONE)

**Critical · Depends on M32.** Map each method to its equations, assumptions, reference and implementation. Follow [scientific methodology](docs/SCIENCE.md). Prioritize path costs and denominators, simulation update order, independent versus paired repetitions, biological evidence, ML leakage and causal claims. Check what the interface and exported notebooks tell users as well as the calculations.

**Acceptance criteria**

Have a reviewer independent of the original implementation check each area. Record the reviewer, reference calculation, fixtures, tolerances and discrepancies. Reproduce key results without calling the workbench routine under review. Resolve findings that could change a conclusion and add regression tests. Identify any areas still awaiting independent review.

### M35 — Performance and stability (DONE)

**Critical · Depends on M32.** Investigate the [observed rendering stalls](docs/PERFORMANCE.md) by separating input delay, layout execution, transfer and rendering. Repeat the 240, 1,000 and 10,000-node sparse fixtures on documented Windows and Linux hardware. Compare cold and warm runs, isolated and competing workloads, and browser and native behavior. Exercise cancellation, interrupted batches and recovery.

**Acceptance criteria**

Publish before-and-after timings, frame gaps, memory measurements and failures with the hardware and build identifiers. Meet the existing baseline and memory budgets, verify saved work survives interruption and document practical limits on larger graphs.

### M36 — Installers, signing and durable distribution (BLOCKED)

**High · Depends on M33–M35.** Prepare Windows and Linux installers alongside portable builds. Include the owner-approved Apache-2.0 license for project code, check third-party notices, arrange signing outside the repository and prepare GitHub Releases assets, checksums, release notes and rollback instructions.

**Acceptance criteria**

On physical Windows and Linux systems, verify the candidate's signatures and checksums, clean install, offline launch, save and reopen, update, backup restore and uninstall. Record any missing credentials or hardware explicitly. Use the tested candidate for the pilot and defer public release until the M38 decision.

### M37 — Real-world datasets and guided projects (DONE)

**High · Depends on M33–M35.** Select small, appropriately licensed datasets for guided network science, biology and ML projects. Build on the [offline labs](docs/TUTORIALS.md). Give each project a research question, source version, license, checksum, preprocessing steps, expected result and interpretation limits.

**Acceptance criteria**

Reproduce each project from a clean checkout and a packaged build. Check permissions before redistribution, supply an offline alternative for restricted or live sources and verify exported results against the documented expectations.

### M38 — Student and researcher pilot (BLOCKED)

**High · Depends on M36 and M37.** Run an opt-in pilot with students and researchers using the packaged candidate. Observe the M33 tasks without coaching, then a guided project. Record completion, time, requests for help, errors and how participants interpret the output. Collect minimal feedback without default telemetry.

**Acceptance criteria**

Summarize anonymized observations by task and audience, including unsuccessful attempts. Fix and retest blockers. Record a release or hold recommendation against the [beta criteria](docs/VERIFICATION.md#public-beta-decision). Publish the approved build and checksums through GitHub Releases only after owner authorization.

## Phase G — Outreach and localization

On 2026-12-24 the owner authorized M39 and M40 to proceed independently before the pilot. Neither gates the first beta. Keep the site private, signing and manual device checks deferred, and the M38 release decision intact. Record what automated tests establish separately from human review.

1. Build the public-facing site locally with a reproducible interactive example, two tutorials, platform requirements, privacy, limitations and an accurate release status. Check desktop and mobile layouts, keyboard access, accessibility and numerical examples against the workbench. Link binaries only after authorized publication and checksum verification.
2. Add a language selector, English fallback and German and Vietnamese resources. Translate controls, validation and help across the workbench. Keep project contents and wire formats stable. Exercise language switching, long labels, keyboard navigation, seeded comparisons and machine-readable exports. Defer fluent-reader sign-off.
3. Investigate remaining large-graph stalls using the M35 fixtures. Profile main-thread work separately from graph computation and browser teardown. Preserve scientific results, cancellation and timing budgets. Record remaining limitations.

### M39 — Public website, demonstrations and tutorials (BLOCKED)

**Medium · Depends on M33 and M37.** Prepare a public site with a short demonstration, beginner and research tutorials, platform requirements, verified downloads, privacy information and known limitations.

**Acceptance criteria**

Test accessible navigation on desktop and mobile, replay demonstrations against the named release and verify that download links and checksums match published assets.

### M40 — German and Vietnamese localization (BLOCKED)

**Medium · Depends on M07 and M33.** Move remaining user-facing strings into translation resources. Review German and Vietnamese scientific terminology, labels, validation messages, help, numbers and units. Preserve stable identifiers and machine-readable data across locales.

**Acceptance criteria**

Review both translations with fluent readers. Test fallback to English, text expansion, keyboard flows and the same seeded project in all three languages. Verify that locale changes preserve saved parameters and numerical results.

## Completed milestone summary

| Milestones | Delivered | Evidence |
| --- | --- | --- |
| M00–M07 | Toolchain, schema, canvas and table editing, generation, files, layouts, local projects and learning workspace | [Workbench](docs/WORKBENCH.md) |
| M08–M17 | Analytics, algorithm playback, structure, simulation, diffusion, robustness, experiments, comparative statistics and reproducible exports | [Science](docs/SCIENCE.md) and [research export](docs/RESEARCH-EXPORT.md) |
| M18–M22 | Biology data provenance, interaction analysis and educational circuit, balance and ecology models | [Biology sources](docs/BIOLOGY-SOURCES.md) |
| M23–M28 | Dataset splits, embeddings, baselines, graph learning, navigation and qualified causal examples | [Graph learning](docs/GRAPH-LEARNING.md) |
| M29–M35 | Scaling, privacy, accessibility, packaging, tutorials, usability, independent scientific checks and performance measurements | [Verification](docs/VERIFICATION.md) and [performance](docs/PERFORMANCE.md) |
| M37 | Offline projects for Vermont, Iris and Wine with source records | [Guided projects](docs/TUTORIALS.md#guided-projects-with-real-observations) |

The expansion starts with 37 complete milestones. The release gates for M36, M38, M39 and M40 remain open. No manual evidence can be inferred from hosted tests.

## Phase H — Experiments and research

The 2026-12-26 expansion includes all 150 [backlog items](docs/EXPANSION.md). Work in dependency order, including M53 before M52. Keep the earlier verified beta candidate separate from new builds. Each milestone needs the listed checks, the common [verification requirements](docs/VERIFICATION.md) and evidence for its entire range before closure. A completed slice may ship independently.

### M41 — Experiments on saved graphs (DONE)

Depends on M06, M14, M15. Backlog 001–003, 031–040, 111.

Freeze a saved revision, enumerate edge and node failures, compare scenarios, budgets, recovery and grouped disruptions, then separate process variation from network variation.

**Acceptance criteria**

Use the bridge fixture, disconnected graphs and empty inputs. Reproduce the exact output from the immutable snapshot after editing the original. Check cancellation, bounds, stale results and navigation.

### M42 — Revision comparison and branching (IN PROGRESS)

Depends on M06, M05. Backlog 005–008, 021–030, 081.

Show separate topology, property and layout changes, branch scenarios, compare synchronized views, support bulk editing and annotations, and recover divergent edits.

**Acceptance criteria**

A coordinate-only edit produces zero structural changes. Branch creation, rollback and import preserve parent revisions and identifiers.

### M43 — Results and scientific interpretation (IN PROGRESS)

Depends on M16, M17. Backlog 041–050, 091–100.

Explain units, uncertainty and missing runs. Add explicit questions, paired comparisons, sensitivity, convergence, resampling, linked views, figures and print output.

**Acceptance criteria**

Test matched and independent fixtures, missing data, zero variance and deterministic repeats. Verify accessible numeric alternatives and export fidelity.

### M44 — Portable research studies (IN PROGRESS)

Depends on M06, M17, M41. Backlog 051–060.

Bundle selected work and evidence, inspect and reproduce offline, explain discrepancies, retain notes, provenance and citations, and migrate older studies.

**Acceptance criteria**

A second installation can inspect the chosen study without executing imported code. Reject modified records and exclude unrelated library content.

## Phase I — Data, teaching and network science

### M45 — Data import and cleaning (PLANNED)

Depends on M04, M06. Backlog 011–020.

Save recipes, type columns, audit joins, review corrections, import matrices and refresh sources.

**Acceptance criteria**

Keep identifiers and raw values stable across locales. Rejected rows are traceable and invalid updates leave projects unchanged.

### M46 — Algorithm comparison (PLANNED)

Depends on M08, M09. Backlog 061–070.

Synchronize traces, show state and work counts, teach ties and counterexamples, add components, matching and route alternatives.

**Acceptance criteria**

Check trace events against small hand solutions. Verify keyboard replay and equal-cost ties without relying on elapsed animation time.

### M47 — Network statistics and reference models (PLANNED)

Depends on M08, M10, M16. Backlog 071–080.

Add reference ensembles, stability, mixing, structural roles, personalized ranking, spectral analysis and small pattern counts.

**Acceptance criteria**

Verify exact tiny cases, explicit null hypotheses, reproducible samples, edge restrictions, convergence limits and uncertainty.

### M48 — Performance, recovery and access (PLANNED)

Depends on M29, M30, M35. Backlog 009, 131–140.

Allow useful work while rendering, profile heavy stages, add level of detail, recovery rehearsal, storage management, diagnostics and nonvisual playback.

**Acceptance criteria**

Preserve existing budgets. Repeat 240, 1000 and 10000 node fixtures, interruption and recovery checks, keyboard workflows and language regressions.

## Phase J — Time, courses and graph learning

### M49 — Temporal networks (PLANNED)

Depends on M42, M45. Backlog 082–086.

Import ordered events with time semantics, brush windows and analyze dynamic reachability, group change and burstiness.

**Acceptance criteria**

Use fixtures where static reachability fails in time. Verify tied timestamps, window boundaries and observation gaps.

### M50 — Interactive courses (PLANNED)

Depends on M07, M32, M37. Backlog 004, 010, 112–120, 121–130.

Provide offline assignments, instructor views, hints, variants, explanations and peer review across guided projects.

**Acceptance criteria**

Verify valid alternative answers, independent student copies, reset safety, accessible controls and separate instructor keys.

### M51 — Graph learning experiments (PLANNED)

Depends on M23–M28, M43. Backlog 101–110.

Retain individual reports, compare fair splits and ablations, inspect calibration and errors, and teach message passing.

**Acceptance criteria**

Verify migration and split separation, prohibit target leakage, preserve CPU baselines and compare with hand calculations.

## Phase K — Interoperability and extensions

### M52 — Visual workflows (PLANNED)

Depends on M45, M53. Backlog 143–145.

Represent validated recipes as data, then add a visual editor with bounded formulas, preview and cancellation.

**Acceptance criteria**

Run identical recipes in the workbench and CLI. Reject cycles, invalid types, unbounded operations and executable input.

### M53 — Python SDK and command line (PLANNED)

Depends on M17, M41, M44. Backlog 141–142.

Expose versioned validation, planning, execution, comparison and export using the workbench implementations.

**Acceptance criteria**

Use the same fixtures through Python, CLI and application. Check stable IDs, exit codes, error handling and machine-readable parity. Implement before M52.

### M54 — Geographic and multilayer networks (PLANNED)

Depends on M45, M49. Backlog 087–090.

Support multiple edge types, coordinates and travel costs, accessibility analysis and group relationships.

**Acceptance criteria**

Check projection losses, coordinate units, layer-specific routes and offline operation with licensed examples.

### M55 — Community lessons and datasets (PLANNED)

Depends on M37, M50. Backlog 146–149.

Add an offline catalog, provenance requirements, validation tools, declarative extensions and multilingual help search.

**Acceptance criteria**

Validate a new pack and reject malformed, unsafe or uncredited inputs. A clean core build works with zero packs.

### M56 — Optional local research assistant (PLANNED)

Depends on M43, M44, M55. Backlog 150.

Ground explanations in selected evidence and documented definitions. Offer deterministic explanations when the optional local model is absent.

**Acceptance criteria**

Verify citations and figures against the report, test refusal of unsupported claims and confirm zero external data transfer and equivalent core functionality without the model.

## Progress

The Windows module-resolution [correction](docs/DEVELOPMENT-LOG.md#2026-12-26--case-insensitive-module-resolution) passed [CI](https://github.com/peteVo/graph-in-the-lab/actions/runs/51917487117) and [portable builds](https://github.com/peteVo/graph-in-the-lab/actions/runs/51917487077) on both systems at `3b96f22`.

M41 passed [CI](https://github.com/peteVo/graph-in-the-lab/actions/runs/51946992321) and [portable builds](https://github.com/peteVo/graph-in-the-lab/actions/runs/51946992286) on Windows and Ubuntu at `d80e679`. This brings the completed count to 38. The [saved-network workflow](docs/WORKBENCH.md#find-a-single-point-of-failure) covers input checks, one-link design, explicit node matching, grouped failures, matched repair and nested variation.

M42 has local evidence for [recovery, selection and comparison](docs/WORKBENCH.md#reopen-and-compare-work). Check its hosted jobs before closure. M43 and M44 remain in progress. Continue with primary comparisons, duplicate evidence, resampling, linked views and figure exports. The [backlog](docs/EXPANSION.md) tracks the remaining scope. Keep the existing beta candidate separate.

M00–M32 are done. Application revision `7215283550755dd8714f1194da87491896d76c08` passed source, core package and optional CPU package checks on Windows and Ubuntu. See the [development log](docs/DEVELOPMENT-LOG.md) for verification evidence.

M33 [usability review](docs/UX-AUDIT.md) and M34 [independent review](docs/SCIENCE.md#m34-independent-review) passed CI and portable builds at `389727a`. M35 [performance and stability](docs/PERFORMANCE.md#hosted-packages-at-8f86ea2) passed at `8f86ea2`. Larger graphs still have visible stalls. The [Omarchy trace](docs/PERFORMANCE.md#chromium-compositor-timing-on-2026-12-24) identified browser cleanup during one baseline stall. Both full offline suites passed after isolating the timing tests.

M37 [guided projects](docs/TUTORIALS.md#guided-projects-with-real-observations) passed from source and packaged builds. At `51db33a`, all Windows and Ubuntu source, core and optional CPU jobs passed. The [staging check](https://github.com/peteVo/graph-in-the-lab/actions/runs/51659135406) and local verification matched all 22 unsigned files. Both hosted Linux installers passed the offline Omarchy checks, including two menu launches, an edit after upgrade, preserved direction and labels, and separate restores of the original revision before and after rollback.

M39 has a [local preview](docs/SITE.md) with the interactive bridge example and two tutorials. Source and portable checks passed on Windows and Ubuntu at `ad301fb`. Replay on the selected release, authorization to deploy and verification of published assets remain pending.

M40 adds English, German and Vietnamese to the workbench. Automated checks compare the seeded graph, exported analysis, experiment runs and replay cursor across all three languages. The [resize fix and language checks](docs/DEVELOPMENT-LOG.md#2026-12-26--contain-the-graph-during-a-viewport-change) passed on Windows and Ubuntu at `5dbec43`. All 22 unsigned files passed [candidate verification](https://github.com/peteVo/graph-in-the-lab/actions/runs/51865358312). Unrecognized service diagnostics retain their original wording. [Fluent review](docs/VERIFICATION.md#check-the-workbench-languages) of both translations remains pending.

**Hold the beta.** M36 needs a resolution for the [unfiltered dependency audit](docs/SECURITY.md#pillow-imagemath-advisory), an approved external signer and [signed verification on physical Linux and Windows](docs/DISTRIBUTION.md). The owner will set up signing and deferred physical Windows testing to a second PC. M38 needs M36 and consenting participants. The [pilot field guide](docs/PILOT.md) is ready. No pilot data or publication approval is available. Fluent review can proceed independently of the pilot.
