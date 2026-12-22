# Offline labs and guided projects

Start the [portable app](DESKTOP.md) or the two development servers described in the repository README. Wait for **Local API connected**. These exercises use built-in examples. Save any work you want to keep before replacing the graph. Use **Data table** to inspect individual nodes and edges with the keyboard.

## Guided projects with real observations

These three projects run offline on the core build. Each guide includes the source terms, checksum, preprocessing, expected output and limits on interpretation.

- [Vermont counties](projects/vermont.md) measures the number of hops between counties in the Census adjacency graph.
- [Iris flowers](projects/iris.md) compares petal lengths across three species using the original measurements.
- [Wine classification](projects/wine.md) compares fixed classifiers with a held-out evaluation on three cultivars.

## 1. When is a longer route shorter?

1. Open **Generate** and choose **Erdős–Rényi G(n,m)**. Enter 8 nodes, 10 edges and seed 172. Select **Preview graph** twice. A fixed seed and settings reproduce the same pairs in this build. Choose **Use this graph** and **Save graph**.
2. Before opening **Analytics**, predict the average degree. Each undirected edge contributes twice, so the sum of degrees is 20 and the mean is 20 / 8 = 2.5. There are 8 × 7 / 2 = 28 possible pairs, so density is 10 / 28. Choose **Analytics → Analyze graph** and check the density and degree counts. Multiply each degree by its node count and sum to check the total.
3. For an example with distances, open **Examples → Weighted routes**, then **Algorithms**. Start breadth-first search at Depot, choose Station as the target and select **Run algorithm**. Use **Next step** to watch the queue. Press End on the step slider to inspect the result.
4. The direct edge takes one hop and costs 9 km. Switch to Dijkstra, choose the same endpoints and run again. The path through Bridge costs 2 + 3 = 5 km. The route through Crossing costs 4 + 4 = 8 km. How would the answer change if each extra hop added a penalty equivalent to 5 km?

Breadth-first search visits nodes in layers of increasing hop count. Dijkstra updates a tentative distance using `d(v) = min(d(v), d(u) + w(u,v))`. The least tentative distance can be finalized when costs are nonnegative. Read the [trace guide](ANIMATED-ALGORITHMS.md) for tie breaking, negative weights and unreachable targets. The [metrics guide](GRAPH-ANALYTICS.md) explains disconnected graphs.

## 2. How much of a network survives removal?

1. Open **Experiments** and name a **Node removal** experiment **Reproduction test**. Use 20 nodes, all three families, Random and Degree strategies, and four removals. Choose Full factorial, four repetitions per cell, Independent draws and seed 1.
2. Choose **Preview design**. Three families × two strategies × one removal count gives six cells and 24 runs. If these counts differ, check the selected strategies and levels. Select **Queue experiment**.
3. When finished, choose **Compare results**. Compare two strategies within a family by setting one as **Reference cell**. A final largest component of 12 gives 12 / 20 = 0.60, using the original population. Check the direction of subtraction before describing a difference.
4. Change **95% interval** to the 1,000-resample bootstrap. You still have four independent repetitions per cell. The interval is illustrative at that sample size. For matched comparisons, make a new design with **Paired within family**. [Design and pairing](EXPERIMENTS.md) · [Uncertainty and effects](EXPERIMENT-STATISTICS.md)
5. Under **Export format**, download the ZIP and extract it to a new directory. Keep the JSON with the seed, versions, plan and comparison settings. The CSV has 24 observations plus its header. In the first cell (Erdős–Rényi, random removal), look for 0.70, 0.80, 0.80 and 0.80. Their mean is 0.775. Use the SVG or PDF to share the plot.
6. Choose **Rerun plan** to repeat the inputs. Open **Plan and reproducibility**. Compare seeds, digests and endpoints, allowing new run IDs and timestamps. To check the calculation outside the app, inspect your own exported code, install its listed dependencies in a matching Python environment and run `python reproduce.py` from the extracted directory. Alternatively run the notebook cells in order. With these settings both should report `Verified 24 endpoints and 6 cell means`. The [reproduction guide](RESEARCH-EXPORT.md) explains the topology and numerical checks.

The three generators have different construction rules and edge counts. These results describe the chosen settings. A repeated run with identical seeds checks reproducibility and supplies no new independent observations.

## 3. What disappears when you raise an evidence threshold?

1. Open **Biology**, keep STRING selected and **Use live source** off. Choose **Preview example**. Expand **Source and identifier mapping** and **Evidence and confidence**. Find the observation scored 0.42.
2. Select **Explore interactions**, set **Minimum confidence** to 0.70 and select **Analyze interactions**. Expect eight records, ten observations and two communities. The bridge between the groups falls below the threshold.
3. Inspect **Hub ranking** and **Teaching example of enrichment**. A perfect four-member match has unadjusted probability 1 / 70 in this constructed example. Four comparisons give 4 / 70 ≈ 0.05714 after adjustment. Keep the original data and the analysis JSON together when reporting the result.

The identifiers and annotations here are fictional. A STRING association can reflect shared function. Direct physical binding and causal effects need separate evidence. See [interaction methods](PROTEIN-INTERACTIONS.md) and [source terms](BIOLOGY-SOURCES.md) before using live records.

## 4. Can a simple classifier win?

1. Choose **Graph ML → Baselines**, select Iris and keep the default inductive protocol and seed. Select **Compare baselines**. Expect 89 training, 30 validation and 31 test observations. Identical feature rows stay together.
2. Compare neighbor vote with nearest centroid on validation data. The graph itself comes from feature similarity. A good score alone tells you little about the value of independent network information. [Splits and baseline formulas](GRAPH-LEARNING.md)
3. With the optional CPU build, open **Neural networks**. Choose node classification, Clustered blocks, Inductive, split seed 7, weight seed 42, 16 hidden channels, 80 epochs, learning rate 0.01 and CPU. Train a GCN using **Train classifier**. Record its validation result and download its checkpoint before training GraphSAGE with the same settings.
4. Compare both models to the fixed baselines on this same dataset and split. Inspect the validation loss minimum and confusion matrix. Decide which model to evaluate before selecting **Show test scores**. If necessary, repeat the chosen configuration to restore its report. Open **Inspect test predictions** to examine errors and **Use prediction graph** to save an annotated project.

A single split and initialization cannot establish superiority. Repeatedly choosing models against the test set biases that evaluation. See [node classification](NODE-CLASSIFICATION.md) for message direction, optimization and checkpoint selection.
