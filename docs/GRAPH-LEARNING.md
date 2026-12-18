# Graph learning on a CPU

Use **Graph ML** to choose a dataset, split protocol and integer seed from 0 to 2147483647. Compare baselines, inspect held-out predictions, download the analysis and open the annotated graph in the editor. The built-in calculations use NumPy and work offline. Optional PyTorch and PyG add [node classification](NODE-CLASSIFICATION.md) and a separate CPU verification path.

## Inputs and provenance

Each node has a stable ID, one categorical target and a vector of finite numerical measurements. Only the listed measurements are features. Row order, identifiers, labels, split names, graph positions and predictions are excluded. All examples are small undirected simple graphs without loops. The workbench keeps the input checksum, source attribution, transformation, graph checksum, split seed, training statistics and package versions with the results.

- Two original block examples use three latent groups of 30 nodes. An independent draw per unordered pair gives within-group and between-group probabilities of 0.30 and 0.025 for the clustered example and 0.025 and 0.15 for the cross-group example. Three independent standard normal measurements receive a shift of 1 in the coordinate for the latent group. These controlled simulations deliberately relate topology, features and targets. Labels represent the latent groups. Data generation uses its own fixed seed (1729), separate from splitting.
- [Iris and Wine, with original credits and CC BY 4.0 terms](../backend/ml/data/README.md), have respectively 150 and 178 observations. The targets are species and cultivar. A [nearest-neighbor graph](https://scikit-learn.org/stable/modules/generated/sklearn.neighbors.kneighbors_graph.html) joins each observation to its five nearest eligible other rows by standardized Euclidean distance. Break ties by an independent seeded ranking of IDs. Keep the union of pairs in either direction. No edge uses the target class. These constructed graphs encode feature similarity. A successful graph model may simply exploit information already present in those features.

## Split and fit

Group identical measurement rows before splitting, checking that their targets agree. For each class in sorted order, shuffle groups with a local seeded Python Random generator. Assign the first floor(60%) to training, the next floor(20%) to validation and the rest to test. Exact counts vary with duplicates and rounding. Each class must have at least five distinct groups. No group can straddle two sets. Labels are used to stratify. Only training labels are subsequently available for fitting or voting. The split is for node classification on the supplied data. Observations from a shared source need not be statistically independent.

Follow [training-only preprocessing](https://scikit-learn.org/stable/common_pitfalls.html). Fit the per-feature mean and population standard deviation on training rows alone. Subtract the mean and divide by that deviation, using a divisor of one for a constant column. Apply the same transform unchanged to validation and test.

- Transductive training sees all nodes, standardized features and edges. Only training labels are visible. All rows are eligible neighbors for the public examples. Changing an unseen feature can change the topology under this protocol.
- Inductive training sees only the induced training graph. For public examples only training rows are eligible neighbors, for both fitting and later predictions. Each unseen node can receive information from training neighbors at inference. Exclude all held-out to held-out links. A held-out node cannot send messages into training. The displayed graph includes inference edges for inspection.

## Fixed baselines

Compare the most common training class, a one-hop vote of labeled training neighbors with the same majority fallback when none are available, and [nearest class centroid](https://scikit-learn.org/stable/modules/generated/sklearn.neighbors.NearestCentroid.html) using squared Euclidean distances to training means in standardized feature space. Resolve equal totals or distances by class name. No tuning or selection uses validation or test scores. Report accuracy and [macro F1](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.f1_score.html) separately on each held-out split. For each class use 2 TP / (2 TP + FP + FN), assigning zero for a zero denominator, then average equally across classes.

Inspect validation results first. Reserve the test set for a final check. Repeated comparisons on the same test split compromise its use as an independent evaluation. A single split has no uncertainty estimate. Accuracy on these examples cannot establish general scientific validity.

## Optional CPU checks

Use `uv run --locked --extra ml python -m scripts.verify_ml` from the repository root. Start the optional API with `uv run --locked --extra ml uvicorn backend.app:app --host 127.0.0.1 --port 8000`. The usual API command runs the core environment. The ML panel reports installed package versions separately from baseline results. Run the verification command to check execution.

The CPU check builds [PyG data objects](https://pytorch-geometric.readthedocs.io/en/latest/get_started/introduction.html) for every example and protocol. It maps undirected pairs to two directed messages, selects nodes allowed by the protocol and masks every non-training label as −1. A single randomly initialized [GCNConv](https://pytorch-geometric.readthedocs.io/en/latest/generated/torch_geometric.nn.conv.GCNConv.html) layer uses seed 7, self-loops and symmetric degree normalization, then computes cross-entropy on training rows and backpropagates once. This checks tensor shapes, split boundaries, finite outputs and gradients. It does not evaluate a trained model.
