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
