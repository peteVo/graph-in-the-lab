# M33 workbench usability review

## Scope and method

On 2026-12-20 the integration reviewer used Playwright Chromium with SwiftShader, the production web build and a disposable local SQLite database. The reference build was `c21174e`. The report comparison starts after the new experiment introduction and before the interval note. All captures use synthetic projects. Browser automation can demonstrate the steps a person can take. The [pilot](#pilot-tasks) will measure whether people discover them and understand the output.

Start with an empty library at 1280 × 720, light theme and reduced motion. **Two communities** is a built-in example. Generate the default 24-node graph, preview it, use it and save. In Algorithms run breadth-first search and seek to the end. Open Experiments, give the design a name, preview and queue the defaults. After all 12 runs finish, choose Compare results. Reload, open the saved graph, then the named experiment under Saved experiments. This run returned six rows with two repetitions each. The first mean was 0.75. Both records reopened. In this example the 24-node graph belongs to the editor. Each batch run starts from a generated 20-node network.

Axe checks for WCAG A/AA tags through 2.2 reported no violations on the light canvas, Help and each of the ten main tool entry states, or on the populated dark mobile workspace. The editor tests cover the keyboard table and WebGL fallback separately. These checks do not establish full accessibility. A screen-reader walkthrough and observation on real touch devices remain open.

## Findings and retests

P0 blocks a task or can silently change a result. P1 substantially impedes completion or interpretation. P2 causes recoverable confusion. P3 covers polish.

| Severity and steps to reproduce | Original behavior | Correction and retest |
| --- | --- | --- |
| P0 · In Help start a new graph, enable Directed edges, add two nodes, choose Connect, then Node 1 and Node 2. | The last node added became the implicit source. The first selection committed [2 → 1](audit/connect-before.png). | The guide starts with no endpoints. One selection creates no edge. The second creates [1 → 2](audit/connect-after.png), which persisted after reload. The editor toolbar still supports preselection. |
| P1 · Open a library with twelve saved projects at 390 × 844 and 320 × 780. | The [open list](audit/saved-mobile-before.png) pushed the toolbar to y = 849 and 884 respectively. | A [counted disclosure](audit/saved-mobile-after.png) keeps the toolbar at y = 294 and 373. Expand, open a project, confirm collapse and focus return, then resize to desktop and verify the current revision. |
| P1 · From an empty library open Help with Enter. Follow it through saving. | The [first action](audit/help-before.png) was below the initial viewport, focus remained on Help and four Tab presses were needed to enter the panel. Saving offered another blank graph. | [First graph guide](audit/help-after.png) is in Projects. Opening focuses the heading and shows the current step. Saving offers Open experiments and retains keyboard focus. Close returns to Help. |
| P1 · Open Experiments with an editor graph visible. Identify the input before preview. | The [original form](audit/Experiments-before.png) explained generation below the controls. The editor title could suggest the graph would be reused. | The [revised form](audit/Experiments-after.png) explains new networks first and points to Simulate for the open graph. Results explain the original-node denominator. |
| P2 · Compare the default removal runs. Inspect the first 95% interval. | [0.1147 to 1.3853](audit/report-before.png) could look like an impossible observed share. | The [report](audit/report-after.png) distinguishes unbounded t intervals from bounded observations. The same values remain visible. |

## Screen inventory and journey coverage

The application has one workbench with interchangeable panels. Each row lists the salient modes and the relevant browser checks under `apps/web/e2e`. Panel entry screenshots and automated exercises cover different states. Saved records, errors and intermediate screens require the indicated steps.

| Surface | Inspection and regression |
| --- | --- |
| App shell, connection, themes, examples, Commands, Help | Start with no project, search and dismiss commands, switch theme, resize and reopen. Check focus and contrast in `startup`, `workbench` and `privacy`. |
| Projects, settings, drafts, saved views, transfer, backup | Recover a draft after reload, persist and apply a filter, export and reimport a bundle, cancel hiding, then confirm. See `projects` and `privacy`. |
| Canvas, minimap, data table, Inspector | Select and edit, pan, drag, sort, connect, undo and redo. Use the table with WebGL unavailable. See `editor` and `workbench`. |
| Generate, Graph files, Explore | **Beginner**. Reject too many edges, correct the count and check preview vs saved graph. Review import diagnostics, paged rows, layout cancellation, filters and legends in `generators`, `graph-files` and `explore`. |
| Analytics, Algorithms, Structure | Inspect degree and path units, seek BFS, compare a weighted route, inspect components, partitions and motifs. See `analytics`, `algorithms` and `structure`. |
| Simulate, timeline and run library | Inspect an immutable snapshot, step, pause, replay and compare node states to graph counts. See `simulation`, `diffusion`, `compartments` and `robustness`. |
| Experiments, saved batches, comparisons, exports | **Student**. Preview the family comparison, correct an oversized design, queue, interpret shares and inspect figures and notebook. **Researcher**. Resume, replay, rerun and compare output digests and uncertainty. See `experiments`, `statistics` and `research-export`. |
| Biology sources, evidence and interaction analysis, circuits, token balance, food webs | **Biology learner**. Check fictional provenance, change evidence threshold and inspect groups. Recover from a simulated lookup error offline. Inspect limits of the three toy models. See `biology`, `interactions`, `circuits`, `balance` and `ecology`. |
| Graph ML, datasets, baselines, embeddings, neural tasks, navigation and causal graphs | **ML learner**. Inspect the split and baselines before test scores, check predictions, training charts and export. Distinguish the optional CPU build and synthetic examples. See `learning`, `training`, `navigation` and `causal`. |

## Pilot tasks

Use a disposable library on the packaged candidate. Ask for consent before observing. Give one goal at a time without naming controls. Allow participants to stop. Offer help only after noting the point of difficulty.

1. Make a network, save it and find a route. Explain which quantity the route minimizes.
2. Compare two removal strategies across network families. Identify the input graph, what a row measures, the denominator and one source of uncertainty.
3. Recover a saved graph and a completed experiment after restarting. Explain the difference between a draft and a saved revision.
4. Choose a guided project appropriate to the participant. For the evidence example ask which claims the data support. For ML ask when to use test labels. For research ask how to reproduce a result and distinguish a rerun from an independent sample.
5. Export the work and explain what can be learned from the file without the app.

Record the build, platform, input method, broad audience, task, elapsed time, assistance, errors, recovery and interpretation in anonymized notes. Count unassisted completion, assisted completion, incorrect interpretation, abandonment and skipped tasks separately. Include failures in the denominator of attempts. Keep identities, personal files and raw recordings out of the repository. No participant observations have been collected in this audit.
