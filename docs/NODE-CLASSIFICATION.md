# Node classification with message passing

Choose **Graph ML → Neural networks** with the [optional ML environment](GRAPH-LEARNING.md#optional-cpu-checks). Use one of the four small, offline, undirected datasets. Keep the split and initialization seeds fixed to repeat a run. Change only the initialization seed to assess sensitivity to starting weights. A different split also changes preprocessing and may change edges. Neither a small validation loss nor high test accuracy demonstrates scientific validity.

## What the model sees

Use the [same splits, standardized inputs and three fixed baselines](GRAPH-LEARNING.md) for all comparisons. Training receives labels only on the training mask. Classes are sorted by name. Hidden and output layers both send messages along edges, with a rectified linear activation between layers. Inputs and operations use float32.

- [Graph convolution](https://arxiv.org/abs/1609.02907) uses [GCNConv](https://pytorch-geometric.readthedocs.io/en/latest/generated/torch_geometric.nn.conv.GCNConv.html) with self-loops and symmetric normalization. Each incoming message j → i has coefficient 1 / √(dᵢ dⱼ), using incoming degrees including loops. Sum transformed messages and add a bias.
- [GraphSAGE](https://arxiv.org/abs/1706.02216) uses [SAGEConv](https://pytorch-geometric.readthedocs.io/en/latest/generated/torch_geometric.nn.conv.SAGEConv.html) with mean aggregation over all incoming neighbors. Add separately transformed root features and neighbor mean plus bias. An empty neighbor set contributes zero before transformation. No sampling or extra self-loops.

Transductive runs use both directions of all graph edges throughout. Inductive optimization uses the training subgraph. At validation, add messages **from training to validation only**. At testing, add messages **from training to test only**. Thus held-out features cannot influence training embeddings, even through two layers or the degree normalization. In both protocols the visible graph includes all edges allowed for inspection. Held-out labels never enter message passing.

## Training and evaluation

Set separate integer split and initialization seeds between 0 and 2147483647. Initialize the two layers in order with seeded PyG defaults. Use 4–64 hidden channels and 1–300 epochs. Each epoch performs one full-batch [Adam](https://arxiv.org/abs/1412.6980) step with constant learning rate 0.0001–0.1, β₁ = 0.9, β₂ = 0.999, ε = 10⁻⁸ and no weight decay. Minimize mean cross-entropy, the negative natural log probability of the true class, on training rows. Record training and validation loss after each update with gradients disabled. Keep the earliest checkpoint with minimum validation loss. Restore that checkpoint before the final test pass. No gradient updates use the validation or test loss.

Score each held-out split with accuracy, macro F1 and a confusion matrix (actual rows, predicted columns). The prediction is the first highest logit. Its softmax probability is an uncalibrated model score. Use validation for comparison and reveal test results only after choosing the model. Repeated test comparisons can bias conclusions. Each report describes one run. It includes both holdouts, settings, versions, graph hashes and the selected checkpoint as numeric JSON weights. No user-supplied serialized model code is loaded.

CPU runs use one compute thread in a separate process. The pinned ML environment supplies CPU kernels. CUDA is opt-in and requires an independently configured compatible installation. GPU reductions can be nondeterministic. Compare predictions and losses with tolerances across numerical environments. The workbench rejects unavailable hardware instead of silently switching devices.

## Run and inspect a classifier

Start the optional API and the usual web app. Open **Graph ML → Neural networks**, leave the clustered graph and inductive split selected, set the weight seed to 42 and choose **Train classifier**. Try GraphSAGE with the same settings. Compare the validation rows with the three fixed baselines and inspect the loss history. The vertical line marks the selected epoch. The model comparison and confusion matrix follow the evaluation split. **Use prediction graph** copies the annotated graph into the editor for saving. Training nodes have no held-out predictions.

Only one job can run per API instance. Closing the panel leaves the job running. Reopen it to check progress or choose **Cancel training**. A two-minute timeout or API shutdown terminates the child. SQLite stores only the most recent completed training report, shared across projects. Cancelled and failed runs leave the saved report intact. Restarting the API restores that report. Download the JSON before running another model if you want to compare checkpoints later. A project bundle contains the saved graph and its attributes. It does not contain the separate training report.

Check this setup with `uv run --locked --extra ml pytest tests/test_training.py`. The tests independently reconstruct both networks with NumPy from the numeric JSON checkpoint and compare validation loss, predictions and scores. For optional browser checks, build the app and set `GRAPH_IN_THE_LAB_TEST_ML=1` before running `npm run test:e2e -- training.spec.ts`.
