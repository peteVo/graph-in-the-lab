# Network robustness and recovery

This is a bounded structural experiment on simple, undirected, loop-free graphs. All links have unit length, even when the editor displays weights. Use at most 150 nodes and 500 edges. With recovery, each element can be absent on both branches of the curve. Limit these runs to 447 removals to keep the total absent-element records below 200,000. A run changes a private snapshot. It never deletes graph elements from the project.

## Removal and recovery

Choose either nodes or edges and the number to remove. A tick removes a single remaining element. Node removal also hides all incident links. Edge removal leaves all nodes. When recovery is enabled the second phase restores one element each tick. A restored node reconnects to every remaining original neighbor. A restored edge reconnects its original endpoints.

- **Random** draws uniformly without replacement from the sorted IDs. Random runs with the same seed, graph and removal count share the same removal prefix regardless of the recovery strategy.
- **Degree** ranks nodes by their number of neighbors and links by the sum of endpoint degrees.
- **Betweenness** ranks nodes or edges by the sum over unordered pairs of the fraction of unweighted shortest paths using the element. Endpoints are excluded from node scores. See NetworkX [node betweenness](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.centrality.betweenness_centrality.html) and [edge betweenness](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.centrality.edge_betweenness_centrality.html).

Static ranking retains original scores. Adaptive ranking recomputes scores just before each removal. Higher scores are removed first, with ascending stable IDs for ties. Recovery can reverse removal order, select the largest original degree score, or sample uniformly from absent elements. The recovery strategy is a hypothetical intervention with no costs or delays.

## Metrics

At each snapshot the percolation coordinate is the number currently absent divided by the original number of targeted elements. Let N denote the original node count, n the remaining count and L the largest remaining connected component size. Report both L/N and L/n. Empty graphs have zero components, zero largest size and a remaining fraction of zero by convention. A singleton is connected. Empty graphs are counted as disconnected.

Global efficiency sums reciprocal distances over ordered reachable pairs. Divide by n(n − 1) for remaining-node efficiency or N(N − 1) for original-node efficiency. Unreachable or absent pairs contribute zero. A zero denominator gives zero by convention. See [NetworkX global efficiency](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.efficiency_measures.global_efficiency.html). An increase in remaining-node efficiency can result from removing disconnected nodes. Check the original denominator alongside it.

This experiment describes the selected graph and removal order. A single random curve does not estimate an ensemble average. Compare multiple independent seeds and use matched seeds for paired recovery comparisons.
