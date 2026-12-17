# Boolean regulation in fictional circuits

In **Biology**, open **Boolean circuits**. Each letter is a fictional binary switch. These exercises illustrate how the choice of a rule changes the behavior of a signed regulatory graph. No genes, biological observations or measured time units enter the calculation. The examples cannot predict a cell state or establish a real regulatory mechanism.

## Rules and examples

The directed graph contains two or three switches. In state strings, letters appear in order A, B, C. A 1 means on. A positive arrow from X supplies X to the target, while a negative arrow supplies its complement (1 − X). The examples specify all inputs and how multiple inputs combine.

| Circuit | Next A | Next B | Next C |
| --- | --- | --- | --- |
| Mutual inhibition | NOT B | NOT A | — |
| Negative feedback | NOT B | A | — |
| Two inputs | A | B | A AND NOT B |

In the last circuit, A and B have no incoming edges and keep their current values. Select the initial state, and optionally hold one switch on or off. A hold overrides its initial bit and every subsequent update, and removes incompatible states from enumeration. The default has no hold and all switches off.

## Update order and attractors

Time counts transitions. Synchronous updates calculate all next bits from the same current state and apply them together. Asynchronous updates choose uniformly among bits that would change, listed in alphabetical order, then change just that bit. A fixed state repeats. The displayed path takes 1–64 transitions using Python's local Random generator with an integer seed in 0–2147483647. The seed affects the sampled asynchronous path only.

Enumerate every compatible state and every permitted successor. The [state transition graph for asynchronous updates](https://pmc.ncbi.nlm.nih.gov/articles/PMC7082111/) can branch. Identify attractors as [terminal strongly connected components](https://link.springer.com/article/10.1007/s00285-025-02235-8), which have no transition leading out. A singleton is a fixed point. Larger synchronous attractors are cycles. An asynchronous component can contain several cycles. Reachability means at least one path from the initial state. It gives no probability or typical time to arrival. Enumerating all states takes exponential space, so the exercises have at most eight states.

## Check the result

- Mutual inhibition from 00 under synchronous updates alternates between 00 and 11. The two other states 01 and 10 are fixed points, both unreachable from 00. Under asynchronous updates from 00 both fixed points are reachable. A single trajectory ends in one of them.
- Holding A on in mutual inhibition leaves 10 as the only attractor.
- Negative feedback from 00 cycles through 10, 11, 01 and back to 00 under either rule. Exactly one bit differs at each update.
- In the two-input example 100 changes to 101 and stays there. The four settings of A and B give four fixed points.

The exported JSON includes the signed graph, input choices, update rule, trajectory, all transitions and attractors, method and runtime versions and graph digest. The project graph retains the signed edges and model settings.
