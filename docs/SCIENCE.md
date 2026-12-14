# Scientific methodology and reproducibility

Before implementing each method, document equations or algorithm, source/reference, valid graph types, parameter ranges, units, initialization, update order, limitations and expected invariants. Cite original papers or authoritative documentation in code/docs after verifying them; do not invent citations.

- Random graphs: distinguish G(n,p) vs G(n,m), BA attachment constraints and WS rewiring conventions. Empirical distributions are not proof of a universal power law.
- Metrics: directed paths, disconnected distances, zero/negative edge weights and normalization must be explicit. Graph coloring need not be optimal; community detection is heuristic.
- Epidemics: distinguish probability per step from continuous rate, homogeneous mixing from edge-based dynamics, and synchronous from event-driven transitions. Preserve population and nonnegative states; vaccination assumptions explicit. R0 must be defined for the implemented model, not reused blindly.
- Robustness: declare static vs adaptive attacks, component denominator and pairing across trials; random interventions need multiple independent repetitions.
- Biology: association networks do not establish direct physical or causal links without evidence. Preserve evidence type, organism, ID mappings, confidence, database version and license. Metabolic graph connectivity is not equivalent to flux. Toy ecological/regulatory dynamics are educational assumptions.
- Statistics: report replicate unit, sample size, uncertainty method, seed and effect size. Do not treat repeated time steps as independent replicates. Multiple comparisons require correction or explicit exploratory labeling.
- ML: split before leakage-prone preprocessing, use appropriate baselines and held-out evaluation, report metrics/seed variation. Do not use test sets for tuning. GPU nondeterminism may require tolerance rather than exact equality.
- Causal discovery: state assumptions (e.g. faithfulness, causal sufficiency where relevant), observational equivalence, latent confounding and uncertainty; only claim identified effects when justified.
- Reproducibility: store code/dependency versions, input hashes, graph revision, parameters, seeds, RNG and output hash. Export runnable notebooks/scripts. Results are scientific/educational and not medical advice.

Validate using small analytical examples, independently calculated fixtures, library parity where appropriate, seeded stochastic tolerance tests, and metamorphic invariants. Record limitations and actual observed results.
