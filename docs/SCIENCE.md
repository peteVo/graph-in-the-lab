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

## Saved-network failure comparisons

For M41 start with a saved simple, loop-free, undirected, unweighted graph, at most 150 nodes and 500 links as in [robustness](ROBUSTNESS.md). Work from a canonical immutable graph revision. For each edge or node ID in sorted order, independently remove that element and any incident links from the original. Do not accumulate deletions. Find connected components by traversal including singleton nodes. For component sizes s, count reachable unordered pairs as the sum of s(s−1)/2. Report the largest group divided by the original node count and separately by the surviving node count. The empty graph has zero components and largest size zero. An empty denominator has no fraction. A failure splits a component exactly when component count increases relative to the original. The exact uniform probability is the number of such failures divided by the number of candidates, undefined for zero candidates. These are exhaustive alternatives on one fixed topology. They have no sampling uncertainty or independent replicate count. Record the algorithm version, graph and result digests, graph ID, revision and target. No random seed is used.

The Two communities example has 8 nodes, 11 edges, 28 reachable pairs and one bridge. Removing Maple–Cedar gives two groups of four, 12 reachable pairs and a largest share of 4/8. Removing Ash–Maple leaves one group. Adding Ash–Pine to the original eliminates all bridges. This establishes single-link resilience only. Check trees, cycles, isolates, disconnected and empty cases independently.

### One-link challenge

Start with a connected, simple, unweighted, undirected graph with 3 to 20 nodes. One new edge costs one unit. Enumerate every absent unordered pair. A candidate prevents a bridge failure exactly when its endpoints lie on opposite sides of the cut left by removing that bridge. The new edge cannot itself be a bridge because the original graph was connected. Rank by the number of residual bridges, then the total number of unreachable pairs over every single-edge removal, then stable endpoint IDs. Divide the total by the new edge count for expected lost pairs under uniform removal. Compare to a heuristic that chooses endpoints at greatest original shortest-path distance, breaking ties by the same ID order. Keep the unmodified network as a zero-cost baseline. Neither the ranking nor the heuristic makes a claim about simultaneous failures, node damage or physical construction costs.

### Reading repeated experiments

For matched observations show the endpoint difference (other minus reference) against the arithmetic mean of the differences. For completed cells plot cumulative means in planned repetition order with the sample standard deviation from two observations onward. Treat interim curves as descriptive. They cannot justify stopping early or selecting the most favorable repetition. Compare a user-chosen practical threshold to the existing confidence interval in endpoint fraction units, with thresholds symmetric around zero. Preserve the underlying estimate and interval.

### Matched disruption and recovery

For a saved edge study use the same set of affected edges and damage order for every repair policy. Allow an exact ordered list of unique source edge IDs. For a selected attribute value, order the affected IDs lexicographically. Treat missing and null as unclassified, distinguish numbers, booleans and text, and show the unclassified count. Sample comparison subsets of equal size uniformly without replacement within a subset. Subsets may repeat across draws. Keep the seed, edge order and the actual subsets available. The comparison describes an assumed random placement on this fixed graph.

Record the initial state, each removal and each restoration. Score each state by the fraction of originally reachable unordered node pairs that still have a path. With zero initially reachable pairs leave the score undefined. Compare the reverse damage order and descending original endpoint degree sum, breaking ties by edge ID. Report mean connectivity over the repair curve as the trapezoidal area divided by the number of repairs. Include both damaged and fully restored endpoints with half weight. Use the same rule for damage and the full sequence. Leave area undefined for zero steps. The final connectivity is identical after all repairs, even when intermediate recovery differs. Retain the difference in recovered pair counts at each step. The scores assume equal repair times and no further damage.

### Repeated processes on generated networks

In a balanced nested design, generate several independent synthetic networks of one family. On each, repeat a random removal process with distinct process seeds. The endpoint is the largest surviving component divided by the original node count. Let each network have R outcomes. The within-network variance estimate is the mean of the network sample variances, computed with denominator R−1. The sample variance of network means includes within-network noise. Subtract the estimated within-network variance divided by R to obtain the method-of-moments estimate of between-network variance. Show a negative estimate as sampling noise and give a separate zero-truncated estimate for interpretation. The independent units for the grand mean are networks. Keep every seed and digest. Require at least two networks and at least two repetitions per network.
