# Food webs and population dynamics

Open **Biology → Food webs**. The two exercises use fictional species and different time conventions. Every arrow runs from food to consumer. The calculations are deterministic, with no imported observations or fitted parameters. The results describe assumptions in a toy model and cannot forecast a real ecosystem.

## Losing food sources

The example has two producers (Reed and Moss), two grazers (Snail and Mite), a specialist (Darter) that eats Snail, and a generalist (Skimmer) that eats either grazer. Snail consumes Reed and Mite consumes Moss. Initial abundance indices in this order are 40, 40, 10, 10, 2 and 3. Abundances and roles are node attributes.

Select zero or more species for simultaneous primary removal in round zero. At each subsequent round, remove every remaining consumer that has lost all its resources, using only the preceding round to determine losses. Producers need no prey. Stop when no new loss occurs. This follows the structural rule described by [Dunne and Williams](https://pmc.ncbi.nlm.nih.gov/articles/PMC2685420/). There are no cycles, self-feeding, migration, partial starvation or changes in diet. Each nonempty loss round strictly decreases richness. Surviving indices are unchanged.

- The reference has no removals. Report richness as the count of survivors and persistence as richness divided by the six original species, including primary removals in the denominator. This measures structural persistence under one specified disturbance.
- For abundance proportions p among survivors, use [Shannon diversity](https://stat.ethz.ch/CRAN/web/packages/vegan/vignettes/diversity-vegan.pdf) H = −Σ p ln p in nats. Report it as undefined with no survivors. One surviving species gives zero.
- Removing Reed loses Snail next and then Darter. Skimmer persists on Mite. Richness falls to three and persistence is 0.5. Removing both producers loses all species in three rounds. Removing a top consumer causes no secondary losses in this model.

## Predator and prey

Use the [Lotka–Volterra equations and invariant](https://cmp.phys.ufl.edu/PHZ4710/files/unit5/Lotka-Volterra.html) with every coefficient set to one in dimensionless units. Compare the equilibrium x = y = 1 to an initial condition with each abundance in [0.5, 2]. The prey x and predator y obey dx/dt = x(1 − y) and dy/dt = y(x − 1). The reference remains constant. A trajectory starting at (1.5, 1) has an initially flat prey slope and a positive predator slope. The predator peak follows the prey peak.

Solve both coordinates together in log space u = ln x, v = ln y, where du/dt = 1 − exp(v) and dv/dt = exp(u) − 1. Apply classical fourth-order Runge–Kutta with fixed step 0.01 over [0, 20], recording every tenth step including the initial point. Exponentiating keeps populations positive. Test against an independent adaptive solver in the original coordinates.

Total abundance need not be conserved. Track the maximum absolute drift from the initial value of I = x − ln x + y − ln y at the 201 sampled times. This checks numerical accuracy. The maximum absolute deviation of each population from one describes variation over the sampled window. Neither metric proves stability in nature. The ideal model has neutral oscillations around its positive equilibrium, with no damping or carrying capacity. No extinction threshold applies. The two-species trajectory does not supply abundances to the removal exercise.
