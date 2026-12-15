# Community and graph structure

## Projection and input limits

Community detection, bridges, articulation points, coreness and bipartite structure use a simple undirected projection. It retains all nodes, drops loops and combines edges between the same pair, including reciprocal arcs. Directed triad counts use a simple directed projection so orientation is retained. The workbench graph and original edge IDs stay available. Bridge results include the IDs of edges represented by each projected bridge.

The default projection gives each distinct link unit strength. In strength mode, weights from `1e-12` through `1e12` are summed across parallel and reciprocal edges. Larger strengths represent stronger associations. Loop weights play no role. Exact analysis accepts up to 1,500 nodes and 20,000 input edges, with an additional neighborhood-work bound for dense projections.

## Community comparison

**Louvain** starts from singleton communities and alternates moving nodes for modularity gain with graph aggregation. It uses a configurable resolution, a `1e-7` gain threshold and at most 32 levels. **Asynchronous label propagation** starts from unique labels and repeatedly reassigns nodes to a most frequent neighbor label (using strengths when selected). Both use the provided seed for reproducibility. **Leiden** is available with the optional `leiden` dependency group. It uses the configuration model objective, the requested resolution and two refinement iterations.

To enable Leiden, run `uv sync --locked --extra leiden` from the repository root and restart the API. The optional group pins igraph 1.0.0 and leidenalg 0.12.0. [igraph source and license](https://pypi.org/project/igraph/1.0.0/) · [leidenalg source and license](https://pypi.org/project/leidenalg/0.12.0/)

Community modularity is `Σc [Lc / m − γ(kc / (2m))²]`, where `Lc` is internal strength, `kc` is total degree strength of the community and `m` is total graph strength. Scores use the same graph projection and requested resolution for comparison. An edgeless graph has singleton groups and no modularity score. Community IDs order groups by descending size and lowest node ID. IDs have no meaning across runs.

**Adjusted Rand index** compares the membership of node pairs and adjusts for chance under a fixed group-size model. **Normalized mutual information** divides mutual information by the mean of the partition entropies. Both equal 1 for matching assignments even when labels are permuted. Community quality and agreement describe the chosen graph, seeds and resolution. [Louvain](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.community.louvain.louvain_communities.html) · [Label propagation](https://networkx.org/documentation/networkx-3.6.1/reference/algorithms/generated/networkx.algorithms.community.label_propagation.asyn_lpa_communities.html) · [Modularity](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.community.quality.modularity.html) · [Partition comparison](https://scikit-learn.org/stable/modules/clustering.html#clustering-performance-evaluation)

## Structural features

- **Core number** is the largest `k` for which a node remains after iteratively removing vertices with degree below `k`. Isolates have core number zero.
- **Bridges** and **articulation points** are projected links and nodes, respectively, whose removal increases the number of connected components.
- **Motifs** count induced triples, including disconnected triples. Undirected counts are grouped by number of edges. Directed counts use the 16 triad classes in NetworkX. Their counts sum to `n choose 3`. [Directed triad census](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.triads.triadic_census.html)
- **Bipartite structure** assigns nodes to two sets so each projected edge crosses between them. The lowest node ID in each component is assigned to the first set. Isolates join the first set. An odd cycle makes the projected graph non-bipartite.
