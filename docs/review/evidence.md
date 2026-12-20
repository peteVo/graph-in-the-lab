# M34 independent review: educational biology and evidence labels

**GPT-6 Luna** · independent review agent (2026-12-20). The reviewer inspected offline source examples, provider provenance presentation, fictional signed Boolean networks, structural food-web removal, toy predator–prey, and token-balance connectivity versus feasible flow. This is an educational mathematical review. No live provider was called and no empirical biological inference is made.

## Findings

### Offline source examples and evidence metadata

`backend/biology/examples.py` generates hard-coded fictional examples: a small two-cluster graph for STRING/BioGRID, annotation-only nodes for UniProt, and a parent/event containment star for Reactome. `BiologyService._resolve` adds `synthetic=true`, `source_version=teaching-1`, original-example attribution/license, a no-provider-data warning and a digest. The UI (`BiologySources.tsx`) says “Offline example,” shows warnings, attribution/version/license, mapping and digest. It separately labels STRING edges as associations and never presents the fake confidence values as experimental results. UI docs say the fake records make no external requests.

**Interpretation risk:** offline preview also displays `Homo sapiens (9606)` by default and puts the selected taxon on every fake node. The fixed labels (Alder, Birch, etc.) and fake score values are not human records. The prominent offline/invented notice makes the synthetic status explicit, but the organism line can still be read as assigning the fabricated nodes to a real taxon. The integration fix labels it as example context in both preview and interaction analysis. Saved warnings explain that the records have no real species. Do not treat the fake STRING confidence values (0.42/0.75/0.9) as provider scores.

**Digest meaning:** for live adapters, `Lookup.fetch` accumulates SHA-256 digests of response bodies. The final digest represents the fetched response sequence, not a canonical exported graph. For offline examples, the service hashes the authored example graph before adding the selected taxon and final source metadata. The UI’s “SHA-256” is accurate, and the graph also carries source/version metadata, but the two modes hash different payloads. Treat this value as a source-input/example digest, not a checksum of the displayed final graph. The integration fix labels the input in the preview and saves its definition as `source_digest_scope` in graph attributes.

### Signed Boolean circuits

`backend/biology/circuits.py` defines three explicit Boolean exercises (mutual inhibition, negative feedback, and two fixed inputs). A positive literal uses X, a negative literal uses NOT X, and multiple literals combine with AND. Synchronous semantics update all coordinates from the old state. Asynchronous semantics branch to each single-bit update that differs, choosing uniformly from the resulting sorted successor list for one sampled trajectory. The wiring graph records edge effect, while the report enumerates all compatible states, transitions, terminal SCC attractors, initial-state reachability, runtime/dependency versions and graph digest. `docs/BOOLEAN-CIRCUITS.md` and `BooleanCircuits.tsx` describe transitions as steps and caution that reachability is not probability or arrival time.

Independent check: for mutual inhibition, `00 → 11 → 00` synchronously, with synchronous attractors `{00,11}`, `{01}`, `{10}`. Only the 2-cycle is reachable from `00`. Asynchronously, `00` has successors `10` and `01`. Both terminal singleton states are reachable. `tests/test_review_evidence.py` checks these transitions, trajectory and attractor sets without using the routine to calculate the expected values. State space is at most 8 states, so enumeration is exact for these stated toy rules. These rules do not represent measured regulatory behavior.

### Fictional food web and abundance metrics

`backend/biology/ecology.py::removal_cascade` implements simultaneous rounds: primary removals form round 0. A remaining consumer is removed in the next round if none of its listed prey remain. This is a deterministic structural rule with no abundance threshold, migration, diet change, or partial starvation. Richness is survivor count. Persistence divides by the fixed six-species original universe, including the primary removals. Shannon H is computed from the original abundance indices among survivors, renormalized by survivor total, in nats. Zero survivors gives undefined H. `FoodWebs.tsx` displays the denominator/abundance convention and loss rounds. `docs/FOOD-WEBS.md` identifies this as structural persistence under one disturbance.

Independent check: removing Reed yields rounds `[Reed]`, `[Snail]`, `[Darter]`. Moss/Mite/Skimmer survive, richness 3 and persistence 3/6. Shannon expectation is `−Σ_(n∈{40,10,3}) (n/53) ln(n/53)`. The fixture derives each result directly from the stated diet and abundance list. This is not a forecast of ecological persistence.

The separate predator–prey example integrates the specified dimensionless Lotka–Volterra system in log coordinates with RK4 step 0.01 and reports invariant drift on 201 sampled times. Its docs state neutral ideal oscillations and no damping/carrying capacity. This review inspected the stated equations/step and code path but did not add an independent adaptive-solver comparison. The existing [adaptive-solver regression](../../tests/test_ecology.py) covers six initial conditions. It compares all 201 samples to DOP853 in the original coordinates within 1e-7 absolute error and requires drift below 1e-8.

