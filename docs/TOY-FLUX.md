# A fixed exercise in pathway balance

Choose **Biology → Pathway balance** to compare flows in a fictional network. This exercise uses the steady-state matrix convention in [Orth, Thiele and Palsson, What is flux balance analysis?](https://pmc.ncbi.nlm.nih.gov/articles/PMC3108565/). Its three fictional metabolites represent tokens of one, two and one mass units respectively. No chemistry, enzyme, organism, kinetic law or measured rate is specified. These capacities are classroom choices. Blocking a route in this graph cannot predict physiology.

## Read the graph

The two types of nodes are metabolites (A, B and C) and irreversible reactions (In, Pair, Split, Direct and Out). Every arrow joins different types. An incoming arrow at a reaction consumes material, and an outgoing arrow produces material. The magnitude on each arrow is the number of tokens consumed or produced. A path records connectivity only. The path explorer ignores capacities, even when a capacity is zero.

Each column in the stoichiometric matrix S is one reaction. Each row is a metabolite. Negative entries mean consumption. Positive entries mean production.

| Token | In | Pair | Split | Direct | Out |
| --- | ---: | ---: | ---: | ---: | ---: |
| A | 1 | −2 | 0 | −1 | 0 |
| B | 0 | 1 | −1 | 0 | 0 |
| C | 0 | 0 | 2 | 1 | −1 |

Multiplying each internal column by the mass row (1, 2, 1) gives zero. In and Out are boundary exchanges with opposite net mass contributions. The graph retains the matrix entries as signed edge attributes.

## Compare capacities

Flux v is a nonnegative real number of reaction occurrences per abstract time unit. Use an integer demand d from 0 to 8 units of C per time unit. Steady state means S v = 0, with no accumulation of any token. There is no initial condition, update order or random seed.

The reference capacities are 6 for In, 2 for Pair, 2 for Split, 2 for Direct and 8 for Out. For the comparison, set the upper bound on one internal column to 0, 1 or 2. A zero bound leaves the topology intact. The exercise solves this fixed system by substitution.

- Write p for the smaller of the Pair and Split capacities and q for the Direct capacity. Maximum output is min(6, 2p + q, 8).
- For a requested Out = d, In must equal d. Pair and Split must have equal flux x. Direct must equal d − 2x.
- Feasibility requires d ≤ 6 and max(0, (d − q)/2) ≤ x ≤ min(p, d/2). The report gives the entire interval and shows the upper endpoint as one example. This choice minimizes Direct. It makes no claim about which route a system would use. Infeasible cases have no example vector.

At demand 5 the reference interval for x is [1.5, 2], with one solution (5, 2, 2, 1, 5). Setting the Pair bound to 1 limits output to 4, so demand 5 becomes infeasible. A directed route from A to C still exists. Lower demand to 4 to see the unique solution (4, 1, 1, 2, 4). Verify every row residual equals zero. The exported report contains inputs, the graph and its digest, matrix, capacities, feasible ranges and balance checks.
