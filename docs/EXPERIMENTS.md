# Experiment designer

An experiment is a finite design and a collection of local simulation jobs. Choose the structural robustness or classroom SIR template. This first designer uses generated undirected graphs so that a repetition can resample both the topology and the process.

## Inputs and comparison units

Choose 6–100 nodes and one or more graph families from the [seeded generators](NETWORK-GENERATORS.md).

- Erdős–Rényi G(n, m) draws exactly 2n edges.
- Watts–Strogatz uses four ring neighbors and rewiring probability 0.2.
- Barabási–Albert attaches each new node to two existing nodes and produces 2(n − 2) edges with the default initial graph.

These settings keep average degrees close. The edge counts differ. Results depend on these generator choices, and a difference between families cannot be attributed to one graph statistic alone.

A **cell** is one combination of family, strategy and parameter values. A full factorial design includes all cells. A sampled design chooses a specified number of distinct cells uniformly without replacement from the Cartesian product before generating any graphs. Every selected cell receives the same number of repetitions. Supply numeric levels as comma-separated values or an inclusive start, stop and positive step. A range stops at the last grid value at or below its upper bound. Repeated levels are invalid.

- **Robustness** crosses node removal count and removal strategy. Each run records the [removal curve](ROBUSTNESS.md). The endpoint is the largest component divided by the original number of nodes at the final removal.
- **SIR** crosses vaccination count, selection strategy and illustrative probability per contact. Each run starts with a single uniformly sampled infectious node. Vaccination excludes that node. The fixed infectious period is two ticks. The endpoint is the fraction ever infectious, including the initial node. The limit of 2n ticks allows the last node on a simple chain to recover. See the [classroom model assumptions](COMPARTMENT-MODELS.md).

A repetition is an independent network draw and simulated trajectory within a cell. Individual nodes and successive frames are dependent observations. For a paired design, each family and repetition share a graph, starting node and process seed across settings. Outcomes can diverge after different interventions. There is no node matching across graph families. Independent designs use separate seeds per cell and repetition.

## Determinism and limits

A master seed determines the sampled cells and separate graph, starting-node and simulation streams via domain-separated SHA-256 digests. The generated plan records the full design, selected cells, repetition indices, generator and process seeds, graph and parameter digests, and Python, NetworkX and engine versions. Rerunning the design should reproduce the same inputs and output digests under matching versions. IDs, timestamps and queue progress belong to the execution record.

The API checks the expanded design and available queue capacity before committing. A single SQLite transaction creates the entire experiment and its jobs. Limit each experiment to 32 runs, 2,000 transitions and 100,000 node snapshots across runs. Reject oversize designs before generating the graphs. The local worker advances at most one job per library. Pausing an experiment revokes unfinished jobs' claims together. Resuming starts from their last committed batches. Cancellation is terminal for unfinished jobs. Completed jobs and partial frames are retained. The whole library backup contains the experiment and its runs.

## From design to replay

1. Open **Experiments** and leave all three families selected. With two orders, one removal level and two independent repetitions the default preview has 12 runs. Each uses a fresh 20-node graph. The project on the canvas is unchanged.
2. Enter counts such as `2,4` or `2:4:2` to compare levels. The form expands decimal ranges at a common precision of up to eight places before sending the levels to the API. Choose **Sample cells** to reduce a large factorial grid. For the classroom template a zero vaccination count gives the same intervention under either strategy. Keep those cells separate when interpreting results.
3. Check run counts, budgets and seeds with **Preview design**. **Edit design** returns to the same inputs. **Queue experiment** commits the plan, verifies its SHA-256 digest and stores each graph snapshot with its run in SQLite schema 4. With **Start paused** checked, the jobs wait until resumed.
4. Reopen the experiment in **Saved experiments** after a reload. **Replay** inspects a run, including incomplete trials. **Cancel unfinished** preserves all completed results and prevents further transitions on unfinished runs. Only completed endpoints appear in the table.
5. Use **Rerun plan** to create a new execution with the same design and check the output hashes in **Plan and reproducibility**. A runtime or input change that alters the plan digest prevents the rerun. Rerunning the same seeds checks reproducibility and adds no independent observations.