### Token-balance graph and feasible flow

`backend/biology/balance.py` uses a fixed synthetic stoichiometric matrix and integer capacities. At steady state each token row satisfies `S v = 0`, fluxes are nonnegative, and an output demand d requires equal Pair and Split flux x and Direct flux `d−2x`. With `p=min(Pair capacity, Split capacity)` and Direct capacity q, maximum output is `min(In, 2p+q, Out)`. The graph is a bipartite metabolite/reaction representation. Directed paths describe connectivity only, not a valid flux, capacity, or mass balance. The UI and `docs/TOY-FLUX.md` explicitly state this, including that zero capacity leaves topology intact.

Independent check: with Pair capacity zero, p=0 and q=2, so maximum output is 2. A directed path A→Direct→C still exists. At demand 5 there is no feasible vector. The test independently checks mass-weighted conservation for internal Pair, Split and Direct columns (`mass=(1,2,1)`) and checks the graph path separately from feasibility. This is a classroom token model, not chemistry or physiology.

## Evidence and provenance map

| Area | Definition/reference | Code and user-facing statement | Review evidence / limit |
| --- | --- | --- | --- |
| Provider labels | STRING functional association evidence. BioGRID records separate experiment system/type and publication. UniProt annotations. Reactome containment. | `biology/providers.py`, `service.py`, `BiologySources.tsx`. Source-specific notices distinguish association from binding, observations from annotation, and containment from causation/order. | Code/UI inspected. No network request or live data term check. Source license/credit constants are present. Current provider-side terms remain an implementation-time responsibility. |
| Offline examples | Authored records are synthetic and have no source provider. | `biology/examples.py`. Visible “Offline example,” warning, `synthetic`, teaching version and original-example license. | Four-source service outputs asserted. Taxon-context ambiguity is a finding. Fake values must not be interpreted as evidence. |
| Identifier mapping | Live IDs are normalized with source-specific taxon checks. STRING top mapping has an ambiguity warning. Unmatched input warning is exposed. | `biology/providers.py`, `service.py`, mapping table in BiologySources. | Metadata/code inspected, but all live adapter contracts are outside this review and no public IDs were queried. |
| Boolean state graph | Finite transition system. Attractor = terminal strongly connected component. Reachability is existential. | `circuits.py`. `BOOLEAN-CIRCUITS.md`. Trajectory and attractor table. | Independent mutual-inhibition synchronous/asynchronous fixture. No real-gene claims. |
| Removal cascade | Synchronous rounds under “consumer loses all prey” rule. Richness/original-N persistence. Shannon `−Σp ln p`. | `ecology.py`. `FoodWebs.tsx`. `FOOD-WEBS.md`. | Independent Reed-removal rounds, survivor denominator and Shannon value. No ecological calibration. |
| Predator–prey | `dx/dt=x(1−y)`, `dy/dt=y(x−1)`. Invariant `x−ln x+y−ln y`. Simultaneous RK4 in log coordinates. | `ecology.py::predator_prey`. UI report and docs. | Formula/code inspected. Adaptive-solver and convergence reference not added here. |
| Token balance | Steady state `Sv=0` with bounds. Path connectivity is independent of capacities. | `balance.py`. `PathwayBalance.tsx`. `TOY-FLUX.md`. | Independent capacity bound, path, infeasibility and internal mass-balance checks. No chemistry/physiology claims. |

## References

- Boolean attractors and transition graphs: project’s cited synchronous/asynchronous state transition and terminal-component references in [BOOLEAN-CIRCUITS.md](../BOOLEAN-CIRCUITS.md). These are used only for graph-theoretic definitions, not claims about particular organisms.
- Food-web secondary extinctions: Dunne and Williams, reference linked in [FOOD-WEBS.md](../FOOD-WEBS.md). Shannon diversity convention and units are also linked there.
- Predator–prey equations and invariant: Lotka–Volterra reference linked in [FOOD-WEBS.md](../FOOD-WEBS.md). The invariant is for the stated ideal model and does not imply real-world stability.
- Stoichiometric steady-state balance: Orth, Thiele and Palsson, “What is flux balance analysis?” linked in [TOY-FLUX.md](../TOY-FLUX.md). The toy system is solved by substitution and does not implement a general FBA solver.
- Provider scope and terms are documented in [BIOLOGY-SOURCES.md](../BIOLOGY-SOURCES.md). This review inspected local metadata and interface text, not live sources, license changes or biological interpretation of public records.

## Limitations

All reference tests here are synthetic, exact small examples. They establish code behavior for the fixture definitions only. No live provider, biological dataset, measured score, real organism circuit, or ecological prediction was reviewed. The UI/provider source review is static. Live provenance and provider terms at release time remain outside this offline review.
