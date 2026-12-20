# Independent scientific review: synthetic experiments

**GPT-6 Luna** (independent M34 review), 2026-12-20. Reviewed revision `c21174e`
The review covers abstract, synthetic graph mathematics. Robustness experiments, finite design/repetition semantics, endpoint statistics, and notebook/standalone export including UI. This review does not evaluate biological workflows or apply results to pathogens, people, or real networks.

## Overall assessment

The structural simulation and experiment reporting are internally coherent for the stated classroom scope. Removal is sequential and without replacement. Adaptive rankings are recomputed against the remaining graph. Static rankings retain scores from the original graph. Synchronous diffusion and abstract compartment transitions use the previous snapshot to compute the next snapshot. The endpoint used for robustness comparisons is the final largest component divided by the original node count. The implementation reports both original and remaining denominators for curve metrics, which makes the normalization choice inspectable.

The design records per-run seeds, topology and parameter digests, and runtime versions. Paired runs deliberately share graph/process streams within a family. Independent runs derive separate streams per cell. Statistics use one endpoint per repetition and check matching keys before paired comparisons. Exported Python and notebook code reconstruct topologies and recompute endpoints from embedded data, then compare against recorded endpoints and means. These are meaningful reproducibility checks, though the exported recomputation shares documented algorithm choices and the NetworkX implementation with the workbench, so it is not a wholly independent implementation.

No material scientific discrepancy was found in the reviewed synthetic path/star and design semantics. Independent hand-derived regression fixtures are in `tests/test_review_experiments.py`. They avoid using the routine under test to calculate expected component sizes, distances, score ties, or stream seeds.

## Methods and assumptions mapped to code

| Method | Implementation and interpretation | Review finding |
| --- | --- | --- |
| Graph domain | [`backend/robustness.py`](../../backend/robustness.py) rejects directed networks, loops, parallel links, and inputs above 150 nodes/500 edges. Editor edge weights do not enter the simple NetworkX graph. | Consistent with [`docs/ROBUSTNESS.md`](../ROBUSTNESS.md). Interpretation is unweighted structural connectivity. |
| Removal order | One item is removed on each of the first `removals` ticks. Random choices use sorted IDs and per-step deterministic streams. Degree is node degree, or the sum of endpoint degrees for an edge. Betweenness uses unweighted shortest paths and unnormalized NetworkX scores. | Ascending stable IDs resolve ties. Adaptive scores are recomputed before each removal. Static score maps are computed on the original graph. |
| Recovery | Optional second phase restores one absent item per tick in reverse removal order, highest original degree, or uniform random order. | This is a hypothetical structural operation with no costs or delays, as documented. It should not be read as a physical recovery model. |
| Curve metrics | Component count, connectivity, largest component, `L/N`, `L/n`, and reciprocal-distance efficiencies are calculated per snapshot. Efficiency sums ordered reachable pairs and uses either original or remaining node-pair denominator. Empty-graph conventions are explicit. | Independent P4 calculations in regression fixtures verify the initial and post-removal values and both denominators. |
| Generated experiment families | [`backend/experiments.py`](../../backend/experiments.py) uses ER `G(n,2n)`, WS `(k=4,p=.2)`, and BA `m=2`. One repetition regenerates topology and process. | These are deliberately selected generator settings, not matched graph statistics. Cross-family contrasts may reflect several structural differences. |
| Pairing and sampling | SHA-256 domain-separated streams determine sample selection, graph/process/start seeds. Pairing shares seeds within family/repetition across cells. Independent designs seed each cell separately. Sampling is uniform without replacement from distinct Cartesian cells. | Tests check the documented digest and paired-vs-independent stream relationships. Pairing is unavailable across families by design. |
| Statistics | [`backend/experiment_statistics.py`](../../backend/experiment_statistics.py) summarizes one endpoint per completed repetition. Reports mean, median, sample SD, SE, t intervals, paired t or Welch tests, and optional percentile bootstrap. | The published fixture values in [`docs/EXPERIMENT-STATISTICS.md`](../EXPERIMENT-STATISTICS.md) agree with the code’s reference test. The tests are exploratory and caveats for small/discrete/bounded samples are stated. |
| Endpoint | Robustness uses `largest_original`. SIR uses `ever_infectious_fraction`. | For the reviewed synthetic scope, the robustness endpoint is a clear fraction on the original graph scale. |
| Synchronous classroom updates | [`backend/compartments.py`](../../backend/compartments.py) derives the infectious set from the old state and updates each node into a new state map. [`backend/diffusion.py`](../../backend/diffusion.py) similarly calculates cascade frontiers, threshold activations, walk counts, and continuous values from the previous snapshot. | Independent path fixtures show a probability-one cascade advances one edge per tick, walkers conserve total count, and a newly infected node only transmits on the next tick. |
| Export and provenance | [`backend/research/export.py`](../../backend/research/export.py) includes plan/results/report, environment, graph/topology hashes, CSV/JSON, figures, Python, notebook, and ZIP contents with checksums. [`backend/research/reproduce.py.txt`](../../backend/research/reproduce.py.txt) regenerates topology and outcomes. | Export checks Python and NetworkX versions and validates topology/endpoints/means. ZIP checksums detect accidental changes but are not signatures/authentication, as the UI guide says. |
| User-facing presentation | [`ExperimentForm.tsx`](../../apps/web/src/editor/ExperimentForm.tsx) states the robustness endpoint. [`ExperimentStatistics.tsx`](../../apps/web/src/editor/ExperimentStatistics.tsx) describes repetitions and comparison methods. [`ResearchExport.tsx`](../../apps/web/src/editor/ResearchExport.tsx) identifies export contents and versions. | The UI communicates core endpoint and pairing semantics. Detailed assumptions and statistical limitations remain in the linked documentation/export README. |

