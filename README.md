# graph-in-the-lab

A local-first interactive laboratory for network science, graph algorithms, computational biology and reproducible experiments.

The development build includes a graph editor, an accessible data table and a loopback API. The [graph schema and API](docs/GRAPH-SCHEMA.md) describe graph creation and revision history.

## Run locally

Install Node.js 26.13.1 (includes npm 11.20.0), Python 3.14.10 and uv 0.13.12. On Windows or Linux, run these commands from the repository root.

```sh
npm run check:env
uv sync --locked
npm ci
```

Start the API with `npm run dev:api` in one terminal and the web app with `npm run dev` in another. Open <http://127.0.0.1:5173/>. The screen should report **Local API connected**. The API also serves its JSON health response at <http://127.0.0.1:8000/api/health>.

Dependency installation requires internet access. Both servers listen on loopback and the running application works offline. Review [security, privacy and accessibility](docs/SECURITY.md) before sharing data or backups.

Open the synthetic **Two communities** example or start a **New graph**. Add nodes and use **Connect** to draw an edge. On the canvas, drag a node to move it. **Data table** lets you select nodes or edges and change their properties with the keyboard. In the canvas, use the arrow keys to pan, plus and minus to zoom, and zero to fit the graph.

Open **Help** for a guided first graph or **Examples** for built-in networks. Use **Commands** or Ctrl+K (Command+K on macOS) to search workbench actions. The **Theme** control follows the system or remembers a light or dark preference in the browser. See the [workbench guide](docs/WORKBENCH.md).

Use **Save graph** to create a revision and reopen it from **Projects**. Edits autosave to a recoverable draft in the same browser. Use **Project** to edit the description and save filters and display settings as named views. **Import and backup** opens a portable project bundle or downloads a backup of the full library. See the [project storage and recovery guide](docs/PROJECT-STORAGE.md).

Use **Generate** to choose a [network family](docs/NETWORK-GENERATORS.md), set the parameters and seed, and preview a graph before opening it for editing.

Use **Graph files** to [import and export graphs](docs/GRAPH-FILES.md), including mapped CSV, Graph JSON, GraphML, GEXF and plain lists.

Use **Explore** to apply a [graph layout](docs/GRAPH-LAYOUTS.md), filter nodes and edges, or map node color and size. **Cancel layout** keeps your current positions. On larger graphs, zoom in for labels or use the table. See [performance and limits](docs/PERFORMANCE.md). Select a node in the canvas or data table to show its component or ego network. Select a table column heading to sort it.

Use **Analytics** to inspect [network metrics](docs/GRAPH-ANALYTICS.md) for the full graph or the nodes and edges visible after filtering. Choose unweighted hops or edge weights as path lengths, then run the analysis to see degree distributions, components, distances and centralities.

Open **Algorithms** to [animate a graph algorithm](docs/ANIMATED-ALGORITHMS.md). Select a method and its inputs, then play, pause or seek through the recorded steps while the canvas and pseudocode track the current operation.

Open **Structure** to compare seeded community partitions, color the canvas, export membership, and inspect cores, bridges, articulation points, motifs and bipartite sets. See the [community and structure guide](docs/COMMUNITY-STRUCTURE.md).

Open **Simulate** to [run a seeded token walk](docs/SIMULATION-ENGINE.md). Choose a source node and an update rule. Replay the timeline or reopen a saved run to inspect its original graph, parameters and node states.

The **Model** menu also offers [SI, SIS, SIR and SEIR classroom simulations](docs/COMPARTMENT-MODELS.md). Choose initial states, contact assumptions and optional interventions. The timeline links each stored graph state to its compartment counts. These illustrative parameters have no clinical interpretation.

For [diffusion and collective dynamics](docs/DIFFUSION.md), try an independent cascade, a linear threshold, a random walk, opinion averaging or phase synchronization. Select initial nodes and optionally exclude others, then replay each update on the original graph.

