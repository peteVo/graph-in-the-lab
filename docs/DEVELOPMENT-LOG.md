# Development log

## 2026-12-14 — Roadmap initialization
- Owner selected the application name graph-in-the-lab.
- Defined M00–M32 and provider-neutral development workflow, model policy, architecture, methods and verification.
- Repository was initially empty. Planning only; no application, test suite, CI or packages implemented yet.
- Next: verify runtime model mapping and start M00. Record actual commands and results here.

## 2026-12-14 — Model policy clarification
- Codex: GPT-6.2 Sol orchestrator and GPT-6 Luna subagents; Antigravity: Neon orchestrator and Hydrogen subagents. These are separate native pairings, not aliases or a cross-provider spawning requirement. No other models authorized. Runtime availability remains unverified.

## 2026-12-14 — M00 started

- The Codex turn metadata identifies the active orchestrator as `gpt-6.2-sol`. The available model list includes `gpt-6-luna`. No subagents assigned for M00.
- The initial worktree on `master` was clean. The remote branch matched `ef2c554f8aa38fb49c45c9102329b778904d254b`, had no branch protection, and reported no GitHub Actions runs.
- Established the Python and npm lockfiles and added a loopback API, browser startup check, local tooling and Linux and Windows CI. `npm run check:env` passed on Linux with Node.js 26.13.1, npm 11.20.0, uv 0.13.12 and Python 3.14.10.
- Linux local gates passed with exit status 0. `uv lock --check`, `uv sync --locked --offline` and `npm ci --no-audit --no-fund` verified the lockfiles and installed the dependencies. `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy` and `uv run --locked pytest` passed, with 1 API test. `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` and `npm run build` passed, with 2 UI unit tests and a production build. `npm audit --omit=dev` reported 0 known vulnerabilities.
- Both documented development entry points started. The web root, proxied health endpoint and direct health endpoint returned HTTP 200. `npm run test:e2e` passed its real API Chromium test. Reviewed the connected screen at 1280 × 720 and 390 × 844. Screenshots are available through the Playwright report and configured as CI artifacts.
- License selection is deferred to the owner. Windows verification is pending GitHub Actions. Next, push the locally validated bootstrap and verify both CI jobs on its commit before M01.

## 2026-12-14 — M00 Windows checkout fix