## Equations and independent checks

For current graph `G_t`, original node count `N`, remaining node count `n_t`, and largest component `L_t`, the workbench reports `L_t/N` and `L_t/n_t` (zero when `n_t=0`). Global efficiency is

`E(G_t. D) = [sum_{i != j, reachable} 1 / dist(i,j)] / [d(d-1)]`,

where `d=N` for original-normalized efficiency and `d=n_t` for remaining-normalized efficiency. Unreachable pairs contribute zero. A zero denominator gives zero. These definitions match the metric code and docs.

For the four-node path `a-b-c-d`, six unordered pair distances are `1,1,1,2,2,3`. The reciprocal-distance sum over unordered pairs is `3 + 1 + 1/3 = 13/3`. Counting both orders gives `26/3`, so initial efficiency is `(26/3)/12 = 13/18`. After degree removal, `b` and `c` tie, so stable ID removes `b`. `a` is isolated and `c-d` is a two-node component. Then `L/N=1/2`, `L/n=2/3`, original-normalized efficiency `2/12=1/6`, and remaining-normalized efficiency `2/6=1/3`.

For a paired design within one family, each repetition contributes a graph/process matched endpoint pair. For independent designs (and cross-family comparisons), groups are compared with Welch’s standard error and degrees of freedom. The implementation checks graph digest and process seed for paired samples. Bonferroni uses the number of all possible cell pairs, including when a chosen reference yields fewer displayed contrasts. The interval/adjustment and assumption caveats are documented.

The independent statistics fixture uses integer node-count observations `A=[1,4,2,6,4]` and `B=[4,3,7,9,8]` on ten-node graphs. Their count means are 3.4 and 6.2. Sample variances are 3.8 and 6.7. Thus Welch group variance terms are `3.8/5=0.76` and `6.7/5=1.34`, SE on the fraction scale is `sqrt(2.10)/10 ≈ 0.1449137`, and Welch degrees of freedom are `2.10² / (0.76²/4 + 1.34²/4) ≈ 7.4330019`. The effect is 0.28. A four-cell report has six possible pairwise tests, so its Bonferroni adjusted p-value for this contrast is `min(1, 6p)`, even though a selected reference displays three contrasts. The regression test calculates these values directly from the raw counts and a separate 10,000-panel midpoint integration. Substituting t = √df tan θ gives a density proportional to cos(θ)^(df−1). The test compares the two-sided tail with absolute tolerance 1e−8. Other approximate comparisons use the pytest defaults of relative 1e−6 and absolute 1e−12.

For synchronous update order, the independent fixtures use a path `a-b-c-d` and probability-one cascade from `a`: active counts rise 1, 2, 3, 4 over successive snapshots because only nodes marked newly active in the preceding snapshot attempt activation. On a two-node undirected graph with one walker initially at each node, both walkers move to the other node in one tick, total walkers remain 2, and two distinct nodes have been visited and the total number of visits including time zero is four. In the abstract SIR fixture on `a-b-c`, initial infectious `a`, probability one and infectious period one produce `[R,I,S]` after tick 1 and `[R,R,I]` after tick 2. This confirms same-snapshot transmission and aging without in-place propagation and checks compartment count conservation. The fixture is mathematical state-transition testing only.

## References

- NetworkX node betweenness centrality: <https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.centrality.betweenness_centrality.html>
- NetworkX edge betweenness centrality: <https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.centrality.edge_betweenness_centrality.html>
- NetworkX global efficiency: <https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.efficiency_measures.global_efficiency.html>
- NIST confidence limits for a mean: <https://www.itl.nist.gov/div898/handbook/eda/section3/eda352.htm>
- SciPy bootstrap conventions: <https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html>
- SciPy paired t test: <https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ttest_rel.html>
- SciPy Welch t test: <https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ttest_ind.html>
- Jupyter notebook format: <https://nbformat.readthedocs.io/en/latest/format_description.html>

## Limitations and follow-up

- The exported implementation is a reproduction program, not a separately authored validator. Its shared dependency on NetworkX means matching results establish repeatability under the recorded implementation/version, not independent algorithm certification.
- Generator comparison is not causal attribution: ER, WS and BA settings differ in degree/rewiring/construction properties. Results support claims about these specified generators and settings only.
- The default run cap of 32 and finite synthetic graph sizes support teaching and bounded local work. They do not establish precision for small effects. Reviewers should inspect repetition-level distributions and report uncertainty.
- Static/adaptive rankings, edge degree score, and the recovery choices are conventions for this workbench. Alternative conventions may yield different curves. Retain settings and method versions with any reported result.
- The normal-theory t intervals/tests and percentile bootstrap have limited coverage guarantees for very small, skewed or discrete bounded endpoint samples. The docs disclose this. No correction for post-hoc experiment selection is provided.
- This review covers source and documented semantics plus independent mathematical fixtures. It does not claim human-subject usability evidence, broad platform execution of exports, or validation for any real-world network.

## Test evidence

`.venv/bin/python -m pytest tests/test_review_experiments.py -q` passed (9 tests. One existing Starlette/httpx deprecation warning). `.venv/bin/ruff check tests/test_review_experiments.py` and `.venv/bin/ruff format --check tests/test_review_experiments.py` passed. The fixtures are source-level references. They do not replace the project’s existing robustness, experiment, statistics, diffusion, compartment, and export suites.
