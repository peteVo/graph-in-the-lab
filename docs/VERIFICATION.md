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
