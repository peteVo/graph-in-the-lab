# Diffusion and collective dynamics

The workbench treats each transition as one discrete tick. The methods below are synthetic graph exercises. Their states have no time calibration or interpretation as predictions of human behavior.

## Shared rules

Choose one or more distinct initial nodes. To model an intervention, optionally exclude other nodes before the first tick. Excluded nodes remain visible, keep their excluded status and have no incoming or outgoing influence. Fractions use the number of participating nodes. Exclusion is static. It can change neighborhood denominators.

Use the simple graph on participating nodes. Drop loops and collapse parallel edges. A directed link from A to B allows B to receive influence from A or a walker to travel from A to B. An undirected link supports both directions. Each distinct neighbor counts equally regardless of weights. Within a tick, all nodes read the previous frame. Reproducible random draws follow ascending node IDs and the [engine's per-tick stream](SIMULATION-ENGINE.md).

## Models

**Independent cascade.** Initial nodes are active and newly activated at tick zero. Each newly active node gets one independent attempt with probability p in [0, 1] to activate each still-inactive outward neighbor at the next tick. A single success suffices. No node makes another attempt after its first tick. Activation persists. With p = 1, the active set at tick t consists of nodes reachable from the initial set within t hops.

**Linear threshold.** Every initial node remains active. Each inactive node becomes active when the previous fraction of active incoming neighbors is at least the fixed threshold in [0, 1]. Each incoming neighbor has influence 1/k for k incoming neighbors. An empty neighborhood contributes zero. At threshold zero, every participating node activates on the first update, including isolates. These are homogeneous fixed thresholds, distinct from randomly sampled per-node thresholds. See Kempe, Kleinberg and Tardos, [Maximizing the Spread of Influence through a Social Network](https://www.cs.cornell.edu/home/kleinber/kdd03-inf.pdf).

**Random walk.** One walker starts at each selected node. Each walker independently samples a uniform outward neighbor per tick. Walkers at sinks stay in place. Unlike the reference token process, all walkers move when a link is available, even if they occupy the same node. The total number of walkers is conserved. Cumulative visits include time zero. See the [Duke notes on discrete random walks](https://courses.cs.duke.edu/fall03/cps237/SVnotes/L4.pdf).

**Opinion averaging.** Selected nodes start at 1 and other participating nodes at 0. For a self-weight a in [0, 1], the next value is a times the current value plus (1 − a) times the mean of incoming opinions. A node without inputs keeps its value. This is a row-stochastic DeGroot update with opinions bounded in [0, 1]. The global mean need not be conserved. Periodic graphs can oscillate, so equal opinions are not guaranteed. See the [French–DeGroot model description](https://www.sg.ethz.ch/talks/2023_mmm/grabisch/Grabisch.pdf#page=27).

**Phase synchronization.** This discrete Kuramoto variant assigns phase π/2 radians to initial nodes and zero to the rest. In a rotating frame all natural frequencies are zero. Add K times the mean of sin(θⱼ − θᵢ) over incoming neighbors to θᵢ once per tick, with K in [0, 1]. Isolates keep their phase. The chosen initialization and bounded step keep all angles in [0, π/2]. Coherence is the magnitude of the mean unit vector over participating nodes, in [0, 1]. A value of 1 denotes perfect alignment. Coupling and initial phases are illustrative. See the [Kuramoto model and order parameter](https://pmc.ncbi.nlm.nih.gov/articles/PMC4643801/).
