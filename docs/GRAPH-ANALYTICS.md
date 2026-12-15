# Core graph analytics

## Analysis graph

The analysis keeps every node, removes loops and collapses parallel edges. It preserves edge direction. Results report the original edge count and the numbers of loops and parallel edges removed. This simple projection gives density and centrality a consistent denominator. Analysis never changes the graph in the editor.

Exact analysis accepts up to 1,500 nodes and 30,000 input edges, with an additional budget of `n × (n + m) ≤ 4,000,000` to bound the all-pairs computations.

## Topology

- **Degree distribution** counts nodes by degree, including isolates at zero. Directed graphs provide in-degree, out-degree and total degree. Degree centrality divides total degree by `n - 1` for `n > 1` and returns zero for a singleton. Directed degree centrality can reach 2 because reciprocal arcs count separately.
- **Density** is `m / (n(n - 1))` for directed graphs and `2m / (n(n - 1))` for undirected graphs. It is zero for fewer than two nodes.
- **Components** partition graphs by connectivity. Directed results give both weakly connected components, which ignore direction, and strongly connected components, which require mutual reachability. Component membership is ordered by descending component size, then by the lowest node ID.
- **Clustering** is the fraction of possible triangles through a node, using NetworkX's directed definition where applicable. The summary averages this coefficient across all nodes, including zeros. **Triangles** count unordered closed triplets in the undirected projection, including for directed graphs. [NetworkX clustering](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.cluster.clustering.html)
- **Degree assortativity** is Pearson correlation between the degrees at the two ends of edges. Undirected edges contribute both orientations. Directed edges use source out-degree and target in-degree. Results are undefined when either endpoint degree has zero variance or the graph has no edges. [NetworkX degree assortativity](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.assortativity.degree_assortativity_coefficient.html)

## Distances and path centrality

The default distance is the number of hops. On weighted graphs, distance mode uses edge weights between `1e-12` and `1e12` inclusive. A parallel group takes its minimum weight. Weights on removed loops play no role. Distances use the graph's weight unit when it has one. Weight values are converted from their shortest decimal representation to a common integer scale before Dijkstra or Brandes runs. This preserves decimal path ties during search. Reported numeric values are rounded to ordinary double precision.

Distinct ordered node pairs are counted in both graph types. The mean is over reachable pairs. The greatest finite distance is available even when some pairs are unreachable. Diameter is defined when all pairs are reachable, is zero for a singleton and is undefined for the empty graph. A graph with no reachable distinct pairs has no mean or greatest finite distance. [NetworkX distance conventions](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.shortest_paths.generic.average_shortest_path_length.html)

Closeness uses incoming paths for directed graphs and the Wasserman–Faust correction. A node reachable from `r` other nodes has closeness `(r / sum_of_distances) * (r / (n - 1))` when `r > 0`, and zero otherwise. Betweenness uses Brandes on all sources, excludes endpoints and normalizes by possible pairs. [NetworkX closeness](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.centrality.closeness_centrality.html) · [NetworkX betweenness](https://networkx.org/documentation/networkx-3.6.1/reference/algorithms/generated/networkx.algorithms.centrality.betweenness_centrality.html)

## Spectral centrality

Eigenvector centrality uses the nonnegative unit-length left eigenvector of the unweighted adjacency matrix. It starts from a uniform positive vector, uses the adjacency matrix plus the identity for iteration, and reports unavailable outside connected undirected or strongly connected directed graphs, or if the iteration fails to converge. PageRank uses damping `0.85` and uniform initialization, teleportation and dangling-node redistribution. For undirected graphs each edge carries flow in both directions. These two metrics ignore distance magnitudes. [NetworkX eigenvector centrality](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.centrality.eigenvector_centrality.html) · [NetworkX PageRank](https://networkx.org/documentation/networkx-3.5/reference/algorithms/generated/networkx.algorithms.link_analysis.pagerank_alg.pagerank.html)
