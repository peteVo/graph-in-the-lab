# Iris flower measurements

## Question

How does petal length vary across the three labeled Iris groups in this dataset?

## Run the activity

1. Open **Graph ML → Baselines**, choose **Iris**, leave the protocol as **Inductive** and seed **7**, then choose **Compare baselines**. The report should show 89 train, 30 validation and 31 test flowers.
2. Compare models on **Validation scores** first. When ready for a final check, choose **Show test scores** and open **Describe Iris petal lengths**. The disclosure summarizes the raw measurements for all 150 flowers, grouped by the supplied species labels.
3. Choose **Download baseline report** to save `baselines.json`. Choose **Use dataset graph** to inspect the data table or save the graph in a project. The downloaded report includes source details, raw node attributes, split assignments, predictions and both score sets.

| Species         | Flowers | Mean petal length | Minimum | Maximum |
| --------------- | ------: | ----------------: | ------: | ------: |
| Iris-setosa     |      50 |          1.462 cm |  1.0 cm |  1.9 cm |
| Iris-versicolor |      50 |          4.260 cm |  3.0 cm |  5.1 cm |
| Iris-virginica  |      50 |          5.552 cm |  4.5 cm |  6.9 cm |

## Reproduce from the JSON

Read `graph.nodes` and group rows by `attributes.target`. For each group, calculate the arithmetic mean, minimum and maximum of `attributes.petal_length`. Round the mean to three decimal places. These are raw values in centimeters. The report-level `mean` and `scale` arrays describe training-only ML standardization. The species summaries use all rows without standardization.

The full graph retains all labeled rows in the downloaded JSON. The interface reveals the summary only after **Show test scores** so it does not display class descriptions during validation comparisons. Do not use the test rows to choose a model or tune a decision rule.

## Source and limits

R. Fisher (1936), Iris, [UCI Machine Learning Repository](https://doi.org/10.24432/C56C76). We use the corrected archive member and removed one trailing blank line. The bundled `bezdekIris.data` has SHA-256 `36f668d1cbc29a8c2c1128c5d2f0d400fa04ed4dc62d12246f44ce9360360cc0`. The dataset is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [dataset notes](../../backend/ml/data/README.md).

These summaries describe this historical labeled table. They do not establish population differences, causes, ecological mechanisms or a diagnostic rule. The observed ranges for versicolor and virginica overlap from 4.5 to 5.1 cm. A petal in that interval cannot distinguish the two groups by length alone.
