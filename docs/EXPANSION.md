# Expansion backlog

The owner requested the full expansion on 2026-12-26. [PLANS.md](../PLANS.md#phase-h--experiments-and-research) assigns every item to a milestone. The three-digit numbers identify individual capabilities. S, M and L indicate relative effort, from changes in one workflow through work spanning multiple views to substantial new methods, infrastructure or migrations. Check an item only after implementation, testing and integration. Keep the evidence and any partial scope in [the development log](DEVELOPMENT-LOG.md).

Across the workbench, preserve offline CPU operation, English, German and Vietnamese, keyboard and table access, explicit source revisions, deterministic calculations, privacy and backward compatibility. Keep raw input, IDs and machine-readable outputs independent of presentation. Use documented limits and report unsupported cases. An optional service or model must be removable without losing existing work. No external publication, study recruitment or signing is implied.

## A. Start, recover and finish

**Suggested start 001.** A newcomer should be able to predict which network a command will analyze.

- [ ] **001 · S • Show the active input.** Label the saved revision, unsaved draft, filtered subset or generated family beside every Run button.
- [ ] **002 · S • Explain disabled controls.** Show the offending graph property and a safe next action without relying on hover.
- [ ] **003 · S • Give a graph-specific readiness report.** List missing weights, self-loops, parallel edges, direction, disconnected components and which analyses each affects.
- [ ] **004 · M • Offer a task launcher.** Let people start with “Find a route”, “Compare changes” or “Test a prediction” and remember their last choice.
- [ ] **005 · S • Add a return path.** On leaving a result, offer to return to the exact graph, highlighted selection and prior view.
- [ ] **006 · M • Resume recent work.** Show unsaved drafts, paused comparisons and last-opened projects in one local list.
- [x] **007 · S • Differentiate saving and sharing.** Preview what a revision, project bundle, research ZIP or library backup includes before download.
- [ ] **008 · M • Make recovery visible.** Show the draft and latest revision side by side, with a choice to keep both after a conflict.
- [ ] **009 · S • Add a keyboard reference.** Show shortcuts for the active panel, including how to leave a canvas, dialog or playback control.
- [ ] **010 · M • Measure first-run success privately.** Offer an opt-in practice task with local checkpoints and an explicitly requested progress export.

## B. Work with real input data

**Suggested start 011.** The same mapping should import next week's file with the same interpretation.

- [ ] **011 · M • Save import recipes.** Remember column mappings, encoding, delimiters, duplicate policy and expected headers. Preview schema changes on reuse.
- [ ] **012 · M • Add a two-file join report.** Count orphan endpoints, isolated nodes, duplicate IDs and omitted rows with links to the source records.
- [ ] **013 · M • Type attribute columns.** Preview number, category, text, date and missing-value parsing. Keep IDs like 0007 unchanged.
- [ ] **014 · S • Diagnose ambiguous numbers.** Preview sample values under comma and dot decimal conventions independently of interface language.
- [ ] **015 · M • Preview data cleaning.** Show a before-and-after diff for trimming, case normalization, aliases and deduplication. Never merge silently.
- [ ] **016 · S • Download rejected rows.** Preserve row references and readable reasons so a spreadsheet user can correct the source.
- [ ] **017 · M • Join attributes to a saved graph.** Add a node or edge table by stable ID with unmatched rows and name collisions shown first.
- [ ] **018 · M • Import adjacency matrices.** Ask what blank, zero and diagonal entries mean. Check symmetry before interpreting an undirected matrix.
- [ ] **019 · M • Import a two-mode incidence table.** Keep both entity types visible and distinguish original ties from projected ones.
- [ ] **020 · L • Refresh from a local source.** Show added, removed and changed observations before creating a new revision. Preserve prior source fingerprints.

## C. Edit, compare and organize graphs

**Suggested start 021.** Make a comparison possible without duplicating and manually inspecting two projects.

- [x] **021 · M • Compare saved revisions.** Separate topology, labels, attributes, weights and position changes. A layout change should report zero network edits.
- [x] **022 · M • Create named scenarios.** Branch from any saved revision, label the proposed intervention and retain the parent and rationale.
- [ ] **023 · M • Link two canvases.** Synchronize zoom, selection and shared node positions when comparing related revisions.
- [ ] **024 · M • Add bulk editing.** Select a set of nodes or edges by filter, preview a batch operation, then undo it in one step.
- [ ] **025 · S • Bookmark selections.** Save a set of IDs with a name and flag missing members after an edit.
- [ ] **026 · M • Merge projects deliberately.** Preview ID collisions and choose between matching, renaming or keeping both entities.
- [ ] **027 · M • Extract a subgraph.** Fork an induced or edge-selected subset while preserving a map to its source and omitted boundary links.
- [ ] **028 · M • Pin landmarks.** Keep chosen nodes fixed while laying out the rest. Save pin constraints with the view.
- [ ] **029 · S • Explain graph transformations.** Report exactly which loops disappeared, which parallel edges merged and which weights were aggregated.
- [ ] **030 · M • Attach annotations.** Place a note on a node, edge, selection or analysis result and retain its revision context.

## D. Run experiments on a network you care about

**Suggested start 031.** Keep fixed-network results and population-level conclusions clearly separated.

- [x] **031 · M • Use a saved revision in Experiments.** Freeze its snapshot and begin with one supported robustness comparison. Preserve the generated-family option.
- [x] **032 · M • Exhaust single-edge failures.** Evaluate each edge once, from the original graph each time, using the [Two communities fixture](SCIENCE.md#saved-network-failure-comparisons).
- [x] **033 · M • Exhaust single-node removals.** Report both original and surviving denominators. Show isolates and endpoints that disappeared.
- [x] **034 · M • Add a cost-matched comparison.** Compare equal numbers of added links or a common budget supplied by the user.
- [ ] **035 · M • Compare restoration orders.** Replay the exact same damage sequence and score connectivity recovered after each repair.
- [ ] **036 · M • Measure resilience over the entire curve.** Add a clearly normalized area measure and show when it disagrees with the final endpoint.
- [ ] **037 · M • Add failure scenarios by group.** Remove all links with a shared provider or region attribute and compare with size-matched random subsets.
- [ ] **038 · M • Compare multiple saved topologies.** Show which conclusions depend on the network chosen. Require an explicit mapping for matched nodes.
- [x] **039 · L • Search for low-cost improvements.** Rank a bounded list of candidate links and compare a heuristic to exact enumeration on small graphs.
- [ ] **040 · L • Separate sources of variability.** Nest repeated random runs inside each sampled network and report within-network and between-network differences.

## E. Make results easier to defend

**Suggested start 041.** A reader should know what changed, what stayed fixed and which observations count.

- [x] **041 · S • Add a result explanation.** Assemble a deterministic paragraph from outcome, unit, denominator, input, number of independent repeats and limitations.
- [ ] **042 · S • Flag duplicate evidence.** Label identical reruns and deterministic repeats so they cannot silently increase the reported sample size.
- [x] **043 · S • Expose missing outcomes.** List failed, canceled, partial and excluded runs beside each reported estimate. Explain why a comparison is unavailable.
- [x] **044 · M • Show paired differences.** Connect matched observations and plot the individual changes beside the mean change.
- [ ] **045 · M • Lock a primary question.** Save the reference group, endpoint and planned comparisons before running. Mark later exploratory changes.
- [ ] **046 · M • Add a sensitivity grid.** Change one assumption at a time and highlight where rankings or conclusions reverse.
- [x] **047 · M • Show convergence.** Plot running means and variation against independent repetitions. Avoid declaring a winner from repeated peeking.
- [x] **048 · M • Offer practical thresholds.** Let a learner choose the smallest meaningful effect and compare it with the uncertainty interval.
- [ ] **049 · L • Add resampling by design.** Resample appropriate independent units or matched pairs. Test coverage on known synthetic distributions.
- [ ] **050 · L • Add a precision planner.** Use pilot variability to estimate an illustrative run budget and show how uncertain that estimate is.

## F. Make research portable

**Suggested start 051.** A collaborator should be able to inspect one experiment without receiving the rest of the library.

- [ ] **051 · M • Package one study.** Include selected revisions, settings, runs, comparison, figures and notes with an explicit contents preview.
- [x] **052 · M • Add a read-only bundle viewer.** Let a recipient inspect graphs and tables without importing them into a working library or executing code.
- [ ] **053 · M • Explain a failed reproduction.** Report the first difference in data, settings, environment, seed streams, topology, endpoint or presentation.
- [ ] **054 · S • Add a methods draft.** Export plain text and Markdown describing the exact inputs, transformations, estimators and limitations.
- [ ] **055 · S • Generate a data dictionary.** Define every column, unit, category and missing-value convention in exported tables.
- [ ] **056 · M • Track lineage.** Let a figure lead back to a report, run, graph revision and source record through clickable links.
- [ ] **057 · M • Maintain an experiment journal.** Attach hypotheses, failed attempts, decisions and interpretation notes to immutable run IDs.
- [ ] **058 · M • Build an offline report composer.** Arrange selected plots, tables, captions and caveats into a portable accessible HTML document.
- [ ] **059 · M • Export citation metadata.** Include software versions, source license fields, dataset credits and a reusable bibliography.
- [ ] **060 · L • Support long-lived studies.** Open older study formats with explicit migration previews, read-only fallback and regression fixtures across releases.

## G. Teach algorithms by making predictions

**Suggested start 061.** Use the Weighted routes example. Ask why fewer hops can cost more.

- [ ] **061 · M • Synchronize two algorithm replays.** Compare breadth-first search and Dijkstra on identical snapshots. Align on meaningful events.
- [ ] **062 · S • Add prediction pauses.** Ask which node comes next or which route wins before revealing a trace step.
- [ ] **063 · M • Show internal state.** Present the frontier, priority queue, visited set and parent map beside the animation.
- [ ] **064 · S • Explain a tie.** Show which equal-cost choices were available and how deterministic ordering selected one.
- [ ] **065 · M • Edit and replay.** Change one weight, then find the earliest point where the two algorithm traces diverge.
- [ ] **066 · S • Count work.** Show visited vertices, examined edges and relaxations separately from wall-clock animation duration.
- [ ] **067 · M • Make counterexamples interactive.** Let students find a graph where a greedy choice fails and compare with an exact answer on tiny inputs.
- [ ] **068 · M • Teach strongly connected components.** Animate discovery and collapse the groups into a directed acyclic graph.
- [ ] **069 · M • Teach bipartite matching.** Use classroom assignments with unmatched items, alternating paths and capacity limits.
- [ ] **070 · M • Add route alternatives.** Show the next few distinct simple routes and how much they overlap with the shortest one.

## H. Expand network science

**Suggested start 071.** Comparing an observed pattern with a plausible alternative gives meaning to a metric.

- [ ] **071 · M • Compare with a random reference.** Start with graphs matched on node and edge counts. Show the observed statistic inside the simulated distribution.
- [ ] **072 · L • Add degree-preserving rewiring.** Explain simple-graph constraints, rejected swaps, sampling assumptions and limitations on mixing.
- [ ] **073 · M • Measure community stability.** Repeat a method across seeds and resolutions, then show how often each pair lands together.
- [ ] **074 · M • Explain centrality disagreement.** Compare rank changes between degree, betweenness, closeness and PageRank. Locate a counterexample.
- [ ] **075 · M • Add personalized PageRank.** Compare rankings from different seed sets, with explicit handling of dangling nodes.
- [ ] **076 · M • Analyze two-mode networks directly.** Compare author–paper or student–course structure with the projection and show information lost.
- [ ] **077 · M • Add mixing matrices.** Compare observed ties across categories with expected counts under an explicit reference model.
- [ ] **078 · M • Examine structural roles.** Group nodes with similar neighborhood patterns and contrast equivalent roles with dense communities.
- [ ] **079 · L • Explore spectral structure.** Relate Laplacian eigenvectors to components and approximate cuts. Explain disconnected and repeated-eigenvalue cases.
- [ ] **080 · M • Match small patterns.** Let users draw a bounded three- or four-node pattern and inspect occurrences, counting each match consistently.

## I. Explore change over time and space

**Suggested start 081.** Use two ordinary revisions before introducing a new graph schema.

- [ ] **081 · M • Compare snapshots over time.** Match stable IDs, keep positions aligned, and show additions, removals and changed attributes.
- [ ] **082 · L • Import timestamped events.** Specify time zone, ordering for ties, interval boundaries and treatment of repeated contacts.
- [ ] **083 · M • Add a time brush.** After event import, select a window, replay it and export the exact filter with the figure.
- [ ] **084 · L • Compute time-respecting routes.** Show an apparent static route that is impossible because the connections occur in the wrong order.
- [ ] **085 · M • Compare changing membership.** Show community splits and merges using overlap, with uncertainty for ambiguous matches.
- [ ] **086 · M • Track burstiness.** Display inter-event gaps, activity by time and gaps in data collection separately.
- [ ] **087 · L • Support multiple edge layers.** Compare transport modes or collaboration types without aggregating them by default.
- [ ] **088 · M • Add a geographic view.** Plot user-supplied coordinates on an offline background with explicit coordinate units and source attribution.
- [ ] **089 · M • Compare accessibility.** For a synthetic transport network, show which destinations are reachable within a chosen time budget.
- [ ] **090 · L • Explore hypergraphs.** Preserve a group event as one relationship. Compare its incidence graph with the clique expansion.

## J. Make pictures tell the whole story

**Suggested start 091.** Let someone select a surprising result and see the evidence for it.

- [ ] **091 · M • Link plots to graph selections.** Select a histogram bin or scatterplot region to highlight corresponding nodes and table rows.
- [ ] **092 · M • Offer a matrix view.** Reorder rows and columns by community, ID or degree and inspect individual entries.
- [ ] **093 · M • Add small multiples.** Compare four scenarios with fixed coordinates, scales and legends so visual changes represent changed data.
- [ ] **094 · S • Preview each visual mapping.** Show its numerical range, units, missing values and the effect of clamping before applying it.
- [ ] **095 · M • Add shape and line encodings.** Make group membership, selection and status readable without color. Test in grayscale.
- [ ] **096 · M • Add a label priority system.** Keep selected nodes, landmarks and changed edges readable at several zoom levels.
- [ ] **097 · M • Compose a network figure.** Export the current graph with editable labels, legend, scale and an optional caption in SVG and PDF.
- [ ] **098 · M • Summarize a view in text.** Generate a table-backed description of graph size, key changes, selected entities and uncertainty.
- [ ] **099 · M • Compare model residuals.** Map errors or deviations back to the relevant regions of a graph with a common color scale.
- [ ] **100 · S • Provide print presets.** Preview single-column, landscape classroom and grayscale output at the intended physical size.

## K. Improve the learning and ML tools

**Suggested start 101.** Preserve earlier model results before adding another model family.

- [ ] **101 · M • Keep project-specific training histories.** Store completed reports separately, migrate the existing latest report and let users pin meaningful runs.
- [ ] **102 · M • Compare models fairly.** Check dataset revision, feature transformations, split and evaluation population before combining scores.
- [ ] **103 · M • Explain where labels enter.** Show a split diagram with the feature and label access available at each stage.
- [ ] **104 · M • Run ablations.** Compare features alone, structure alone and both together using the same split and training budget.
- [ ] **105 · M • Add error exploration.** Select a confusion-matrix cell and inspect the associated graph neighborhoods and individual predictions.
- [ ] **106 · M • Investigate calibration.** Compare predicted confidence with empirical accuracy. Display group sizes and flag bins with sparse evidence.
- [ ] **107 · M • Reveal test-use history.** Warn when a held-out score has already informed repeated model selection. Keep the teaching reveal reversible visually.
- [ ] **108 · L • Import custom learning datasets.** Require the user to declare the task, target, permissible features and split groups. Check duplicates across splits.
- [ ] **109 · L • Compare splits by group or time.** Test transfer to unseen groups or future snapshots and make training-time information constraints explicit.
- [ ] **110 · M • Teach message passing on a tiny graph.** Let students hand-compute one aggregation step, then inspect the intermediate vectors and compare with the engine.

## L. Expand guided projects and scientific interpretation

**Suggested start 111.** Extend the bridge example without adding any data dependencies.

- [x] **111 · S • Build a bridge-design challenge.** Give the learner one extra link. Ask for a prediction, a before-and-after check and an explanation of the remaining risk.
- [ ] **112 · M • Add a fictional transit map.** Compare fewest transfers, shortest travel time and disruption recovery on one original dataset.
- [ ] **113 · M • Add a collaboration exercise.** Show how a paper with many authors changes a projected coauthorship network. Preserve the underlying two-mode data.
- [ ] **114 · M • Add a local infrastructure lesson.** Compare reliability of fictional water or service networks at equal cost. Keep assumptions and units visible.
- [ ] **115 · S • Extend Vermont counties.** Ask why a shared border, a road connection and a short travel time answer different questions.
- [ ] **116 · S • Extend Iris and Wine.** Ask how changing feature scaling or neighbor count changes the constructed graph and the interpretation of a score.
- [ ] **117 · M • Add an evidence audit activity.** On the fictional interaction network, distinguish recorded observations, derived links, missing information and unsupported claims.
- [ ] **118 · M • Add an ecological uncertainty activity.** Compare alternate published or synthetic food-web reconstructions and show which descriptive conclusions depend on missing observations.
- [ ] **119 · M • Build a causal reasoning gallery.** Use synthetic nonclinical examples of chains, forks and colliders. Ask which interpretations the graph alone cannot establish.
- [ ] **120 · M • Add a replication challenge.** Give a learner two nearly identical study bundles and ask them to locate the first difference that explains the outputs.

## M. Support instructors and groups while staying offline

**Suggested start 121.** An instructor should be able to hand out a task without accounts or a class server.

- [ ] **121 · M • Export an assignment file.** Package a question, starter graph, allowed tools, required outputs and optional hints. Keep the instructor solution separate.
- [ ] **122 · M • Build a lesson player.** Sequence existing tools and examples with checkpoints and a clear way to leave guided mode.
- [ ] **123 · S • Give graduated hints.** Start with a conceptual prompt, then a location, then a worked example. Let learners choose how much to reveal.
- [ ] **124 · M • Check answers by properties.** Accept any valid spanning tree or shortest path when several solutions tie. Give feedback on the violated constraint.
- [ ] **125 · M • Generate equivalent variants.** Produce seeded versions of a problem and verify that each one has a solution of comparable difficulty.
- [ ] **126 · M • Create a teacher projection mode.** Enlarge the active graph, show the current question and reveal steps on keyboard input.
- [ ] **127 · M • Capture student reasoning.** Save a short prediction, selected evidence and interpretation alongside the final graph.
- [ ] **128 · M • Enable offline peer review.** Export a read-only copy and let another person return comments anchored to revision and object IDs.
- [ ] **129 · S • Publish a multilingual glossary.** Pair key concepts with definitions, examples and counterexamples in English, German and Vietnamese after fluent review.
- [ ] **130 · M • Create classroom reset profiles.** Open a disposable practice library per session with an explicit export and a safe return to the original library.

## N. Improve responsiveness, resilience and accessibility

**Suggested start 131.** Keep the application usable while a large graph is being displayed.

- [ ] **131 · M • Provide an immediate table view.** Open a large graph with counts and a usable table while rendering proceeds. Expose progress and cancellation.
- [ ] **132 · M • Measure slow interactions by phase.** Track time to first useful view, input delay, transfer, layout, redraw and longest pause on the existing fixtures.
- [ ] **133 · L • Reduce work on the main thread.** Prototype validated indexing or filtering in a worker. Measure serialization and memory costs before adopting it.
- [ ] **134 · M • Show an explicit overview for large networks.** Aggregate groups at low zoom and restore exact objects on demand. State which data analyses use.
- [ ] **135 · M • Add a local diagnostics export.** Preview platform, versions, timings and error codes. Exclude graph contents, personal paths and project names by default.
- [ ] **136 · M • Add a backup rehearsal.** Validate a copied backup, open it as a separate library, compare record counts and let the user return safely.
- [ ] **137 · M • Add a storage manager.** Explain disk use by snapshots, frames and exports. Offer previews and backups before any deletion.
- [ ] **138 · M • Test interrupted operations.** Exercise disk-full conditions, abrupt shutdown and restart during import, migration and long comparisons on disposable libraries.
- [ ] **139 · M • Improve nonvisual replay.** Provide a navigable event log with concise step descriptions, optional announcements and an equivalent table.
- [ ] **140 · M • Add a persistent localization check.** Detect missing messages, formatting regressions and clipped long labels. Check keyboard interaction at 200% zoom.

## O. Make advanced workflows reusable

**Suggested start 141.** Let researchers run one saved design repeatedly without driving the GUI.

- [ ] **141 · M • Create a local command-line runner.** Support validate, preview, run, compare and export against explicit files. Return stable machine-readable results.
- [ ] **142 · M • Publish a small Python interface.** Wrap the same versioned operations as the CLI and workbench. Include a documented example and parity tests.
- [ ] **143 · M • Build a reproducible recipe format.** Store a linear sequence of import, filter, transform, analyze and export steps with exact source revisions.
- [ ] **144 · L • Add a visual workflow editor.** Start from proven recipes, validate connections between steps and provide preview and cancel before executing expensive operations.
- [ ] **145 · M • Add a formula builder.** Support a bounded set of arithmetic and aggregate operations with units, missing-value handling and a preview. Keep arbitrary code out of project files.
- [ ] **146 · M • Create a local dataset catalog.** List source, attribution, version, checksum, preprocessing and restrictions. Allow explicit import of reviewed packs.
- [ ] **147 · M • Add a reusable validation suite for contributed examples.** Require a provenance record, expected answer, acceptance tolerance, accessibility check and offline fallback.
- [ ] **148 · L • Design a declarative extension format.** Begin with lessons, color scales and reporting templates. Keep imported content separate from executable plugins.
- [ ] **149 · M • Generate a searchable help index.** Link descriptions, synonyms and error messages to worked examples and the relevant command in the current language.
- [ ] **150 · L • Consider an optional local explanation assistant.** Restrict it to selected results and documented definitions. Require source links and numeric checks. Keep every core task usable when it is absent.

## Pilot findings that should change the order

| Observation | Move up | Measure again |
| --- | --- | --- |
| People run a generated design believing it uses the canvas | 001 and 031 | Correct identification of the input before execution |
| People save a project and lose the simulation they meant to share | 007 and 051 | A recipient can find the chosen result in the file |
| People abandon imports | 011, 012 and 016 | Correctly imported records and time to first usable graph |
| People report a mean without understanding repetitions | 041 through 044 | Explanation of the unit of analysis, denominator and uncertainty |
| People find the answer but cannot explain why | 061, 062 and 065 | Successful prediction on a different small graph |
| People cannot operate the graph with their input method | 009, 095 and 139 | Equivalent completion by keyboard or assistive technology |
| People stop interacting while a large graph renders | 131 through 134 | Time to first useful action and longest input pause |
| People repeatedly compare models by manually copying numbers | 101 through 105 | Matched comparisons with retained source records |

## Scope discipline

Keep accounts, telemetry, network access, GPU training and language models optional. Defer real-time collaboration, cloud hosting, arbitrary executable plugins and new platform ports unless the owner separately approves them. Prefer an accurate explanation and a useful comparison over adding another method to a menu. Treat the size estimates as hypotheses. Revisit priorities after real sessions.
