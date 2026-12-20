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

## M34 independent review

Three separate GPT-6 Luna reviewer sessions inspected the implementation at `c21174e`. Their coverage and reference calculations are recorded below. This is a software review by agents independent of the implementation task. External scientific peer review remains open.

| Area | Evidence and scope |
| --- | --- |
| [Graphs, metrics, algorithms, layouts and structure](review/graph.md) | [Eight tests](../tests/test_review_graph.py) check costs, ordered-pair denominators, traces, generator counts and structural invariants. |
| [Dynamics, experiment design, statistics and exports](review/experiments.md) | [Nine tests](../tests/test_review_experiments.py) check update order, random and paired draws, denominator choices and an independently integrated Welch tail. See also the [diffusion equations](DIFFUSION.md), [discrete states](COMPARTMENT-MODELS.md) and [sampling units](EXPERIMENT-STATISTICS.md). |
| [Evidence and fictional network examples](review/evidence.md) | [Seven tests](../tests/test_review_evidence.py) cover four offline providers, state transitions, loss rounds and feasible flow. Provider identity and species labels require context for invented data. |
| [Graph learning, navigation and causal reasoning](review/learning.md) | [Eight tests](../tests/test_review_learning.py) cover training-only scaling, held-out links in the inductive split, classification and ranking, transition rewards, structural substitution and partial correlation. |

During integration, the graph review was corrected against the source for reciprocal directed arcs and the scaled Manhattan A* bound. The statistics fixture now integrates a reference tail independently of the production SciPy function. The learning suite recalculates means and population deviations from training rows alone. The educational evidence screens and project exports now label the selected example context and the source digest payload. The [usability review](UX-AUDIT.md) records the guided edge reversal and the interpretation of t intervals.

These fixtures did not uncover a numerical discrepancy that changes a conclusion. The coverage tables distinguish source inspection, hand calculations and independent numerical comparison. Remaining limits include stochastic distribution coverage, generalization beyond the demonstration datasets, CUDA, live provider data and human interpretation of the results. Recheck changed methods and rerun exports on the release candidate.
