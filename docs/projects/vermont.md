# County boundaries in Vermont

How many county boundaries must you cross to get between the two most distant counties if you stay inside Vermont and move only between neighboring counties?

## Run the project offline

1. Save your draft. Select **Examples → Vermont counties**. Each node represents one county and each edge represents adjacency. The drawing is schematic. Distances on screen have no physical units.
2. Open **Analytics**. Keep the full graph and choose **Analyze graph**. Find the diameter, then compare it with the mean distance. Select **Download analysis JSON** to preserve the input, source information and result together.
3. Check one farthest pair using **Algorithms → Breadth-first search**. Choose Bennington and Essex. Find a shortest route with four hops. More than one shortest route can exist. Inspect the county names in the table if the canvas omits a label.
4. Save the graph. Use **Explore** to restrict the visible nodes. Try changing **Graph scope** to visible in Analytics. Analyze again before downloading the new result. The filter changes the population for the calculation.

## Check the download

The original network has 14 nodes and 27 edges. Its density is 27 / 91 ≈ 0.296703. In `analytics.paths` look for 182 reachable ordered pairs, diameter 4 and mean 402 / 182 ≈ 2.208791. There are 54 ordered pairs at one hop, 60 at two, 44 at three and 24 at four. Multiplying the counts by hop length gives 402. The graph is connected.

An edge can represent a shared point or a boundary in water. These hops describe administrative boundaries. They cannot establish a drivable route, transit time or travel distance. A path outside Vermont could change a distance.

## Data and reproduction

Source is the [U.S. Census Bureau 2024 County Adjacency File](https://www.census.gov/geographies/reference-files/2024/geo/county-adjacency.html). This example uses a small factual subset of U.S. federal government data, public domain in the United States under [17 USC §105](https://copyright.gov/title17/92chap1.html#105). The Bureau does not endorse this exercise. The [national file](https://www2.census.gov/geo/docs/reference/county_adjacency/county_adjacency2024.txt) was checked on 2026-12-21. Its SHA-256 is `912ca408163016864fe64aaf667b53ad03a19ce4acbc586d3ac508395bdac980`.

The workbench retains counties whose GEOIDs start with 50 at both endpoints. It removes self-adjacency and takes only the lexicographically increasing direction of each reciprocal pair. Labels omit the shared county and state suffix. Node positions are hand placed. No weights or personal records are used. The packaged example needs no live source.

To regenerate the data in a source checkout, run `python -m scripts.prepare_counties county_adjacency2024.txt > vermont.json` in a POSIX shell. Compare it with `apps/web/src/editor/vermont.json`. Its SHA-256 is `26d24b4605ffb2880488ba2e9da54fe132fdbd3b76fb2d80c5a7d662e89a4622`. The export includes the digest of the national input in `graph.attributes.source_hash`. After editing the graph, retain the input digest as provenance and describe the edits separately.