- The [first CI run](https://github.com/peteVo/graph-in-the-lab/actions/runs/49299557556) for `715fecfbe36adfd046a4215fd616b198ce444bbe` passed on Ubuntu. Windows passed setup, installation, API checks and web lint, then failed `npm run format:check` because its Git checkout converted source files to CRLF.
- Set LF checkout line endings for text files in `.gitattributes`. `npm run format:check` and `git diff --check` passed locally. Next, confirm Windows and Ubuntu on the fix commit.

## 2026-12-14 — M00 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49299904283) passed on Ubuntu 24.04 and Windows 2025 for `3100e0109d065a98707fb5c123758b369ef41811`. Each clean runner installed the locked dependencies, passed environment, lint, formatting and type checks, ran 1 pytest and 2 Vitest tests, built the web app, ran 1 Chromium smoke test against the real loopback API, and uploaded the Playwright report and screenshots.
- A fresh Linux clone with `core.autocrlf=true` retained LF source files. `npm run check:env`, `uv sync --locked --offline`, `npm ci --prefer-offline --no-audit --no-fund`, `npm run format:check`, `npm run build` and `npm run test:e2e` exited 0.
- The project license remains pending owner selection. M01 starts with the canonical graph schema, in-memory revisions, and generated web contracts. M06 will add durable project storage.

## 2026-12-14 — M01 locally verified

- Implemented strict graph validation, deterministic revision snapshots, and CRUD on the local API. Graph edits use revision preconditions to prevent lost writes. Coordinate and attribute data survive a round-trip. Graph storage is process-local pending M06.
- `npm run contracts` generated OpenAPI and TypeScript contracts from the API with the [Hey API TypeScript plugin](https://heyapi.dev/docs/openapi/typescript/plugins/typescript). `npm run contracts:check` passed. A clean `npm ci --no-audit --no-fund` passed. Two scoped overrides in `package.json` pinned patched generator dependencies, and `npm audit` reported 0 known vulnerabilities on the resolved tree.
- On Linux, `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, and `uv run --locked pytest` all exited 0. The suite passed 30 tests covering empty and disconnected graphs, directed and undirected semantics, signed multigraph weights, malformed inputs, immutable snapshots, and two competing writers.
- `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`, and `git diff --check` all exited 0. Passed 2 Vitest and 2 Playwright tests. The browser suite exercised actual graph creation, replacement, stale update rejection, history retrieval and deletion through the web origin, alongside the startup screenshot test.
- Next, push the graph API and check Linux and Windows CI on the pushed SHA. M02 adds visual and keyboard graph editing.

## 2026-12-14 — M01 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49302194186) passed on Ubuntu 24.04 and Windows 2025 for `3910a864d33e8d5bb34d4f699cca4af73f5a28d2`. Both jobs passed contract regeneration, verification, build and the Playwright workflow, and uploaded the reports.
- M02 starts with a Sigma.js editor, a keyboard-operable data table, graph settings and property editing, undo and redo, and a preview of the visible graph region. It uses M01 revisions for saving.

## 2026-12-14 — M02 locally verified

- Added the [Sigma.js WebGL editor](https://www.sigmajs.org/reference/sigma-api/) and Graphology using pinned MIT-licensed packages. The editor supports canvas creation, selection, dragging, pan and zoom, fit, overview, node and edge editing, and undo and redo. The Inspector and data table support editing with the keyboard, including when WebGL is unavailable. Graphs save and reopen through M01 revisions while the API process runs.
- The Linux full suite passed `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, Python lint, format, type checks and `uv run --locked pytest` (30 tests), `npm run contracts:check`, web lint, format and types, `npm test` (4 tests), `npm run build`, `npm run test:e2e` (5 tests), and `git diff --check`. The clean `npm ci --no-audit --no-fund` passed and `npm audit` reported 0 known vulnerabilities.
- Reviewed desktop and mobile captures of the synthetic example, the data table, and a directed graph with a signed edge weight. Fixed camera sizing, registered directed arrowheads and curved parallel edges, and confirmed the recaptured directed graph showed the arrowhead and signed weight. After the rendering changes, web lint, formatting, types, 4 Vitest tests, the production build and 5 Playwright tests passed again.
- Next, complete the independent visual review, push the milestone, and verify both CI jobs. M03 adds seeded network generation.

## 2026-12-14 — M02 example legend

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49306238321) passed on Ubuntu 24.04 and Windows 2025 for `d9f8b7165e8b90125ae91c822c441e50d97fcbe3`.
- The GPT-6 Luna design review confirmed that the directed edge shows its arrow and weight and requested a legend for the sample groups. Added West and East labels and an Unassigned label for edited samples that contain ungrouped nodes. Recaptured and checked the desktop and mobile workbench. `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (4 tests), `npm run build`, `npm run test:e2e` (5 tests), and `git diff --check` exited 0.
- Next, verify the legend commit on Linux and Windows before closing M02.

## 2026-12-14 — M02 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49306901674) passed on Ubuntu 24.04 and Windows 2025 for `a39ffbdb0ff3db45ad47d1271d0792c4d4185ea6`. Both jobs ran the full verification workflow and uploaded the Playwright reports.
- The GPT-6 Luna reviewer confirmed the legend finding was resolved in the new desktop and mobile captures. The alternate data table, editing with no WebGL, and M01 revision-based saving are verified. Durable project storage is planned in M06.
- M03 generator work is next. M04 backend format work started independently in disjoint files after its M01 prerequisite passed.

## 2026-12-14 — M03 locally verified

- Implemented the five stochastic network models, the grid, balanced tree and complete graph families, and a custom graph preview. Built-ins use NetworkX 3.6.1 and record parameters, seed and dependency versions in the result. The preview is read-only until applied to a draft or explicitly saved. Added paged tables so large previews do not render every row at once.
- On Linux, `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, Ruff lint and format checks, and mypy passed on the M00–M03 files. `uv run --locked pytest tests/test_health.py tests/test_graph.py tests/test_graph_api.py tests/test_generators.py` passed 59 tests. This includes 29 generator cases covering all seeded families, structural counts and settings, malformed requests, exact repeatability, and density and per-node degree compared with binomial expectations across 80 independent seeds.
- `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (4 tests), `npm run build`, `npm run test:e2e` (7 tests), and `git diff --check` exited 0. Chromium rejected invalid parameters, regenerated the same seeded topology, paged a dense preview, and saved the accepted graph through the real API. Reviewed desktop and mobile preview screenshots.
- A GPT-6 Luna scientific review found no material correctness issue. Clarified 1-based block labels and added explicit assertions for the family, parameters and Python version stored in the provenance.
- Next, push M03 and verify Linux and Windows CI. Continue the independent M04 file work.

## 2026-12-14 — M03 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49310207881) passed on Ubuntu 24.04 and Windows 2025 for `df1f5bd40403e7ecefb59ab9fc53d707ca09bed0`. Both jobs passed the clean installs, API and web checks, real browser integration tests and artifact upload.
- M04 import/export integration is next. M05 layout methods can proceed independently after M02 and M03 verification.

## 2026-12-15 — M04 locally verified

- Implemented local import, preview and download for mapped CSV, Graph JSON, GraphML, GEXF and plain lists. The preview reports compatibility and validation diagnostics. The API limits the upload body and file sizes and disables native telemetry.
- `uv run --locked ruff check backend tests`, `uv run --locked ruff format --check backend tests`, `uv run --locked mypy`, `npm run contracts:check`, web lint, format, types and `git diff --check` exited 0. `uv run --locked pytest --ignore=tests/test_layouts.py` passed 91 tests, excluding the independent M05 layout work. The suite covered lossless JSON and XML round trips, mapped CSV, decode failures, malformed and oversized inputs and bounded warnings.
- `npm test` (4 tests), `npm run build` and `npm run test:e2e` (8 tests) exited 0. Chromium rejected an incorrect mapping, previewed a Windows-1252 upload, downloaded Graph JSON and verified its contents. Reviewed desktop and mobile captures directly after the Luna reviewer reached its usage limit.
- Next, verify Ubuntu and Windows on the M04 commit. M05 still needs API and workbench integration. The Luna workers reached their usage limit, so Sol is continuing integration directly.

## 2026-12-15 — M04 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49565574675) passed on Ubuntu 24.04 and Windows 2025 for `35d1f293356686feab6f5a02b4c7d105c891dd11`. Both operating systems passed the browser workflow.
- Continue M05 with layout, filtering and visual exploration tests. M06 project persistence can begin after M04.

## 2026-12-15 — M05 locally verified

- Added five deterministic layouts with a bounded force computation. The workbench offers search, edge weight thresholds, component and ego views, node color and size mappings, legends, label controls, and sortable node and edge tables. Layouts preserve graph topology.
- On Linux, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short` (125 tests), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (6 tests), `npm run build`, `npm run test:e2e` (10 tests), and `git diff --check` exited 0.
- Reviewed the Chromium capture at a 1280 × 900 viewport after preserving mapped colors and sizes for selected nodes. Chromium on Linux rendered 37 frames over 603.7 ms with a maximum gap of 16.8 ms during the force layout test on 240 nodes and 449 edges. A six-worker run exceeded the frame-gap budget under local contention. The browser suite now runs with two workers. This fixture verifies responsiveness at the documented force workload.
- Next, verify Ubuntu and Windows on the M05 implementation commit. M06 SQLite storage and migrations are in progress.

## 2026-12-15 — M05 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49570094119) passed on Ubuntu 24.04 and Windows 2025 for `7bf28938c63ea8e1be6f56adba4a3dfa873c0b6c`.
- M06 project persistence, migration, autosave and recovery are next. M08 analytics can begin independently with M05 verified.

## 2026-12-15 — M06 locally verified

- Added SQLite-backed projects with immutable revisions, metadata, recently opened ordering, saved views, versioned autosave, draft recovery, checksummed project bundles and consistent library backups. The API migrates supported databases transactionally and rejects corrupt files at startup. Browser tests use an isolated temporary database.
- `npm run check:env`, `uv lock --check`, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short` (129 tests), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (6 tests), `npm run build`, and `git diff --check` exited 0 on Linux. The Python suite exercised a legacy database migration, startup failure on a corrupt file, competing writers, restore from the downloadable backup, and bundle integrity checks. Starlette emitted a test-client dependency deprecation warning.
- `npm run test:e2e` passed all 11 Chromium tests. The project workflow recovered an autosaved draft after reload, persisted a named view and metadata, imported the downloaded bundle as a new project, and checked the downloaded SQLite header. The editor keyboard test now waits for draft recovery before focusing New graph. Reviewed project settings captures at 1280 and 390 pixels.
- Draft lookup depends on the original browser profile and origin. A library backup preserves drafts and revisions. Next, verify Ubuntu and Windows on the M06 implementation commit, then continue M07. M08 analysis conventions are being drafted independently.

## 2026-12-15 — M06 CI contention fix

- The [implementation CI run](https://github.com/peteVo/graph-in-the-lab/actions/runs/49572454316) on `5e7019a27bd096f8dc73e41a372dbd96e4d8d576` passed the Ubuntu project workflow. The existing force-layout benchmark reached a 1,549.9 ms frame gap during a two-worker browser run and failed its 600 ms limit.
- Configured one browser worker to isolate the SwiftShader benchmark from concurrent pages. `npm run format:check`, `git diff --check` and `npm run test:e2e` passed locally. Chromium passed all 11 tests. The benchmark recorded 38 frames over 860.7 ms with a 266.7 ms maximum gap under the existing 600 ms limit. The implementation run passed on Windows. The follow-up commit still needs CI verification on both platforms.

## 2026-12-15 — M06 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49573459466) passed on Ubuntu 24.04 and Windows 2025 for `d491c6b31a497e12a99462f6ecd7307a863725ff`. Both jobs passed the isolated Chromium regression, including the project workflow and force-layout benchmark.
- M07 is next. M08's independent core analytics, typed API and workbench panel are integrated locally and still need browser verification.

## 2026-12-15 — M08 locally verified

- Added bounded exact analysis for degree distributions, density, clustering, triangles, assortativity, connected components, directed distances, four centralities and PageRank. The workbench analyzes the full graph or the visible nodes and edges. The analysis guide specifies projection rules, undefined results, units, limits and numerical methods.
- `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short` (141 tests), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (6 tests), `npm run build`, and `git diff --check` exited 0 on Linux. Reference tests checked NetworkX parity where available, decimal shortest-path ties, directed inward closeness and a closed-form PageRank result. The existing Starlette test-client deprecation warning remains.
- `npm run test:e2e` passed all 12 Chromium tests. The weighted fixture verified reachability, undefined diameter, a real degree plot, a sortable metrics table and rerunning on the filtered graph. Reviewed the desktop analytics capture. Exact analysis rejects requests above the documented work budget.
- Next, verify Ubuntu and Windows on the analytics commit. M07 workbench controls are in progress.

## 2026-12-15 — M08 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49574889775) passed on Ubuntu 24.04 and Windows 2025 for `6dd200ace18cc687e870707191138c39d3a934d9`. Both platform jobs passed the typed contracts, backend reference tests and Chromium regression.
- M07 continues with the first-graph journey and theme verification. M09 algorithm traces can begin independently with M02 and M08 verified.

## 2026-12-15 — M07 locally verified

- Added system, light and dark themes with matching canvas colors, a keyboard command palette, guided graph creation, contextual help and three built-in examples. Consolidated the shell's new strings in an English catalog.
- `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short` (141 tests), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (6 tests), `npm run build`, and `git diff --check` exited 0 on Linux. `npm run test:e2e -- workbench.spec.ts` passed both workbench tests. The full `npm run test:e2e` passed all 14 Chromium tests.
- The browser tests checked command search and focus restoration, created two nodes and an edge through the guide, saved the first graph, and confirmed mobile layout and offline examples. Both themes met the checked WCAG 2.2 ratios of 4.5:1 for text and 3:1 for focus and input boundaries. Reviewed the desktop guide and dark mobile captures. The force-layout regression recorded 37 frames over 609.8 ms with a 16.8 ms maximum gap.
- The contrast verification covers representative workbench controls. Next, verify Ubuntu and Windows on the workbench commit. M09 trace code is in progress independently.

## 2026-12-15 — M07 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49577124774) passed on Ubuntu 24.04 and Windows 2025 for `6d3aea5b8f2869c4fb3fd05e9db1cc66e1a43669`. Both jobs passed the workbench and the full Chromium regression.
- Continue M09 with the algorithm playback browser workflow and end-to-end verification.

## 2026-12-15 — M09 locally verified

- Implemented nine deterministic algorithm traces with bounded inputs and steps. The workbench replays recorded node and edge changes, highlights the corresponding pseudocode line, and presents the result beside the canvas. Path and flow methods use exact decimal costs internally. Invalid weights and reachable negative cycles produce actionable API errors.
- `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short` (153 tests), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (7 tests), `npm run build`, and `git diff --check` exited 0 on Linux. Known-answer fixtures verified all methods and terminal replay marks, including a reverse residual augmentation and NetworkX maximum-flow parity. The existing Starlette test-client deprecation warning remains.
- `npm run test:e2e -- algorithms.spec.ts` passed the targeted workflow. The final `npm run test:e2e` passed all 15 Chromium tests. The browser compared shortest-hop and weighted paths, exercised play, pause, speed and seek, and verified the highlighted pseudocode and focus restoration. Reviewed the capture with the selected 5 km path and trace details beside the canvas.
- Next, verify Ubuntu and Windows on M09. M10 community and structure analysis can proceed independently from M08.

## 2026-12-15 — M09 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49579243366) passed on Ubuntu 24.04 and Windows 2025 for `40acfb8fecfd1b0ae90338bffdfb848d1384f7af`.
- Resumed from that commit with the M10 structure API, optional Leiden pins, generated contracts and reference fixtures present as work in progress. The Codex turn metadata still identifies GPT-6.2 Sol. Existing Luna agents remain at their usage limit, so Sol continues directly. Next, finish the structure workflow and verify community coloring and export.

## 2026-12-15 — Codex orchestration and M10 local verification

- The owner authorized GPT-6.3 Astra in addition to GPT-6.2 Sol. The current turn metadata identifies `gpt-6.3-astra`. Codex subagents remain limited to GPT-6 Luna. The earlier workers reached their usage limit, so Astra resumed directly. After `git fetch origin`, master matched `b682b900089de613c18e09ea46ee003c371befe7` with [passing CI](https://github.com/peteVo/graph-in-the-lab/actions/runs/49630012210).
- Added seeded Louvain and label propagation, optional Leiden, modularity and partition comparisons, projected bridges and articulation points, cores, bipartite sides and induced triples. The Structure panel supports community colors and CSV membership. Six planted graph seeds met the minimum mean adjusted Rand scores of 0.92 for Louvain and 0.85 for label propagation. These checks cover the documented synthetic setting only.
- On Linux, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv sync --locked --offline`, `uv run --locked pytest --tb=short` (163 passed, optional Leiden skipped), `uv run --locked --extra leiden pytest tests/test_structure.py` (11 passed), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (7 passed), `npm run build` and `git diff --check` exited 0. The Starlette test-client deprecation warning remains.
- `npm run test:e2e -- structure.spec.ts` passed. The retained report from `npm run test:e2e` confirms all 16 Chromium tests passed with no skips or retries. Reviewed the community colors and bridge details, and verified the exported CSV contained all eight nodes with seed 19.
- Next, verify both operating systems on the M10 commit. The M11 token walk, simulation schema, store and methods guide remain local while worker and replay integration proceeds.

## 2026-12-15 — M10 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49632518586) passed on Ubuntu 24.04 and Windows 2025 at `9be06047d74bc65a63702902f3e334979605d86e`, including the optional Leiden test and Chromium workflow on both platforms. This push includes the owner-approved orchestration change in `a11ffda`.
- Continue M11 with the workbench timeline and persisted run replay.

## 2026-12-15 — M11 locally verified

- Added bounded synchronous and event-driven simulation, a reference token walk, SQLite schema 3, a local worker and typed run controls. Immutable graph snapshots and parameters carry SHA-256 digests. Frame playback works on cancelled and completed runs. The workbench keeps unsaved edits separate from the replay.
- On Linux, `uv run --locked pytest tests/test_simulation.py tests/test_project_store.py --tb=short` passed 13 tests before adding the second migration case. The final `uv run --locked pytest --tb=short` passed 173 with optional Leiden skipped. This included migration from versions 1 and 2, pause and cancellation during a claim, token conservation for both modes over 16 seeds, event ordering, corrupt frames and recovery of a worker interrupted after five steps. The resumed frames and output hash matched an uninterrupted run. `uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden` passed (1 selected). The Starlette test-client deprecation warning remains.
- `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (8 tests), `npm run build` and `git diff --check` exited 0.
- `npm run test:e2e -- simulation.spec.ts` passed 2 tests. The full `npm run test:e2e` passed all 18 Chromium tests. Reviewed 1280 and 390 pixel captures showing the same nine tokens across the graph and table. The workflow resumed a paused revision after reload, replayed 104 transitions across three frame pages and returned to a separate one-node draft. A second workflow cancelled a paused draft and retained its initial state.
- Runs remain in the SQLite library and its backups. Individual graph bundles omit them. Next, check Ubuntu and Windows on M11. A separate local methods draft covers the M12 classroom models.

## 2026-12-15 — M11 checkpoint batching

- [CI on the first implementation](https://github.com/peteVo/graph-in-the-lab/actions/runs/49634159724) for `f1e2629f754bc20073231cda6e624a142277d726` passed on Ubuntu. Windows passed all checks before the browser workflow. Its replay job reached 28 of 104 transitions within the five-second assertion and 17 of 18 browser cases passed.
- Bounded each checkpoint to 16 frames or the first transition to reach a 50 ms computing budget. Each frame remains in SQLite. A failed batch rolls back completely. Claim revocation prevents writes from a cancelled worker. Split the reusable process types out of the engine. Kept the browser assertion and fixture unchanged.
- `uv run --locked pytest tests/test_simulation.py --tb=short` passed 10 tests. `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short` (174 passes, optional Leiden skipped), `uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden` (1 pass), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (8 passes), `npm run build`, `git diff --check` and `npm run test:e2e` (18 passes) exited 0 on Linux.
- M11 remains in progress until both remote jobs pass. The independent M12 model fixtures and controls are outside this commit.

## 2026-12-15 — M11 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49635116451) passed on Ubuntu 24.04 and Windows 2025 for `13f336d24342242879cf15c79f9866f27469a7fe`. Both jobs passed the unchanged 104-transition Chromium check and optional Leiden step.
- M12 integrates the classroom models and their synchronous state histories. M13 can use the same verified simulation engine.

## 2026-12-15 — M12 locally verified

- Implemented synchronous SI, SIS, SIR and SEIR with fixed tick durations, network and weighted contact rules, a homogeneous mixing reference, disjoint starting states and static random or degree-prioritized vaccination and isolation. The workbench links node colors and a state table to an interactive timeline and a step plot. The methods guide defines the synthetic assumptions and limitations.
- `uv run --locked pytest tests/test_compartments.py --tb=short` passed 12 tests. Four directed-chain trajectories matched exact states. Zero transmission, reinfection timing, fractional weights, homogeneous mixing, seeded intervention repeatability and population conservation passed. A 512-seed parallel-edge fixture landed within five binomial standard errors of 0.75. These tests cover the educational model only.
- On Linux, `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short` (186 passed, optional Leiden skipped), `uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden` (1 passed), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (9 passed), `npm run build` and `git diff --check` exited 0. The Starlette test-client deprecation warning remains.
- `npm run test:e2e -- compartments.spec.ts simulation.spec.ts` passed 3 tests. `npm run test:e2e` passed all 19 after the chart changed to discrete steps. Reviewed the 1366 pixel capture showing the SEIR time series and initial intervention. The browser verified three exposed nodes at tick one, four recovered at the end and correct state after reopening.
- Next, verify Ubuntu and Windows on M12. The M13 method guide is in progress independently.

## 2026-12-15 — M12 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49635867784) passed on Ubuntu 24.04 and Windows 2025 at `83f2715390110a9bcccebf9818a4fe845ecda2f1`, including optional Leiden and Chromium.
- Continue M13 with replay of diffusion and collective dynamics. M14 robustness can also use M08 and M11.

## 2026-12-15 — M13 locally verified

- Implemented independent cascade, fixed linear threshold, random walks, DeGroot opinion averaging and a discrete phase synchronization model. Each supports selected initial nodes and optional exclusions. The methods guide defines synchronous updates, direction, neighborhood projection, threshold equality and isolate conventions.
- `uv run --locked pytest tests/test_diffusion.py --tb=short` passed 11 tests. These cover one-attempt activation, threshold zero and equality, multiple walkers co-locating at a sink, oscillation and consensus, a two-oscillator calculation, exclusions and recovery of all five processes from JSON checkpoints.
- The initial `npm run test:e2e -- diffusion.spec.ts` selector timed out on a multi-select whose label included option text. The browser snapshot identified the accessible listbox name. The corrected test passed. Reviewed its cascade screenshot, including three newly active nodes and the excluded bridge. The full suite also exercised the three remaining model forms and replay metrics.
- On Linux, `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short` (197 passed, optional Leiden skipped), `uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden` (1 passed), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (10 passed), `npm run build`, `git diff --check` and `npm run test:e2e` (21 passed) exited 0. Starlette still emits its test-client deprecation warning.
- Next, verify Ubuntu and Windows for M13. M14 starts with a separate methods guide covering removal orders, recovery and denominators.

## 2026-12-15 — M13 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49637004710) passed on Ubuntu 24.04 and Windows 2025 at `91fa6870f686e437a494323d1474c0a1d8811589`, including all five model workflows and optional Leiden.
- M14 continues with the active subgraph, robustness curves, denominator checks and recovery.

## 2026-12-15 — M14 locally verified

- Implemented random, degree and betweenness removal of nodes or edges with static or adaptive targeted orders and three recovery orders. The replay shows the remaining graph in its original layout, absent elements and a percolation curve. The methods guide defines both denominators and the undirected simple graph limits of 150 nodes and 500 edges.
- `uv run --locked pytest tests/test_robustness.py --tb=short` passed 8 tests including analytical path, star and complete graphs, paired removal sequences for six seeds and efficiency comparisons with NetworkX. `npm run test:e2e -- robustness.spec.ts` passed. Reviewed the removed bridge screenshot and adjusted the table header spacing and curve scale. The full run screenshot shows two disconnected components, one missing edge and readable denominators.
- On Linux, `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short` (205 passed, optional Leiden skipped), `uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden` (1 passed), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (11 passed), `npm run build` and `git diff --check` passed. The `npm run test:e2e` HTML report confirms 22 passed with no skips or retries needed. Starlette's test-client deprecation warning remains.
- Next, verify Ubuntu and Windows on the pushed SHA. M15 will use the persistent worker to compare generated network families across repetitions.

## 2026-12-15 — M14 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/49638577405) passed on Ubuntu 24.04 and Windows 2025 at `197475708c2680b9f08682dae2cbe3b59f769626`. Both jobs passed optional Leiden and browser tests with the built workbench and local API.
- M15 continues with bounded factorial and sampled designs over the existing simulation queue.

## 2026-12-17 — M15 implementation and review

- Resumed on master at `197475708c2680b9f08682dae2cbe3b59f769626`. After `git fetch origin`, the branch matched origin/master and the M14 run was green. The turn metadata identified the approved GPT-6.3 Astra runtime. Continued directly after the earlier Luna usage limit.
- Added SQLite migration 4 and atomic experiment creation and control. The designer previews bounded grids or sampled cells across up to three families with independent or paired repetitions. It checks a versioned plan SHA-256 on creation and rerun. Jobs share the existing simulation worker, checkpoint leases and replay.
- `uv run --locked pytest tests/test_experiments.py tests/test_project_store.py tests/test_simulation*.py --tb=short -q` passed 29 tests. These included exact reproduction of all 12 output hashes across three families, zero and certain contact limits on the classroom fixture, migration, backup, rollback of partially full batches, lease revocation and terminal cancellation.
- Restored the pinned browser using `node_modules/.bin/playwright install chromium --only-shell` in a temporary directory. The first run exposed Sigma rendering into a zero-width canvas. Unmounting the canvas during design fixed the crash. Stopped the two orphaned test servers from the interrupted run. `npm run build && npm run test:e2e -- experiments.spec.ts` then passed both scenarios. Screenshot review caught inconsistent progress across panels and redundant graph controls. After correcting these, a full browser run caught duplicate accessible names on nested regions (23 passed, 1 failed). Removed the duplicate region name.
- Final Linux run exited 0 for `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short` (219 passed, 1 optional skip), `uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden` (1 passed), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (14 passed), `npm run build`, `git diff --check` and `npm run test:e2e` (24 passed). Reviewed 1366 px results and 390 px design captures. The Starlette test-client deprecation warning remains.
- Next, verify Ubuntu and Windows on the M15 commit. M16 will compare endpoints using a single observation per repetition. Its independent reference fixture and methods guide are in preparation.

## 2026-12-17 — M15 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50124243620) passed on Ubuntu 24.04 and Windows 2025 at `9168dacc397baea4a68826496b7bc7a151070572`. Both jobs passed optional Leiden and the built workbench with the real local API.
- M16 continues with cell distributions, uncertainty and comparative reports.

## 2026-12-17 — M16 implementation and review

- Recorded the estimands, equations, sampling assumptions, small-sample limitations and references in the statistics guide. Calculated the five-repetition reference values using `uv run --no-project --python 3.14.10 --with numpy==2.4.3 --with scipy==1.17.1 python` and the guide's SciPy calls before implementing the report. Pinned dependencies with `uv add numpy==2.4.3 scipy==1.17.1`.
- A direct comparison with 0.34 initially exposed an extra rounding step. The mean and effect now aggregate integer node counts and divide once. `uv run --locked pytest tests/test_experiment_statistics.py --tb=short -q` passed the six original tests. `uv run --locked pytest tests/test_experiment_statistics.py -k percentiles --tb=short -q` passed two more, matching the paired and independent SciPy percentile intervals within 1e-12.
- `npm run build && npm run test:e2e -- statistics.spec.ts` passed both tests. Reviewed the six-cell screenshot with four dots per cell, a highlighted reference, one matched comparison and four Welch comparisons. Adjusted the dot stacking for close outcomes on larger networks. The second test checked a classroom difference of −0.9 and no test statistic for constant differences.
- On Linux, `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short`, `uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden` (1 passed), `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (14 passed), `npm run build`, `git diff --check` and `npm run test:e2e` (26 passed) exited 0. Confirmed `uv run --locked pytest --tb=short -q` passed 228 tests with Leiden present and 227 with 1 optional skip after a base sync. Starlette's test-client warning remains.
- Next, verify Ubuntu and Windows on M16. M17 will package these endpoint observations, statistics and provenance alongside reproducible code and figures.

## 2026-12-17 — M16 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50125444379) passed on Ubuntu 24.04 and Windows 2025 at `4f7b4bfbda9a9e577370cdbaac204bf57be32f20`. Both jobs passed optional Leiden and browser workflows for statistical comparison.
- M17 continues with portable reproducibility artifacts for saved experiments.

## 2026-12-17 — M17 implementation and review

- Added CSV and JSON results, SVG, 300 dpi PNG and PDF figures, standalone Python and Jupyter exports, and a ZIP with graph projects, requirements and SHA-256 checksums. The selected reference and interval settings travel with the report. The generated programs independently regenerate topologies, recompute synthetic endpoints and check means. Playback-frame hashes are retained for application reruns.
- `uv add matplotlib==3.10.8` and `uv add --group notebooks --no-sync nbclient==0.10.4 ipykernel==7.2.0 networkx==3.6.1 nbformat==5.10.4` locked the renderer and the separate notebook verification environment. `uv run --locked pytest tests/test_research_export.py --tb=short -q` passed three tests including archive checksums, graph project validation, inert code-like experiment text and isolated program runs.
- `uv run --locked python -m scripts.verify_exports` generated files from the local API, validated notebook structure and ran both scripts and notebooks with `uv run --locked --isolated --only-group notebooks`. The two independent workflows each matched 30 endpoint fractions and 15 cell means within absolute tolerance 1e-12, with identical script and notebook output. The check is now part of CI.
- `npm run build && npm run test:e2e -- research-export.spec.ts` passed. Chromium downloaded all eight formats. Reviewed the PDF using `pdftoppm`, then separated the mean and interval markers from repetition dots, with row height scaled by repetition count.
- The final Linux run passed `npm run check:env`, `uv lock --check`, `uv sync --locked --offline`, `uv run --locked ruff check`, `uv run --locked ruff format --check`, `uv run --locked mypy`, `uv run --locked pytest --tb=short`, `uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden` (1 passed), `uv run --locked python -m scripts.verify_exports`, `npm run contracts:check`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (14 passed), `npm run build`, `git diff --check` and `npm run test:e2e` (27 passed). `uv run --locked --extra leiden pytest --tb=short -q` confirmed 231 passed with the existing Starlette warning. Reviewed the final six-cell PDF with a 1,000-draw interval and four repetitions per row.
- Next, verify Ubuntu and Windows on M17, including the new notebook step. M18 starts with source terms and provenance, synthetic fixtures and opt-in access.

## 2026-12-17 — M17 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50128365499) passed on Ubuntu 24.04 and Windows 2025 at `87c027ddd855aa5c0771339c87dbb1919d6298e6`, including isolated notebook and script execution, Leiden and the built application against the local API.
- M18 continues with biological provenance and optional metadata lookups.

## 2026-12-17 — M18 local verification

- Resumed on master at `87c027ddd855aa5c0771339c87dbb1919d6298e6`, fetched origin and confirmed no divergence. Codex runtime metadata identifies GPT-6.3 Astra. The owner policy already includes this model at `a11ffda`. Working directly after the permitted Luna workers reached their limits.
- Added four original offline examples and optional fixed-host metadata lookups, with taxon checks, bounded requests, source throttling and a 15-minute memory cache. Preview shows evidence, warnings and mappings before import. Reviewed the Chromium screenshot of the mouse example, its evidence table and graph. The exported saved project retained the source digest, version, taxon and mapping.
- `uv run --locked pytest tests/test_biology.py --tb=short -q` passed 15 tests, including malformed mappings and credential echo rejection. `env -u GRAPH_IN_THE_LAB_BIOGRID_KEY uv run --locked python -m scripts.check_sources --live` passed with STRING 12.5 (2 nodes, 1 edge), UniProt 2026_04 (1 node, no edges) and Reactome 98 (8 nodes, 7 edges). Live BioGRID was deliberately excluded. Only its mock contract and offline flow are verified. No provider data was committed.
- Linux passed `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short && uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check && npm run test:e2e`. The base suite passed 243 with one optional skip, the separate Leiden test passed, both isolated notebook and script pairs matched, 14 Vitest and 29 Chromium checks passed. After two additional input and privacy regressions and shortening an overlong warning, `uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked --extra leiden pytest --tb=short -q` passed 246 with one Starlette deprecation warning.
- Next, verify both M18 CI jobs on the pushed SHA, then complete M19 with offline interaction analysis and explicit limits on enrichment.

## 2026-12-17 — M19 scope

- M18 pushed to master at `d5b46e4d308a690c7e794f5088156609a7176430`. [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50130612378) started. M19 uses the locally verified M18 graph format and M10 projection.
- One integration owner for the analysis API, generated contracts, biology panel, tests and documentation. Verify a known partition, adjusted probabilities, identifier checks, retained parallel evidence, exports and recovery from invalid filters. Enrichment requires the original fictional background, which provider lookups do not supply.

## 2026-12-17 — M18 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50130612378) passed for `d5b46e4d308a690c7e794f5088156609a7176430` on Ubuntu 24.04 and Windows 2025, including both isolated notebooks, optional Leiden and Chromium against the local API. Live BioGRID remains unverified.

## 2026-12-17 — M19 local verification

- Added local evidence and confidence filters, search by annotation or stable ID, one or two hop neighborhoods, hub rankings and Louvain groups with the existing structure method. Exports include filtered graph JSON, an analysis report with digests and a membership CSV. BioGRID retains physical observations individually, excluding genetic edges. Repeated observations and loops cannot inflate hub ranks.
- `uv run --locked pytest tests/test_interactions.py -q --tb=short` passed seven tests. At 0.70 the teaching fixture retained 10 edges, four degree-three hubs and two four-member groups. Raw complete-overlap probabilities matched 1/70 and Bonferroni adjusted values matched 4/70. The three-member neighborhood used the full eight-member background. Live records and edited examples have no enrichment result.
- `npm run build && npm run test:e2e -- interactions.spec.ts biology.spec.ts` initially exposed two test errors. Reload returns to the starter graph, and the evidence selector needed its accessible combobox name. After explicitly reopening the named revision and using the correct selector, `npm run test:e2e -- interactions.spec.ts biology.spec.ts` passed all four. Reviewed the Chromium screenshot with the community legend, separated groups, rankings and four adjusted comparisons. Added focus restoration on return to sources.
- Linux passed `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short && uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check && npm run test:e2e`, including both isolated notebook comparisons, 14 Vitest and 31 Chromium tests. `uv run --locked --extra leiden pytest --tb=short -q` passed all 253 tests with the existing Starlette warning.
- Next, check both M19 CI jobs. Separate local M20 files describe the finite Boolean exercises and begin implementing their transition rules.

## 2026-12-17 — M20 scope

- M19 pushed to master at `ca8c60808a49c4dcb2b94d32d947319ceab4eb8d`. [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50132294582) started. M20 follows M11 and M18, both verified.
- One integration owner for the signed circuit API, tests, contracts and workbench panel. Check exhaustive transition sets, path replay, seed behavior and held switches against three fictional circuits. Keep sampled paths distinct from the exhaustive attractor calculation.

## 2026-12-17 — M20 local verification

- Added three offline signed Boolean circuits with a switch hold, selectable initial state and synchronous or seeded asynchronous updates. The report separates exhaustive attractors and reachability from the sampled trajectory. Step through the signed diagram, download the report or save the directed graph and rules.
- `uv run --locked pytest tests/test_circuits.py -q --tb=short` passed 10 tests. Synchronous mutual inhibition from 00 alternated with 11. Asynchronous runs reached each of 01 and 10 across seeds 0–9. Holding A on left only the fixed point 10. Exhaustive transition checks covered every single-switch hold on all three circuits and both update rules. Strict typing required explicit sign/source pairs and typed invalid API cases.
- `npm run build && npm run test:e2e -- circuits.spec.ts biology.spec.ts interactions.spec.ts` passed six tests. Reviewed desktop and 390-pixel screenshots showing signed inputs, the current step, trajectory and reachable states. Browser tests also checked keyboard stepping, JSON, signed graph saving and switching back to sources.
- Linux passed `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short && uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check && npm run test:e2e`. The base suite passed 262 with the optional test skipped and one existing Starlette warning. The separate Leiden check passed. Both notebook pairs matched, 14 Vitest and 33 Chromium tests passed.
- Next, verify M20 remotely and finish checking M19 Windows. M21 has a separate local method note and draft of the fixed balance calculation. All examples use abstract fictional tokens.

## 2026-12-17 — M19 verified and M21 scope

- M19 [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50132294582) passed on Ubuntu 24.04 and Windows 2025 at `ca8c60808a49c4dcb2b94d32d947319ceab4eb8d`, including isolated scripts and notebooks, optional Leiden and Chromium.
- M20 pushed to master at `7c7e020a128e05cc7d97b95ed63a001cebf88f66`. [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50133378527) started. M21 follows verified M11 and M18. One owner for the fixed token model, API, contracts, tests and pathway view. Validate bipartite direction, mass conservation, capacity limits and infeasible outputs independently.

## 2026-12-17 — M20 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50133378527) passed on Ubuntu 24.04 and Windows 2025 at `7c7e020a128e05cc7d97b95ed63a001cebf88f66`. Both jobs passed isolated program and notebook execution, optional Leiden and Chromium against the local API.

## 2026-12-17 — M21 local verification

- Added the fixed token-balance exercise with a directed bipartite graph, signed matrix, internal mass check, two paths from A to C and a reference versus changed capacity comparison. With demand 5 and Pair limited to 1, the comparison has no feasible flow. With demand 4 the solution is (4, 1, 1, 2, 4), with zero residuals. The exact bounds are specific to this fictional graph. No external solver or real chemical inputs are needed.
- `uv run --locked pytest tests/test_balance.py --tb=short -q` passed six tests. Independent enumeration checked feasible ranges across all 81 combinations. `npm run build && npm run test:e2e -- balance.spec.ts circuits.spec.ts biology.spec.ts interactions.spec.ts` passed seven tests including source switching, graph weights, signed coefficients, matrix, reverse path absence and report JSON. Reviewed screenshots before and after distinguishing metabolites and reactions by color and aligning the numeric headers.
- Linux passed `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short && uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check && npm run test:e2e`, including both isolated notebook comparisons, 14 Vitest and 34 Chromium tests. `uv run --locked --extra leiden pytest --tb=short -q` passed all 269 with one existing Starlette warning.
- Next, verify M21 remotely. M22 has a separate method note and draft of the cascade and predator–prey models. Check all removal subsets, positivity and numerical accuracy.

## 2026-12-17 — M22 scope

- M21 pushed to master at `beca2f261e28f4321a475f91a08b9d13083c6066`. [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50134575942) queued. M22 follows M11 and M14. One owner for fictional food webs, APIs, contracts, diagrams and tests. Verify all 64 removal sets and compare the log-space numerical trajectory with a separate solver in the original coordinates.

## 2026-12-18 — M21 verified

- Resumed on master with GPT-6.3 Astra, verified the active runtime and fetched origin. The local M22 work was intact. Continuing directly after the previously recorded Luna worker limits.
- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50134575942) passed at `beca2f261e28f4321a475f91a08b9d13083c6066` on Ubuntu 24.04 and Windows 2025, including the notebook, optional Leiden and browser checks.

