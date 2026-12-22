# Comparing Wine baselines

## Question

On one fixed split of the UCI Wine measurements, how do three simple classifiers compare?

## Run the activity

1. Open **Graph ML → Baselines**, choose **Wine**, keep **Inductive** and seed **7**, then choose **Compare baselines**. Confirm 105 training, 34 validation and 39 test observations.
2. Start with **Validation scores**. Compare the most common training class, nearest training centroid and one-hop training-neighbor vote. Inspect the validation predictions and confusion patterns before drawing a conclusion.
3. Choose **Show test scores** for a final check. The fixed-split reference results are below. Two methods predict all 39 held-out rows correctly. Their performance on other samples is unknown.

| Baseline               | Validation accuracy | Validation macro F1 | Test accuracy | Test macro F1 |
| ---------------------- | ------------------: | ------------------: | ------------: | ------------: |
| Training majority         |               41.2% |               0.194 |         38.5% |         0.185 |
| Nearest centroid       |               94.1% |               0.943 |        100.0% |         1.000 |
| Training-neighbor vote |               97.1% |               0.970 |        100.0% |         1.000 |

4. Choose **Download baseline report** to save `baselines.json`. It includes the source details, graph, assignments, predictions, confusion matrices and scores. Choose **Use dataset graph** to inspect or save the annotated graph.

## Reproduce from the JSON

Use `graph.nodes` to associate node IDs with their actual `target` and `split`. For each entry in `baselines`, compare its `predictions` mapping with actual labels for validation and test rows separately. In the report's sorted `classes` order, count actual rows against predicted columns to reconstruct each confusion matrix. Accuracy is the diagonal sum divided by the held-out count. Calculate each class F1 as `2 TP / (2 TP + FP + FN)`, using zero if its denominator is zero. Macro F1 is the unweighted mean across classes.

The [learning protocol](../GRAPH-LEARNING.md#split-and-fit) keeps identical feature rows together and stratifies by cultivar. The 13 measurements use training-only means and population standard deviations. Each row selects five nearest eligible training rows by standardized Euclidean distance. The undirected graph combines the selected pairs. Fitting uses 105 nodes and 379 edges. Labels and row IDs are excluded from features. Validation is for comparison. Reserve the test split for a final check and avoid repeatedly selecting models against it.

## Source and limits

S. Aeberhard and M. Forina (1992), Wine, [UCI Machine Learning Repository](https://doi.org/10.24432/C5PC7J). The unmodified `wine.data` file has SHA-256 `6be6b1203f3d51df0b553a70e57b8a723cd405683958204f96d23d7cd6aea659`. The dataset is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [dataset notes](../../backend/ml/data/README.md).

The three classes are labels in this dataset. One seed and one split provide no uncertainty estimate. High accuracy does not show that the derived feature-similarity graph adds independent information or that a model generalizes to other wines.
