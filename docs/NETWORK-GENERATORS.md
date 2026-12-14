# Network generators

The generators use [NetworkX 3.6.1](https://networkx.org/documentation/networkx-3.6.1/reference/generators.html). The built-in families return simple, undirected, unweighted networks with at most 600 nodes. A custom graph uses the [graph schema](GRAPH-SCHEMA.md) and can select any supported graph settings.

Random generators accept an integer seed from 0 to 4,294,967,295. They use independent local Python random streams. A built-in generated graph records its family, parameters, seed where applicable, and NetworkX and Python versions. Rerunning the same request under the locked environment reproduces the topology and order of IDs. Seeds can select different realizations. A particular seed does not guarantee any one density, degree distribution, or connectedness unless the model fixes it.

In the workbench, choose **Generate**, enter the model parameters, and select **Preview graph**. **Use this graph** opens the result as an unsaved draft. Editing the parameters invalidates the displayed preview. The API accepts the same requests at `POST /api/generators/preview` and returns a graph without creating a stored revision. The preview shows density for simple graphs with at least two nodes and no loops.

| Family | Method and constraints |
| --- | --- |
| Erdős–Rényi G(n,p) | Test each unordered pair independently with probability `p` in [0, 1], using the equivalent sparse sampling algorithm. For n ≥ 2, the expected edge count is n(n−1)p/2 and expected mean degree is (n−1)p. |
| Erdős–Rényi G(n,m) | Sample exactly `m` distinct unordered pairs uniformly from the n(n−1)/2 possible pairs. With n ≥ 2 the density is m divided by that maximum. |
| Barabási–Albert | Start from a star with `m+1` nodes. Each new node attaches to `m` distinct existing nodes with preferential attachment by degree. Require 1 ≤ m < n. The model can produce hubs. A finite sample alone does not establish a power law. |
| Watts–Strogatz | Start with an n-node ring and connect each node to its `k/2` nearest neighbors on either side. Require even 2 ≤ k < n. Rewire each eligible edge with probability `p`, avoiding self-loops and duplicates. The edge count remains nk/2 and connectedness can vary. |
| Stochastic block model | Allocate nodes to blocks of specified sizes. For each unordered pair, sample an edge independently using the corresponding entry in a symmetric probability matrix. Diagonal entries are within-block probabilities. The `block` node attribute numbers blocks from 1 in the supplied size order. |
| Grid | Join horizontal and vertical nearest neighbors on a rectangular grid with open boundaries. Graph positions use column and negative row indices. |
| Balanced tree | Build a rooted tree of the chosen depth with the same number of children for each non-leaf node. Depth zero gives a single node. The graph edges are undirected. |
| Complete graph | Join every distinct pair of nodes. |
| Custom graph | Validate a supplied graph with its own topology, attributes and positions. Canonicalize it using the same rules as saved graphs. |

[NetworkX random seed conventions](https://networkx.org/documentation/networkx-3.6.1/reference/randomness.html) describe how a local seed is used. See also the [Watts–Strogatz model](https://www.nature.com/articles/30918) and the [Barabási–Albert paper](https://doi.org/10.1126/science.286.5439.509).