## 2026-12-18 — M22 local verification

- Added two separate offline exercises for food-to-consumer edges. Removal rounds report losses, species roles, abundance, richness, persistence and Shannon diversity. The population chart compares a log-coordinate RK4 trajectory with the positive equilibrium and reports numerical drift. Both export the model settings and graph digest.
- `uv run --locked pytest tests/test_ecology.py -q --tb=short` passed nine tests, including all 64 primary removal sets compared with producer reachability. At 201 times for six initial conditions, the populations remained positive and agreed with an independent DOP853 solution in the original coordinates within absolute tolerance 1e-7. Sampled invariant drift stayed below 1e-8.
- `npm run build && npm run test:e2e -- ecology.spec.ts` initially expected Skimmer's diet in the reverse of the displayed alphabetical order. Corrected the assertion. Both browser tests passed on rerun. Reviewed the cascade and predator–prey screenshots, keyboard access to the last sample, the table of all 201 samples, complete loss with undefined diversity, JSON export and graph saving.
- Linux passed `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short && uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check` with 277 base tests passed, one optional skip, one existing Starlette warning, one separate Leiden test passed, isolated scripts and notebooks matched, and 14 Vitest tests passed. The combined command terminated with exit 143 after 28 browser tests. The first standalone retry found ports 8001 and 5174 occupied. Verified the temporary Playwright database, working directories and processes before terminating only those two leftover test servers.
- Standalone `npm run test:e2e` passed all 36 Chromium journeys in 1.7 minutes. Next, check both M22 remote jobs. M23 has separate uncommitted teaching data, attribution, a method note and draft split implementation.

