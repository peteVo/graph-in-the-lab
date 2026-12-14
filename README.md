# graph-in-the-lab

A local-first interactive laboratory for network science, graph algorithms, computational biology and reproducible experiments.

The development build includes a loopback API and a browser screen that verifies the connection.
The [graph schema and API](docs/GRAPH-SCHEMA.md) describe graph creation and revision history.

## Run locally

Install Node.js 26.13.1 (includes npm 11.20.0), Python 3.14.10 and uv 0.13.12. On Windows or Linux, run these commands from the repository root.

```sh
npm run check:env
uv sync --locked
npm ci
```

Start the API with `npm run dev:api` in one terminal and the web app with `npm run dev` in another. Open <http://127.0.0.1:5173/>. The screen should report **Local API connected**. The API also serves its JSON health response at <http://127.0.0.1:8000/api/health>.

Dependency installation requires internet access. Both servers listen on loopback and the running application works offline.

## Verify a checkout

```sh
uv run --locked ruff check
uv run --locked ruff format --check
uv run --locked mypy
uv run --locked pytest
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
