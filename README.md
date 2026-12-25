# Graph in the Lab

Build a network, step through an algorithm and test how the network changes under a simulated intervention. Save revisions locally and export a figure, a reproducible Python script or a Jupyter notebook. The built-in lessons work offline on a CPU.

**Try it in two minutes.** Open **Examples → Weighted routes → Algorithms**. Choose Station as the target and run breadth-first search from Depot. Follow the steps, then repeat with Dijkstra. The direct trip takes one hop, but going via Bridge saves 4 km. Continue with [four offline labs](docs/TUTORIALS.md) on routes, robustness, biological evidence and prediction.

Try the [three guided projects](docs/TUTORIALS.md#guided-projects-with-real-observations) with Vermont counties, Iris flowers and Wine classification.

Choose **English**, **Deutsch** or **Tiếng Việt** in the header. You can switch while editing or replaying an algorithm. The workbench remembers the choice in this browser when local storage is available. Project names, data, seeds and exported files keep their original values. Some diagnostics appear in English. German and Vietnamese are available for [language review](docs/VERIFICATION.md#check-the-workbench-languages).

## Preview the project site

Try the [interactive bridge demonstration and two tutorials](docs/SITE.md) locally with `npm run build:site` and `npm run preview:site` after installing the dependencies. The site runs independently of the workbench. Public downloads are pending release approval.

## Open a desktop build

Visit [Portable builds](https://github.com/peteVo/graph-in-the-lab/actions/workflows/portable.yml), choose a successful run on `master` and scroll to **Artifacts**. Choose `graph-in-the-lab-ubuntu-24.04-…` for x86-64 Linux or `graph-in-the-lab-windows-2025-…` for x64 Windows. GitHub may require sign-in for artifact downloads. Artifacts expire after 14 days.

For a menu shortcut, use the [per-user installer](docs/DESKTOP.md#install-for-your-account). For a portable copy, follow these steps.

1. Extract the outer Actions download. [Verify the checksum](docs/DESKTOP.md#verify-a-package) of the inner tarball or ZIP, then extract that archive into a fresh folder. These builds are unsigned.
2. On Linux, run `./graph-in-the-lab` with GTK 3 and WebKitGTK 4.1. On Windows, run `graph-in-the-lab.exe` with Edge WebView2 Runtime.
3. For a browser window, use `./browser.sh` or `browser.cmd` with the desktop window closed. Both launch modes use the same local library. Save before switching.

Core builds include the lessons and ML baselines. A manual workflow run with `include_ml` enabled adds CPU neural training. See [running, building and updating the app](docs/DESKTOP.md) and [troubleshooting](docs/TROUBLESHOOTING.md).

## Run locally

For a source checkout on Linux or Windows, install Git, Node.js 26.13.1 with npm 11.20.0, Python 3.14.10 and uv 0.13.12. Internet access is needed to install dependencies. From a new directory run

```sh
git clone https://github.com/peteVo/graph-in-the-lab.git
cd graph-in-the-lab
npm run check:env
uv sync --locked
npm ci
```

From the repository root, start `npm run dev:api` in one terminal and `npm run dev` in another. Open <http://127.0.0.1:5173/>. Look for **Local API connected**. The API should return `{"status":"ok"}` at <http://127.0.0.1:8000/api/health>. Stop both servers with Ctrl+C.

Use **Help** to build your first graph, **Data table** to edit without WebGL and **Save graph** to create a revision. The application stores your library in SQLite. Live provider requests are opt-in. Read about [privacy and data controls](docs/SECURITY.md) and [backups](docs/PROJECT-STORAGE.md) before sharing.

## Explore the workbench

| Goal | Guides |
| --- | --- |
| Create and inspect a graph | [Editor and shortcuts](docs/WORKBENCH.md) · [Generators](docs/NETWORK-GENERATORS.md) · [File formats](docs/GRAPH-FILES.md) · [Layouts](docs/GRAPH-LAYOUTS.md) |
| Explain a network | [Metrics](docs/GRAPH-ANALYTICS.md) · [Animated algorithms](docs/ANIMATED-ALGORITHMS.md) · [Communities and structure](docs/COMMUNITY-STRUCTURE.md) |
| Simulate change | [Simulation and replay](docs/SIMULATION-ENGINE.md) · [Classroom compartment models](docs/COMPARTMENT-MODELS.md) · [Diffusion](docs/DIFFUSION.md) · [Robustness](docs/ROBUSTNESS.md) |
| Reproduce an experiment | [Design and seeds](docs/EXPERIMENTS.md) · [Statistical comparisons](docs/EXPERIMENT-STATISTICS.md) · [Exports](docs/RESEARCH-EXPORT.md) |
| Explore biology | [Source terms](docs/BIOLOGY-SOURCES.md) · [Interaction evidence](docs/PROTEIN-INTERACTIONS.md) · [Boolean circuits](docs/BOOLEAN-CIRCUITS.md) · [Pathway balance](docs/TOY-FLUX.md) · [Food webs](docs/FOOD-WEBS.md) |
| Learn from graphs | [Baselines](docs/GRAPH-LEARNING.md) · [Embeddings](docs/EMBEDDINGS.md) · [Node classification](docs/NODE-CLASSIFICATION.md) · [Links and whole graphs](docs/LINKS-AND-GRAPHS.md) · [Navigation](docs/NAVIGATION.md) · [Causal graphs](docs/CAUSAL-GRAPHS.md) |

These are teaching and research tools. Treat biological associations, synthetic interventions and single-split prediction scores within their [methodological limits](docs/SCIENCE.md). The simulations provide no clinical guidance. Large graphs can stall the interface. Check [benchmarks and practical limits](docs/PERFORMANCE.md).

## Develop and verify

- [Architecture and development](docs/ARCHITECTURE.md) · [Graph schema and API example](docs/GRAPH-SCHEMA.md) · [OpenAPI](packages/contracts/openapi.json) · [Verification commands](docs/VERIFICATION.md)
- [Changes](docs/CHANGELOG.md) · [Product goal](GOAL.md) · [Roadmap](PLANS.md) · [Development log](docs/DEVELOPMENT-LOG.md)
- [Shared agent instructions](AGENTS.md) · [Orchestration protocol](ORCHESTRATOR.md) · [Google agent entry point](GEMINI.md)

The project's own code is licensed under the [Apache License 2.0](LICENSE). [Vermont county data](docs/projects/vermont.md) and [Iris and Wine credits and terms](backend/ml/data/README.md) and third-party notices apply separately.