## 2026-12-18 — M23 scope

- M22 pushed to master at `4c5e9f07ffda6d541897fdbae96528e300f59354`. M23 follows verified M04 and M15. One integration owner for the ML extra and CI, example data, split and scoring code, API, contracts, browser and documentation. Verify optional CPU execution separately from core, hold-out isolation, duplicate handling, fitted scaling, graph boundaries and exact baseline metrics.

## 2026-12-18 — M22 verified

- [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50301411777) passed on Ubuntu 24.04 and Windows 2025 at `4c5e9f07ffda6d541897fdbae96528e300f59354`, including notebook execution, optional Leiden and the built app.

## 2026-12-18 — M23 local verification

- Added two seeded synthetic graphs, UCI Iris and Wine with CC BY 4.0 attribution and checksums, stratified grouped splits, train-only feature scaling, inductive and transductive graph construction, and majority, training-neighbor and nearest-centroid baselines. Only the two public tables were included after checking terms. Kept the corrected Iris file, dropping its trailing blank line. The ML panel defaults to validation, discloses test scores separately, displays predictions and scaling, exports reports and saves annotated graphs.
- `uv lock && uv sync --locked --extra ml` first installed PyTorch 2.16.0 CPU with PyG 2.8.1. Import failed because PyG referenced the removed torch.jit.script. Pinned 2.12.1+cpu from the explicit CPU index, repeated the lock and installation, then ran `uv run --locked --extra ml python -m scripts.verify_ml`. All eight dataset/protocol combinations passed masked tensor validation and finite GCN forward and backward passes. Separate optional Ubuntu and Windows jobs now run this check.
- `uv run --locked pytest tests/test_ml_baselines.py -q --tb=short` passed 12 tests including held-out label and feature changes, duplicate containment, constant features, majority fallback, independently computed F1 and operation with missing packages. Moved preview titles out of the ref map after React lint flagged render-time access. `npm run build && npm run test:e2e -- learning.spec.ts` passed. Reviewed the Iris panel showing seed 7, 89 training, 30 validation and 31 test nodes, with only 304 edges exposed during inductive fitting. Checked report JSON, protocol changes, focus and graph persistence.
- Linux passed `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short && uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check`, including 289 core Python tests with one optional skip and the Starlette warning, separate Leiden, both isolated notebook comparisons and 14 Vitest tests.
- Standalone `npm run test:e2e` passed all 37 Chromium journeys in 1.7 minutes. Next, check both core and both optional M23 CI jobs. Separate M24 work includes the method note and draft spectral and walk calculations. Verify a known partition, dimensionality reduction, reproducibility and export.

