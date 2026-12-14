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
