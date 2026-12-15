# Discrete compartment models

These classroom simulations use abstract nodes and model ticks. Probabilities are synthetic choices per contact per tick. The models have no fitted parameters, calendar-time conversion, pathogen data or clinical interpretation. Their outputs cannot support medical decisions or real population forecasts.

## Update rule

At time zero each node has exactly one state. Choose at least one initial infectious node and optionally a disjoint set of initially exposed nodes for SEIR. A vaccination strategy assigns a fixed number of remaining susceptible nodes to a permanently protected state V. Vaccination here assumes full, immediate protection. The remaining nodes start susceptible. The state counts always sum to the original node count.

At each tick, compute all transitions from the same previous frame. Only nodes infectious at the start of the tick can send a contact. Newly exposed or infectious nodes wait until the next tick to take another transition.

- SI moves S to I. I persists for the rest of the run.
- SIS moves S to I. After exactly D infectious ticks, I returns to S. Recovery and reinfection cannot happen in the same tick.
- SIR moves S to I. After D infectious ticks, I enters the absorbing recovered state R.
- SEIR moves S to E. After L exposed ticks, E enters I. After D infectious ticks, I enters R. There are no contacts from E.

D and L are positive integers from 1 through 1,000. The final infectious tick includes contacts before recovery. The step limit can truncate a trajectory. The number of new transitions out of S counts repeat events in SIS. A time series represents one stochastic trajectory, and the observations along it are dependent.

These are explicit fixed-duration variants. The one-tick special cases follow the discrete [SIS](https://epidemicsonnetworks.readthedocs.io/en/latest/functions/EoN.basic_discrete_SIS.html) and [SIR](https://epidemicsonnetworks.readthedocs.io/en/latest/functions/EoN.discrete_SIR.html) conventions described by Kiss, Miller and Simon in *Mathematics of Epidemics on Networks*. See also the [NDlib SI states](https://ndlib.readthedocs.io/en/stable/reference/models/epidemics/SIm.html) and [NDlib SEIR states](https://ndlib.readthedocs.io/en/latest/reference/models/epidemics/SEIR_ct.html). The SEIR state ordering is shared, but this workbench uses integer timers in place of continuous waiting times.

## Contacts and interventions

For per-contact probability p in [0, 1] and total incoming infectious contact weight w, the probability of leaving S is 1 − (1 − p)ʷ. With zero contact weight it is zero, including at p = 1. Each susceptible node uses one uniform draw per tick in sorted ID order. The random stream is derived separately for each tick, as in the [simulation engine](SIMULATION-ENGINE.md).

- **Network** assigns one contact to each incoming edge from a currently infectious node. Undirected edges count in either direction. Parallel edges add contacts. Self-loops have no effect.
- **Weighted network** requires a weighted graph with finite weights from 0 to 1,000. Weights represent contact multiplicities. Fractional weights interpolate the independent-contact survival formula. Negative weights and distance interpretations are unsupported.
- **Homogeneous mixing** is a well-mixed reference. Each susceptible node draws one uniformly random other node per tick, with success probability p conditional on drawing an infectious node. This gives probability p times the number of active infectious nodes divided by N − 1, or zero for N = 1. This reference ignores graph edges and can have a different mean contact count from the network. A difference between the two runs cannot be attributed solely to topology.

Choose vaccination and isolation counts separately. Random selection samples without replacement using a separate seed stream for each intervention. Degree priority uses descending distinct neighbor count on the undirected loop-free projection, with ascending node IDs for ties. Both use the original graph, including for the well-mixed reference. Isolation designates a fixed set of unvaccinated nodes at initialization, including eligible initial infectious nodes. Whenever an isolated node is infectious it sends no contacts. It still progresses through its states. In the mixing reference, draws of isolated infectious nodes are missed contacts. Isolation is a flag within a compartment and its count is never added to the population.
