# Exploring interaction evidence

Open **Biology**, choose STRING or BioGRID, preview a source and select **Explore interactions**. To revisit a saved graph or graph JSON imported through **Graph files**, open **Biology** and select **Explore current graph**. Check [source definitions and terms](BIOLOGY-SOURCES.md) before reuse. This analysis runs locally.

## Method and limits

Use an undirected, unweighted graph from one supported source release and taxon (human or mouse), with 1–201 records and at most 100 observations. The analysis checks provider ID formats and each node's taxon. A file's attribution and provenance are declarations. The application cannot authenticate them. Search labels, stable IDs or annotation text, then choose a specific record by ID to resolve duplicate names.

1. For STRING, keep functional associations with combined confidence at or above the selected threshold (unitless, 0 to 1 inclusive). A channel filter requires that channel among the reported supporting channels. Confidence concerns the combined association. It does not measure the strength of the selected channel.
2. For BioGRID, keep only observations labeled physical. Optionally require an exact experimental system. BioGRID gene records can represent multiple products. Do not assign numerical scores to unscored observations. Retain repeated observations and self-interactions in the exported evidence.
3. For topology, ignore loops and count each pair once. Optionally restrict to a focus ID and everyone within one or two steps after filtering, retaining all qualifying edges between these nodes. Otherwise keep all input nodes including isolates. Rank hubs by descending distinct neighbor count within this view, breaking ties by ID. Report distance in hops from the focus when selected.
4. Use the same [NetworkX Louvain heuristic](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.community.louvain.louvain_communities.html) as **Structure** on the unweighted projection. Start with singleton groups and optimize modularity using ordered input, seed 1, resolution 1, up to 32 levels. Number groups by decreasing size, then smallest ID. Isolates stay separate. Groups are structural hypotheses. Neither connectivity nor community membership establishes function, direct binding, causality or clinical relevance. Study coverage, source truncation and filtering can all change hub ranks and communities.

## Worked example

Preview fictional STRING and set minimum confidence to 0.70. This removes the 0.42 bridge, leaving 10 edges in two groups of four. Alder, Cedar, Maple and Pine have three neighbors apiece. Focusing on Birch at one hop retains Birch, Alder and Cedar with three links. In the BioGRID example the bridge is genetic and is excluded even without a filter.

Only the original, fully annotated eight-record teaching example supports the enrichment exercise. The two fictional categories North and South have four members apiece. For every group of size N and category with n members in the fixed original universe of M = 8, count the overlap k. Under uniform sampling without replacement the one-sided probability of at least k matches is [hypergeom.sf(k − 1, M, n, N)](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.hypergeom.html). Use [Bonferroni](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/p.adjust.html) adjusted p = min(1, p × number of tests), counting every group and category pair, even zero overlaps. The background stays fixed during filtering and neighborhood selection.

For the two four-member groups, each complete match has p = 1 / 70 and adjusted p = 4 / 70. Zero matches have p = 1. This is an exploratory arithmetic example. The network and categories were constructed together and cannot provide evidence of biological function. The adjustment covers a single displayed analysis, excluding repeated interactive choices. Live data and modified fixtures lack a validated annotation universe and receive no enrichment statistics.

Download the filtered graph JSON to reopen it, or the analysis JSON for source attributes, filters, graph digests, membership, method versions and any teaching statistics. Keep the original graph to reproduce filtering. The membership CSV contains only stable IDs and numeric results.