## 2026-12-18 — M24 scope

- M23 pushed at `83276dbc3ec7053e6a4fab8af56ac5ddb2bdd2f3`. [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50302902394) queued. M24 uses its locally verified training graphs. One owner for spectral and walk factorization, projection, clustering, comparison, exports and browser checks. Test disconnected and isolated nodes, repeatability, partition agreement, training-only scope and retained variance.

## 2026-12-18 — M23 verified and M24 local checks

- All four [CI jobs](https://github.com/peteVo/graph-in-the-lab/actions/runs/50302902394) passed at `83276dbc3ec7053e6a4fab8af56ac5ddb2bdd2f3`. Both Ubuntu 24.04 and Windows 2025 passed the optional CPU ML checks, isolated notebook execution, optional Leiden and Chromium workflows. On resume, fetched origin, confirmed master and the M24 working files, and verified the active GPT-6.3 Astra runtime against the approval recorded in `a11ffda`. Continuing directly after the earlier Luna worker limit.
- M24 fits normalized spectral vectors and biased walk context PPMI factors. Both methods recovered three four-node cliques, while a separate isolate had zero coordinates. Tested context totals, walk bias, seeded replay, all eight scope combinations, graph digests, invalid ranges, an independent 13/14 retained-variance fixture and degenerate points. Fixed the test fixture dtype after mypy rejected an inferred floating-point array. `uv run --locked pytest tests/test_embeddings.py tests/test_structure.py -q --tb=short --durations=3` passed all 22 tests with Leiden installed.
- `npm run build && npm run test:e2e -- learning.spec.ts` passed both Graph ML workflows. Checked the saved walk projection against the full JSON and the CSV against its source coordinates and four vector components. Reviewed the rendered comparison. The example with seed 7, p = 1 and q = 0.5 showed three groups of 18, agreement 1 and 74.8% and 72.8% of variance in the two projections. Reduced the widths of both walk controls. Axis orientation and ties can vary across numerical libraries. Embeddings cover the fitting graph only.
- Linux passed `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short && uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check` with 300 core Python passes and the optional Leiden skip, separate Leiden pass, both isolated notebook comparisons and 14 Vitest passes. `npm run test:e2e` passed all 38 workflows in 1.7 minutes. Reviewed the updated screenshot with both walk settings on one row. Next, check M24 CI on the pushed SHA. M25 has a separate method note and draft result schema.

## 2026-12-18 — M25 scope

- M24 pushed at `e102ef9a130120ad48fa863aa1f9d204bbd5863a`. [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50304324230) started. M25 depends on verified M23. One integration owner for bounded GCN and GraphSAGE training, validation checkpoint selection, worker cancellation, persistence, results and browser checks. Test inference direction, hidden labels, replay, independent loss/metric checks and operation with the optional packages absent. CPU is the supported locked environment. No CUDA execution claimed.
- M24 verified. All four [CI jobs](https://github.com/peteVo/graph-in-the-lab/actions/runs/50304324230) passed at `e102ef9a130120ad48fa863aa1f9d204bbd5863a` including both OSes, CPU graph learning, notebooks, Leiden and the built app.

## 2026-12-18 — M25 local verification

- Added optional two-layer GCN and mean GraphSAGE, with a separate initialization seed, one local child process at a time, progress, cancellation, a two-minute bound and validation-selected numeric JSON checkpoints. Database migration 5 stores the last completed run and digest. The panel defaults to validation, compares three fixed baselines, shows losses and confusion, inspects confidence and exports predictions and weights. The lock is CPU-only. CUDA requires a separate compatible installation and remains unverified. Optional GAT was omitted.
- `uv sync --locked --extra ml --offline && uv run --locked --extra ml python -m scripts.verify_ml` passed all eight tensor cases. `uv run --locked --extra ml pytest tests/test_training.py tests/test_project_store.py -q --tb=short` passed 15 checks after correcting a test attribute lookup and type annotation. A dense NumPy calculation checked logits through predictions, validation loss and confidence within 2e-6 for both methods and protocols. Perturbing inductive test labels and measurements changed test results while preserving the full history, checkpoint and validation scores. Verified cancellation, busy and stale job handling, recovery after restart, digest rejection, missing packages and upgrades from schemas 1–4. Warnings cover Starlette TestClient, torch.jit.script and PyG use of typing internals on Python 3.14.
- `npm run build && GRAPH_IN_THE_LAB_TEST_ML=1 npm run test:e2e -- learning.spec.ts training.spec.ts` passed both learning tests and timed out matching an exact label after cancellation. Switched to the accessible combobox role. `GRAPH_IN_THE_LAB_TEST_ML=1 npm run test:e2e -- training.spec.ts` passed the real cancellation, training, download, reload and graph save workflow. Reviewed the screenshot. Clustered blocks with split seed 7 and weight seed 42 selected GraphSAGE epoch 68 of 80, validation loss 0.2614 and 15 of 18 correct. Neighbor voting got 18 of 18 on this split.
- `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy` passed. The combined command received SIGTERM during pytest. Standalone `uv run --locked pytest --tb=short -q` passed 303 tests with 7 optional skips. `uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check` passed, including separate Leiden, both isolated notebook comparisons and 14 Vitest cases.
- `npm run test:e2e` passed 37 core checks and skipped the optional job. The force-layout timing test saw a 899.9 ms maximum frame gap against its 600 ms limit. The root npm wrapper consumed the grep and repeat options on the first retry and the layout check saw a 683.3 ms gap. `npm run test:e2e -w @graph-in-the-lab/web -- explore.spec.ts --grep "stays responsive" --repeat-each=3` passed all three isolated runs. Inspection of the installed Sigma code showed that each synchronous refresh reindexes and renders the whole graph. Removed a redundant refresh on fit while keeping the fitted bounding box for edits. `npm run build && npm run test:e2e -w @graph-in-the-lab/web -- explore.spec.ts --grep "stays responsive" --repeat-each=3` passed 3/3 with a maximum gap of 16.8 ms in each sampling window. Retained the original threshold. The 600 ms sample may end before a long layout finishes. M29 still needs end-to-end measurements under load.
- After the canvas change, `npm run lint && npm run format:check && npm run typecheck && npm test && git diff --check` passed (14 Vitest). `GRAPH_IN_THE_LAB_TEST_ML=1 npm run test:e2e` passed all 39 journeys in 2.2 minutes. The layout sample recorded 30 frames with a 299.9 ms maximum gap. Next, inspect the four CI jobs for M25. Separate M26 files cover the method note, graph fixtures, score calculations, task schemas and a draft training loop.

## 2026-12-18 — M26 scope

- M25 pushed at `aedfad5ef949faaf3436e70be99f24859691bab7`. [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50309791867) queued. M26 uses verified M24 and locally tested M25. One integration owner for a GCN graph autoencoder with held-out link ranking, mean-pooled graph classification, baselines, confidence, downloads and tests. `.venv/bin/python -m pytest -q tests/test_graph_tasks.py --durations=1` passed three fixture tests including disjoint edges, unique negatives, tied rank metrics and pairwise graph isomorphism checks.
- M25 verified on `aedfad5ef949faaf3436e70be99f24859691bab7`. All four [CI jobs](https://github.com/peteVo/graph-in-the-lab/actions/runs/50309791867) passed, including CPU training, both browser jobs on both OSes, notebooks and Leiden. On resume, the interrupted process handle was missing and no test servers remained. Reran the full optional graph tests to obtain fresh results.

## 2026-12-18 — M26 local verification

- The GCN autoencoder uses only training positives for message passing. Common-neighbor and Jaccard scores use the same edges. The pooled classifier splits 60 nonisomorphic 16-node graphs as whole units. Both use the cancellable training worker, validation selection and data-only export. The first graph save check found that storage orders nodes and edges by ID and orients undirected pairs canonically. Applied that same normalization to both exports.
- `uv run --locked --extra ml pytest tests/test_graph_tasks.py tests/test_task_training.py tests/test_training.py -q --tb=short && npm run build && GRAPH_IN_THE_LAB_TEST_ML=1 npm run test:e2e -- training.spec.ts` passed all 15 Python and two browser tests on Linux with the previously noted Starlette, PyTorch and PyG warnings. An independent NumPy reconstruction from training adjacency and exported weights verified all latent coordinates and held-out scores within 2e-6 for both link fixtures. Confirmed no positive/negative overlap, matching reruns, tied ranking fixtures and graph-level separation. Reviewed ranked pairs and graph selection screenshots. Seed 7 with weight seed 42 selected epoch 16 for clustered links, with validation AUC 0.754 on 69 edges and 69 nonedges. The pooled GCN and maximum degree rule both classified 12 of 12 validation graphs correctly by epoch 80. The rule is exact by design. These synthetic scores do not estimate performance on new domains.
- `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short -q && uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check` passed with 307 Python tests, 10 optional skips covered separately, 14 Vitest checks and two isolated notebook comparisons. On resume, fetched and confirmed unchanged origin/master at `aedfad5`, reviewed all working files and verified the M26 files with SHA-256 before committing. `npm run test:e2e` passed 38 core workflows with both ML tests skipped and covered separately above. Next, verify M26 CI. Separate M27 files hold the navigation methods and draft tests, with four non-API cases passing.

## 2026-12-18 — M27 scope

- M26 pushed as `c239ceb91bb2b8f2e6ce2745657785e108a5ec7a`. [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50356210489) started. M27 depends on verified M11 and M23. One integration owner for a bounded offline navigation task, explicit state/action/reward, seeded tabular learning, held-out random and shortest-path comparisons, trial replay, export and browser checks. Verify terminal transitions and separation of evaluation from training.

## 2026-12-18 — M27 local verification

- Added the eight-move route task with a fallible bridge, tabular Q-learning, two baselines, paired evaluation, action and return tables, a step replay, graph save and JSON export. `uv run --locked pytest tests/test_navigation.py -q --tb=short` passed five tests. Checked deterministic replay, update values at the horizon, evaluation independence, invalid moves and seeds, and a partial final block. With 2000 episodes, exploration 0.25 and seeds 7 and 42, learned returns were eight points with guaranteed crossing and six with guaranteed failure. The fewest-hop policy scored −20 in the latter case. These are simulation-specific observations.
- `npm run build && npm run test:e2e -- navigation.spec.ts learning.spec.ts` passed three workflows. Reviewed the screenshot at move two of the failed crossing, with −5 points and a return to Start. Verified the full graph save, all 80 action records and 40 training blocks.
- `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short -q && uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check` passed 312 core Python tests (10 optional skips, Starlette warning), separate Leiden, both isolated notebook comparisons and 14 Vitest tests. `npm run test:e2e` passed 39 core journeys in 1.4 minutes with both optional neural training tests reserved for ML CI. Next check both CI runs, then exercise the separate M28 draft on chains, colliders and interventions.

## 2026-12-18 — M28 scope

- M27 pushed at `0ef53f6602a300826daab71da2e6fd221cb75b9c`. [GitHub Actions](https://github.com/peteVo/graph-in-the-lab/actions/runs/50357152856) started. M28 depends on verified M08 and M23. One integration owner for a synthetic DAG editor, d-separation queries, paired hard interventions, PC-stable discovery, equivalence and bootstrap checks. No discovery from user networks or real data.
- M26 verified at `c239ceb91bb2b8f2e6ce2745657785e108a5ec7a`. All four [CI jobs](https://github.com/peteVo/graph-in-the-lab/actions/runs/50356210489) passed, including core and optional CPU browser workflows on Ubuntu and Windows.
- Verified M27 at `0ef53f6602a300826daab71da2e6fd221cb75b9c`. Both Ubuntu and Windows passed core and optional ML in run 50357152856, including isolated exports and browser checks.

## 2026-12-18 — M28 local verification

- `uv run --locked pytest tests/test_causal.py --tb=short -q` passed 12 tests. This includes independent residual correlation agreement within 1e-10, the single collider orientation, three compatible chain directions and 120 complete five-node DAGs. `npm run build && npm run test:e2e -- causal.spec.ts` passed. Reviewed the screenshot with B conditioned on, A set to 2, exact C mean shift 2, sample shift 2.048 and both reversible links retained in 40/40 bootstrap fits. The browser also rejected a cycle, exported the samples and saved the specified graph. These results depend on the synthetic linear model.
- `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short -q && uv run --locked --extra leiden pytest tests/test_structure.py -k optional_leiden && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check` passed 324 Python tests (10 optional skips, Starlette warning), separate Leiden, isolated export comparisons, 14 Vitest tests and build. A browser run received SIGTERM after 16 passes. Verified the temporary database path and stopped only its orphaned API and preview servers.
- `npm run test:e2e -- --shard=1/3` forwarded no shard flag through the root npm script. The resulting full run passed all 40 core journeys in 1.4 minutes with two optional ML skips. Next verify CI for M28 and profile M29 on declared sparse fixtures.

## 2026-12-18 — M29 scope

- M28 pushed at `b6a8480b30791a5f0a067d0375cd17a4890a5934`. [CI](https://github.com/peteVo/graph-in-the-lab/actions/runs/50358846666) started. M29 prerequisites M05, M15 and M25 are verified. One integration owner for layout isolation, optional component parity, rendering, bounded history and performance tests. Set budgets in [Performance](PERFORMANCE.md) before profiling. Risks include software WebGL stalls, process cleanup and optional package startup cost.
- M28 verified on `b6a8480b30791a5f0a067d0375cd17a4890a5934` in run 50358846666. All four Windows and Ubuntu jobs passed including the core browser journeys, isolated notebook execution and optional ML tests.
- `uv run --locked --extra leiden pytest tests/test_layout*.py -q --tb=short` passed 37 tests including child cleanup, unrelated job protection, retry, timeout, 413 handling and igraph parity. A sandboxed API run stalled and was stopped before the loopback-enabled runs. `uv run --locked python -m scripts.benchmark_layouts` recorded the four [layout measurements](PERFORMANCE.md). The 10,000-node undirected grid used 6.81 MiB traced peak and 61.45 ms median for hierarchical positioning.
- The initial graph-swap approach broke dragging because the renderer retained its first graph. Switched to batches on that graph and fixed an ambiguous canvas test locator. `npm run build && npm run test:e2e -- explore.spec.ts editor.spec.ts` passed seven workflows including real cancellation without unsaved changes, retry, canvas drag, undo and redo. Reviewed screenshots of the force layout and the 10,000-node grid. The 240-node full interval had a 35 ms largest frame gap, but a 1,000-node sample paused for 652 ms. No interactivity guarantee above the baseline. Lazy loading the graph learning panel reduced the main bundle to 486.72 kB.
- After adding an allocation test and annotating the benchmark edge list, `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short -q && uv run --locked --extra leiden pytest tests/test_structure.py tests/test_layouts.py -k 'optional_leiden or optional_igraph' && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check` passed 327 core Python tests (11 optional skips and one Starlette warning), both optional graph tests, both notebook comparisons, 15 Vitest tests, lint, types, contracts and build.
- `npm run test:e2e` passed 42 core tests in 1.8 minutes (two optional ML skips). Largest full interval frame gaps were 39, 465 and 460 ms at 240, 1,000 and 10,000 nodes. Next check CI, address M30 audit findings for semver, setuptools and optional PyTorch, and test the loopback boundary.

## 2026-12-18 — M30 scope

- M29 pushed at `29a941e3216a609a5ac288fc22322e7920586a51`. [CI](https://github.com/peteVo/graph-in-the-lab/actions/runs/50360529747) started. M30 prerequisites M06, M18, M23 verified. Single owner for ASGI and Vite protections, hostile file tests, data controls, dependency updates, accessibility and privacy documentation.
- `npm audit --audit-level=high` found a moderate semver issue in the contract generator. `uv audit --locked --python-platform linux` and the Windows equivalent flagged setuptools 81.0.0 and CPU torch 2.12.1. Updated the generator override to semver 7.8.6. Added the pinned MPL-2.0 accessibility checker with `npm install --save-dev --save-exact -w @graph-in-the-lab/web @axe-core/playwright@4.14.1`. Repeated `npm audit` found no vulnerabilities.
- M29 verified on `29a941e3216a609a5ac288fc22322e7920586a51` in run 50360529747. All four Windows and Ubuntu jobs passed including the new real cancellation and sparse layout tests, isolated notebook execution and optional CPU training.
- `uv lock --upgrade-package setuptools` with the torch pin changed to 2.13.0+cpu resolved setuptools 84.2.1. `npm audit --audit-level=high; uv audit --locked --python-platform linux; uv audit --locked --python-platform windows` reported zero npm findings and no known vulnerabilities in 101 Python packages for each platform. `uv run --locked python -m scripts.check_secrets` found no matching common credential patterns in tracked files.
- `uv run --locked --extra ml python -m scripts.verify_ml && uv run --locked --extra ml pytest tests/test_training.py tests/test_task_training.py -q --tb=short && GRAPH_IN_THE_LAB_TEST_ML=1 npm run test:e2e -- training.spec.ts` passed the eight dataset/protocol checks, 12 training tests and two real browser journeys. Starlette, PyTorch JIT and PyG typing deprecations remain. No user-provided model code or pickle loading.
- `uv run --locked pytest tests/test_local_security.py tests/test_graph_io*.py tests/test_project_store.py -q --tb=short` passed 57 tests. The initial Vite proxy rewrote Host, blocking autosave and hide along with cross-site writes. Set changeOrigin to false and reran `npm run test:e2e -- privacy.spec.ts startup.spec.ts projects.spec.ts`. All four workflows passed including the axe scan of the editor and table. After correcting the server mode switch, `GRAPH_IN_THE_LAB_TEST_DEV=1 npm run test:e2e -- startup.spec.ts projects.spec.ts` passed both workflows in Vite development mode. The full verification run exposed the standalone notebook verifier's use of a synthetic HTTP host. Migrated that client to the same loopback fixture as the API tests.
- `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short -q && uv run --locked --extra leiden pytest tests/test_structure.py tests/test_layouts.py -k 'optional_leiden or optional_igraph' && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check` passed 345 core Python tests with 11 optional skips and one Starlette warning, separate igraph and Leiden, both isolated notebook comparisons, 15 Vitest tests, lint, types, contracts and build. `npm run test:e2e` passed 44 core tests in 1.8 minutes (two optional ML tests passed separately). Reviewed the desktop project settings screenshot. See [security and privacy](SECURITY.md) for limitations including trusted local processes, database retention and unverified assistive technology coverage. Next verify remote results and proceed to portable packaging.
- M30 pushed at `9008bb14036cf91e28af4160c5752c24bd45b2f8`. [CI](https://github.com/peteVo/graph-in-the-lab/actions/runs/50362407834) queued. M31 packaging preparation uses a temporary managed Python tree, pinned Tauri dependencies and disjoint desktop files while the M30 checks run. Package acceptance depends on M30 verification.

## 2026-12-20 — Resume and Windows project opening

- Fetched origin and verified master at `9008bb14036cf91e28af4160c5752c24bd45b2f8`. The workspace retained the M30 timing fix, staged desktop entry point and uncommitted M31 shell, packaging and documentation. Current Codex metadata confirms GPT-6.3 Astra. GPT-6 Luna is the permitted subagent. Continuing directly after the earlier worker limits.
- Run 50362407834 passed Ubuntu and both CPU jobs. Windows core passed 43 browser checks but failed the privacy check. Its Playwright snapshot showed the expected project with Canvas selected when the test expected the table. Prevent view changes during the open request and exercise that interval by holding the response. The first repeated project test encountered duplicate fixture names, so each repetition now uses a separate name. A usage limit interrupted automatic approval review for a rerun on December 18. After resuming, `npm run build && npm run test:e2e -w @graph-in-the-lab/web -- privacy.spec.ts projects.spec.ts --repeat-each=3` passed all nine in 40.1 seconds. `npm run lint && npm run typecheck && npm run format:check && npm test && git diff --check` passed, including 15 Vitest tests.
- `npm run test:e2e` passed all 44 core workflows in 1.8 minutes, with two opt-in training tests skipped. Next verify the fix on Windows and Ubuntu, then test both portable builds.
- Pushed the project-opening fix at `a3e59969a27ec14d0fb867bd4dd363746eb4bf75` for [Windows and Ubuntu checks](https://github.com/peteVo/graph-in-the-lab/actions/runs/50608379180).
- All four CI jobs for `a3e59969a27ec14d0fb867bd4dd363746eb4bf75` passed in run 50608379180. Windows and Ubuntu passed the core and optional CPU browser suites, isolated notebook checks and optional graph methods. M30 complete.

## 2026-12-20 — M31 portable archive validation

- Integrated the Tauri window and a managed Python service on loopback. Browser mode uses the same service. Normal startup uses port 17341. Automated runs use an ephemeral port, isolated database and an extracted directory with spaces. Python child workers preserve isolation. A separate workflow builds and checks Linux and Windows archives, retains checksums and test evidence, and supports a manual CPU variant.
- `cargo build --locked --release --manifest-path apps/desktop/Cargo.toml -j 4` and, in apps/desktop, `cargo fmt --check && cargo clippy --locked --release -j 3 -- -D warnings` passed. `/tmp/gitl-audit/bin/cargo-audit audit --file apps/desktop/Cargo.lock` with cargo-audit 0.23.0 checked 378 dependencies against 1,663 advisories. No known vulnerabilities reported there or by `npm audit --audit-level=high && uv audit --locked --python-platform linux && uv audit --locked --python-platform windows` (101 Python packages per platform).
- The first ML assembly applied the torch index to other packages and failed on certifi. Restricted the CPU wheel to the exact platform URL and hash in uv.lock. `uv run --locked python -m scripts.package_desktop` and its `--ml` variant rebuilt the Linux packages with tracked backend files and guides. The core archive digest was `1d079299e152c6566cc37c0a8a4a5dcc374f73eeee0670fa89e6f1e8cd0b64cc`, ML `08312d9eca9cedea4c17bfc6da62cec8e6bc9de9b379eb93a7bfedc4fd97edae`. Digests apply only to these local builds.
- With Xvfb 21.1.26 and software rendering, `xvfb-run -a uv run --locked python -m scripts.smoke_desktop dist/graph-in-the-lab-linux-x64.tar.gz` and the equivalent for `graph-in-the-lab-linux-x64-ml.tar.gz` passed native creation, save, reopen, layout and shutdown. Chromium passed 11 packaged workflows in 41.7 seconds and 13 in 1.3 minutes respectively. Reviewed the project settings and GraphSAGE training screenshots. No signing, physical Windows machine or real GPU verification.
- `uv run --locked pytest tests/test_desktop.py -q --tb=short` passed four tests for archive containment, checksum failure and HTML policy. The sandboxed ASGI run stalled and was stopped after the unrestricted rerun passed. Targeted mypy, Ruff lint and format passed.
- `npm run check:env && uv lock --check && uv sync --locked --offline && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest --tb=short -q && uv run --locked --extra leiden pytest tests/test_structure.py tests/test_layouts.py -k 'optional_leiden or optional_igraph' && uv run --locked python -m scripts.verify_exports && npm run contracts:check && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && git diff --check` passed with 349 Python tests, 11 optional skips and one Starlette warning. Both optional graph tests and 15 Vitest tests passed. Each isolated script and notebook agreed on 30 endpoints and 15 cell means for each of the two models.
- Added `--full` to the archive smoke runner and CI. `xvfb-run -a uv run --locked python -m scripts.smoke_desktop dist/graph-in-the-lab-linux-x64-ml.tar.gz --full` passed native startup and all 46 browser tests in 2.6 minutes. `uv run --locked ruff check scripts`, `uv run --locked mypy scripts/smoke_desktop.py`, `git diff --cached --check` and `python -m scripts.check_secrets` passed. Next verify actual cross-platform archives in CI.
