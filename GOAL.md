# graph-in-the-lab — Product goal

Build an approachable scientific workbench that lets students and researchers construct, inspect, simulate and learn from networks without needing to write code, while preserving scientific reproducibility and offering code export for advanced users.

## Product pillars
1. Interactive graph editor, generators, scalable rendering, filters, layouts, rich attributes and portable import/export.
2. Graph algorithm teaching: animated traversal, mathematical intuition, pseudocode, metrics and comparisons.
3. Network dynamics: epidemic spreading, vaccination, diffusion, robustness, ecological processes and intervention experiments.
4. Computational biology: protein interactions, gene regulation, metabolism and food webs; public database adapters with provenance.
5. Graph ML: embeddings, node classification, link prediction, graph classification, graph autoencoders, GNNs, graph RL and carefully qualified causal discovery.
6. Reproducible research: seeded parameter sweeps, independent repetitions, statistical analysis, experiment comparisons, notebook/code export, shareable projects and publication-quality figures.
7. Local-first, accessible application with dependable persistence, privacy, documentation, offline examples and Linux/Windows distribution.

## Audiences and user journeys
- Beginner: generate a network, run BFS, follow animated steps, understand metrics.
- Student: compare random, scale-free and small-world networks, run a robustness experiment, export figures and a notebook.
- Biology learner: import a protein interaction network, inspect evidence, find communities, explain what results do and do not imply.
- ML learner: train a small GCN, inspect predictions and evaluate against leakage-safe baselines.
- Researcher: rerun a versioned experiment with identical inputs, seeds and environment; record uncertainty and limitations.

## Boundaries
No mandatory LLM, account, cloud, telemetry, GPU or paid service. External data access opt-in. No clinical guidance, diagnostic claims, unqualified causal inference or claims that synthetic simulations represent real patients. Avoid implementing a full molecular simulation suite or replacing Gephi/Cytoscape in every feature. Start with English; internationalization architecture should support later German and Vietnamese. Prioritize a correct, usable CPU-first app over impressive but misleading graphics.

## Definition of success
A clean clone can be installed from documented commands; users can create/import/edit/save networks, run and compare scientifically validated experiments offline, reopen projects, and export reproducible outputs. Core desktop and browser journeys pass automated tests on supported OSes. Optional biology and ML features degrade gracefully when dependencies or external services are unavailable. A release must have real tested functionality, no mock-only production screens, and honest performance claims.

## Next target — Quality, Scientific Trust and Beta Readiness

The proposed first public beta is `v0.2.0-beta.1`. Its central test is whether a first-time user can start offline, run an experiment, explain the result and save or share it without a separate manual. A researcher should be able to trace the same result back to its inputs, assumptions and uncertainty, then reproduce it outside the workbench.

Prioritize usability, independent scientific review and stability before adding features. The [roadmap](PLANS.md) defines M33–M40 and the [beta verification criteria](docs/VERIFICATION.md#public-beta-decision) describe the evidence needed for a release decision. The owner selected [Apache-2.0](LICENSE) for project code. A release date remains open.

## Expansion after the verified baseline

On 2026-12-26 the owner requested implementation of [M41–M56](PLANS.md#phase-h--experiments-and-research) and the [150 capabilities](docs/EXPANSION.md). Begin with a saved network, investigate proposed changes, compare results and share one reproducible study. Continue through the data, teaching, scientific and interoperability milestones. Maintain the existing release decision and record any new build separately. Feature development may proceed while signing and human reviews wait.