Choose **Robustness** in **Simulate** to [remove and restore nodes or edges](docs/ROBUSTNESS.md). Compare random, degree and betweenness orders. Inspect connectivity, efficiency and the largest component against original or remaining node counts.

Open **Experiments** to [compare generated networks](docs/EXPERIMENTS.md) using the robustness or classroom SIR template. Preview the grid and seeds, run the batch, inspect individual replays or rerun a saved plan.

After an experiment finishes, choose **Compare results** to [inspect endpoint distributions, compare effects and estimate uncertainty](docs/EXPERIMENT-STATISTICS.md). Change the reference cell or switch from t intervals to a seeded percentile bootstrap.

In the comparison report, use **Export format** to [download results, figures, a standalone Python script or a Jupyter notebook](docs/RESEARCH-EXPORT.md). The ZIP also includes graph projects, dependency versions and checksums.

Use **Biology** to [preview fictional records or query a public source](docs/BIOLOGY-SOURCES.md). Live lookups are opt-in. Check identifiers, organism, release and evidence before using a graph.

For STRING or BioGRID, [explore interactions](docs/PROTEIN-INTERACTIONS.md) to compare evidence, inspect neighbors and export community membership.

Use **Biology → Boolean circuits** to [compare update rules and explore attractors](docs/BOOLEAN-CIRCUITS.md) with two or three fictional switches.

Open **Biology → Pathway balance** to [compare capacity limits in a fictional pathway](docs/TOY-FLUX.md) and see why a connected route can still be infeasible.

In **Biology → Food webs**, [follow removal cascades or compare predator and prey trajectories](docs/FOOD-WEBS.md) with a fixed reference.

Use **Graph ML** to [compare three baselines with reproducible inductive or transductive splits](docs/GRAPH-LEARNING.md). The two synthetic networks and [licensed Iris and Wine tables](backend/ml/data/README.md) run offline. In **Embeddings**, [compare spectral and walk-based clusters](docs/EMBEDDINGS.md), inspect the two principal components and export the full vectors. With the optional PyTorch and PyG environment, [train a GCN or GraphSAGE classifier](docs/NODE-CLASSIFICATION.md), compare validation scores and export the selected checkpoint. Use the same panel to [rank missing links or classify entire graphs](docs/LINKS-AND-GRAPHS.md).

In **Graph ML → Navigation**, [train a route policy](docs/NAVIGATION.md), compare it with random and shortest-path choices, and replay successes and failures. This exercise runs without optional ML packages.

In **Graph ML → Causal graphs**, [edit a synthetic causal model](docs/CAUSAL-GRAPHS.md), check d-separation, simulate a hard intervention and inspect which directions remain ambiguous from observations.

## Verify a checkout

```sh
uv run --locked ruff check
uv run --locked ruff format --check
uv run --locked mypy
uv run --locked pytest
uv run --locked python -m scripts.verify_exports
npm run lint
npm run contracts:check
npm run format:check
npm run typecheck
npm test
npm run build
npm exec -- playwright install chromium
npm run test:e2e
```

On Linux, use `npm exec -- playwright install --with-deps chromium` if system browser libraries are missing. The browser test starts two separate loopback servers and writes screenshots and its report under `apps/web/`.

## Start here

- [GOAL.md](GOAL.md): product scope and success criteria.
- [PLANS.md](PLANS.md): ordered implementation milestones and acceptance gates.
- [AGENTS.md](AGENTS.md): shared instructions for all coding agents.
- [ORCHESTRATOR.md](ORCHESTRATOR.md): provider-neutral delegation, testing and delivery.
- [GEMINI.md](GEMINI.md): Google-agent entry point.
- [Architecture](docs/ARCHITECTURE.md), [verification](docs/VERIFICATION.md) and [scientific methods](docs/SCIENCE.md).
- [Progress log](docs/DEVELOPMENT-LOG.md).

The roadmap targets Linux and Windows with an optional desktop package and a CPU-first scientific core. The project license is pending owner selection.
