# Verification and delivery gates

Every milestone: targeted unit/integration tests; lint, format, types; relevant regression and build; actual user workflow; update log and push; remote CI on exact SHA. Never present unexecuted tests as passed.

## Test matrix
- Python: pytest domain/API/storage; property-based graph and conservation invariants; schema migrations and malformed imports; seeded scientific reference tests.
- Frontend: Vitest state/interaction tests, accessibility checks, Playwright real API flows, screenshots for critical visual states (review them, not just generate).
- End-to-end: generate/edit/save/reopen, import/export, algorithm playback, epidemic and robustness simulation, experiment cancellation/restart, compare results and run exported notebook. Biology offline fixtures, optional opt-in live adapters; ML tiny CPU fixtures and held-out metrics.
- CI: Linux and Windows clean installs, lockfile checks, lint/types/test/build. Separate optional ML and packaging jobs; no mandatory external services or GPU. Upload relevant test artifacts, logs and packages; verify actual startup. Use pinned action versions and least privilege.
- Performance: document machine, graph size/density, versions, elapsed time, memory and FPS if measured. Establish reproducible budgets before claiming scale support. Include cancellation/resource limits.
- Security: parser limits, zip traversal, XML external entities, untrusted model artifacts, injection, network binding, origin protections, secrets scan, dependency vulnerabilities and privacy. Do not execute code from imported files.
- Accessibility: keyboard navigation, focus, contrast, screen-reader labels, alternate data table, reduced motion.

## Evidence template
Milestone / commit / OS / command / exit status / test counts / artifact or CI URL / scientific fixture and expected tolerance / failures or skipped coverage / next action. Use actual counts. Distinguish locally passed vs remotely passed. A remote check that is pending is pending, not green. External limitations documented and independent work continues.

## Verify a source checkout

Use the versions in `.node-version`, `.python-version`, `package.json` and `pyproject.toml`. From the repository root run

```sh
npm run check:env
uv lock --check
uv sync --locked
npm ci
python -m scripts.check_secrets
npm audit --audit-level=high
uv audit --locked
uv run --locked ruff check
uv run --locked ruff format --check
uv run --locked mypy
uv run --locked pytest
uv run --locked python -m scripts.verify_exports
uv run --locked --extra leiden pytest tests/test_structure.py tests/test_layouts.py -k "optional_leiden or optional_igraph"
npm run contracts:check
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
npm exec -- playwright install chromium
npm run test:e2e
git diff --check
```

Keep the full audit result for release review. For development CI only, see the [temporary ImageMath exception](SECURITY.md#pillow-imagemath-advisory).

On Linux, use `npm exec -- playwright install --with-deps chromium` if system browser libraries are missing. The tests use ports 8001 and 5174 and their own temporary library. Review screenshots under `apps/web/test-results/` and the report in `apps/web/playwright-report/`. The standalone [notebook check](RESEARCH-EXPORT.md#maintainer-verification) executes only its own generated fixtures.

The core suite intentionally skips tests requiring optional packages. Run the following separately in a shell using the same checkout.

```sh
uv run --locked --extra ml python -m scripts.verify_ml
uv run --locked --extra ml pytest tests/test_training.py tests/test_task_training.py
GRAPH_IN_THE_LAB_TEST_ML=1 npm run test:e2e -- training.spec.ts
```

The last line uses a POSIX shell. In PowerShell, set `$env:GRAPH_IN_THE_LAB_TEST_ML = "1"`, run `npm run test:e2e -- training.spec.ts`, then clear it with `Remove-Item Env:GRAPH_IN_THE_LAB_TEST_ML`. Run optional and core commands sequentially because uv can change the active package set.

## Check the workbench languages

Run `npm test`, `npm run build` and `npm run test:e2e -- locale.spec.ts`. The tests cover storage failure, English fallback, template substitutions, number formats, keyboard access and undo. Compare the seeded graph, downloaded analysis JSON, paired experiment plan and replay step across English, German and Vietnamese. Inspect the 390 px screenshots for clipped labels and controls.

For M40 sign-off, ask a fluent reader of each translation to complete the same tasks without prompts. Include a validation error, the bridge lesson, a seeded experiment and an explanation of its uncertainty. Check keyboard navigation, long labels at 200% zoom, accessible names, decimal separators, units and the distinction between an observation and a prediction. Record the build, language, platform, task, problematic wording, suggested correction and retest outcome. Use synthetic data and omit personal details. Automated checks cannot assess the scientific meaning of a translation.

## Check a distribution

Follow [portable build verification](DESKTOP.md#verify-a-package) with `--full`. Check both the native completion message and Playwright's final counts. The automated window test creates, saves and reopens a graph and runs a layout. The Chromium suite covers the broader workflows using the packaged API and assets. Both tests use temporary libraries.

For a release candidate, match the commit identifier on the CI and Portable builds runs to the checked-out SHA. Verify both operating systems, optional CPU tests and both archives. Check each extracted archive against its own checksum. Record the OS, platform dependencies and unsupported configurations with the evidence. Keep signed distribution, GPU behavior and physical-device coverage separate from hosted runner results.

## Public beta decision

For the proposed `v0.2.0-beta.1`, attach the following evidence to the candidate commit in the [development log](DEVELOPMENT-LOG.md). Record the build used for each observation and repeat affected checks after fixes.

| Question | Evidence for the decision |
| --- | --- |
| Can a beginner finish unaided? | M33 and M38 observations of starting offline, generating a graph, running an experiment, explaining the result and reopening saved work. Report attempts, completions, assistance and remaining barriers. |
| Can a researcher trust the result? | M34 independent comparisons, assumptions and discrepancy resolutions, plus M37 dataset permissions, provenance and reproduced outputs. Include the exported script and notebook checks. |
| Will the workbench stay responsive and preserve work? | M35 repeated measurements against the [performance budgets](PERFORMANCE.md), including outliers under load, and successful cancellation, recovery and backup tests. |
| Can people install and update safely? | M36 license decision, notices, verified signatures and checksums, physical Windows and Linux results, and update and rollback evidence. Include the exact artifacts tested. |
| What changed after the pilot? | M38 anonymized findings, fixes, retests and known limitations. Keep participant identities and private datasets out of version control. |

Recommend **hold** if a required check is missing, a critical issue remains, or a known error could change a scientific conclusion or cause data loss. Record the issue and the evidence needed to clear it. Otherwise, record the candidate SHA, passing CI and package runs, residual risks and a recommendation for owner review. Publishing a public beta is a separate decision.

Use the [distribution checklist](DISTRIBUTION.md) to record the exact candidate and perform physical-device checks. The [pilot field guide](PILOT.md) is preparation for observation after those checks. Automated checks and developer walkthroughs do not count as participant evidence.
