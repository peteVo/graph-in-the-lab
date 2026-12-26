# Workbench guide

## First graph

1. In an empty library, choose **First graph guide**. You can also open **Help** from the toolbar. Choose **New graph** in the guide. Use **Graph name** in the Inspector to name it.
2. Select **Add node** twice. Select a row in **Data table** to edit that node's properties in the Inspector.
3. Select **Connect** in the guide. It opens the data table and waits for two choices, first the source and then the target. Outside the guide, the toolbar's Connect command can use an already selected node as the source.
4. Select **Save graph**. Reopen the project from Projects. On a narrow screen, expand **Saved graphs** to see the list. Edits autosave to a recoverable draft in the same browser. [Project storage and recovery](PROJECT-STORAGE.md)

After saving, choose **Simulate** to use your graph. **Open experiments** in the guide takes you to a separate comparison on newly generated networks. Preview the design, queue it, then choose **Compare results**. The default removal experiment reports the largest remaining connected group divided by the original number of nodes. See the [offline labs](TUTORIALS.md) for a worked example.

## Navigation and display

Open **Commands** or press Ctrl+K (Command+K on macOS), then type part of a command or example name. Use the up and down arrow keys to change the selection, Enter to invoke it and Escape to close the palette.

Use **Theme** to select Light, Dark or System. The browser remembers the choice. The canvas and its categorical color palette follow the active theme. The data table provides the same graph editing workflow when WebGL is unavailable.

## Offline examples

- **Two communities** has a bridge between two groups. Find it with the canvas and explore its components.
- **Directed pathways** has a cycle and a sink. Compare incoming and outgoing neighborhoods.
- **Weighted routes** has a one-edge route that costs more than a two-edge route. Compare unweighted hops and weighted distances in Analytics.

All three graphs are synthetic and ship with the application. The workbench shell's onboarding and command strings are defined in the English catalog in `apps/web/src/editor/workbenchStrings.ts`.

The automated browser checks exercise the guided keyboard journey and representative desktop and mobile color pairs against the WCAG 2.2 contrast criteria. [Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

## Find a single point of failure

1. Open **Examples → Two communities** and save the graph. In **Experiments**, choose **Saved networks**. Check the revision. The comparison uses the complete saved graph even if the canvas has filters or unsaved edits.
2. Select **Edges**, write down a prediction and choose **Compare removals**. Each row starts from the same original graph. The dashed edge shows which link is missing in that row. Select **Only removals that split a component**. Maple–Cedar is the only bridge. Its loss leaves 12 of the original 28 unordered node pairs connected.
3. Expand **One-link challenge**. Pick Ash–Pine, predict how many bridges will remain and check your prediction. The table compares all 17 possible new links at equal cost. Try a link within one side of the network too. The full method and tie rules are in [Science](SCIENCE.md#one-link-challenge).
4. Write down what can still go wrong. Download the original study before leaving the comparison if you want to keep it. Open the proposed graph as a draft and save it as a new project. Your prediction, explanation and original revision are in the new graph's attributes.
5. Under **Saved networks**, compare the two projects. Adding Ash–Pine leaves zero bridges. Switch to **Nodes** to see how removing a node affects the largest component relative to both the original and the surviving nodes. A dash denotes an undefined ratio.
6. For two revisions of the same project, matching starts with the same IDs. Edge matching also requires identical endpoints. Turn off matching to inspect different failures independently. Separate projects start with independent selections.

The comparison supports up to 150 nodes and 500 edges in simple, loop-free, undirected, unweighted networks. The challenge requires a connected graph of 3 to 20 nodes and at least one pair without a direct edge. Each result describes the chosen graph under a single failure. Multiple simultaneous failures need their own experiment.

### Share and reopen the evidence

**Download study JSON** includes the selected graph snapshots with labels, attributes and positions, the study note, IDs and revisions, the target, baseline and each removal's results. It excludes unrelated projects and interactive selections. Keep private data local. Use **Open and verify a study** even in an empty library. The reader recalculates the results, checks the digests and opens a read-only comparison. The hashes check consistency. They cannot establish who authored the file. The maximum study size is 16 MiB.

Use **Project → Compare revisions** to review structural, attribute, weight, position and metadata changes. Creating a named scenario starts a new draft from the chosen revision. Saving it preserves the original project. The project bundle includes every revision of one project. Use a library backup only when you need the full local database. **Contents and privacy** gives the scope of each operation before you proceed.

## Interpret repeated runs

In **Experiments → Generated networks**, choose the paired seed strategy, run the experiment and select **Compare results**. Review the endpoint definition and counts of completed and missing runs for each setting. In the mean differences table, expand a paired comparison to see each matched change and its mean. Positive values mean the other setting produced a higher endpoint than the reference. Whether that is desirable depends on the outcome.

Use **Convergence by cell** to inspect how the cumulative mean and sample standard deviation evolve. The table supplies every plotted value. The **Practical threshold** is an endpoint fraction. For instance, 0.05 is five percentage points. Changing this value updates how the existing interval relates to that range. The experiment, estimates and confidence intervals stay fixed.

### Compare different networks

The split probability uses the number of eligible removals on each graph. The change is the second probability minus the first, in percentage points. For node failures across projects, open **Match nodes across projects** and explicitly select the two nodes that play the same role. Each node can be assigned once. Inspect the change in largest component share, with each network's original node count as its denominator. **Download node matches** saves a separate ID mapping and study digest. Keep that file with the study.

### Compare repairs

Run a saved edge comparison. Under **Matched disruption and recovery**, select an edge attribute and typed value or enter unique edge IDs in damage order, one per line. A group uses ID order. Missing and null attributes stay unclassified. **Compare repair orders** repeats the same damage and restores the edges in reverse order or by the original sum of endpoint degrees. Both plans finish at the original connectivity. A higher area during repair indicates that more pairs were connected earlier, assuming equal time per repair. The whole-curve score includes the damage phase.

For a concrete example use the path A–B–C–D, break B–C and then A–B. One pair stays connected. Restoring A–B first reconnects one pair, while restoring B–C first reconnects two. Both plans end with six connected pairs. Try changing the order. The random placement comparison uses the same number of damaged links in every draw. **Download comparison JSON** includes the selected IDs, group where applicable, sequence, scores and every random draw. The comparison and generated-network reports are separate from the single-failure study file.

### Distinguish two sources of variation

Choose **Experiments → Nested repetitions**. Select a family, 10–100 nodes and a removal count smaller than the node count. Generate 2–12 independent networks and run 2–16 random removal processes on each. A new process starts with its network intact. Look at the spread of points within one row and then the means across rows. The [calculation](SCIENCE.md#repeated-processes-on-generated-networks) accounts for random removal noise in the network means. Keep the untruncated estimate, even when it is negative. The JSON report includes the settings, software versions, seeds, graph digests and raw endpoint fractions.

### Check the input before running

Expand **Graph readiness** in the editor for component counts, examples of loops and parallel links, weights and analysis limits. The report uses the full editor graph. In Analytics and Structure check the chosen full or filtered scope beside the action. Algorithms and Simulate identify the graph revision or draft they will use. Changing scope does not delete data.

## Reopen and compare work

Open **Recent work** in Projects to see your open draft, five recently opened projects and up to five paused experiments and simulations from the newest 20 records of each kind. Opening a paused record shows its saved state. Choose **Resume batch** or **Resume job** to continue computation. Use **Return to previous graph view** while the editor graph is unchanged to restore the prior selection, filters, table or canvas and camera.

If someone saves the same project while you edit, **Compare saved revision to draft** shows the newest saved graph on the left. **Keep both as separate projects** saves your edits under a new ID and leaves the other revision intact. **Open latest revision** asks before discarding your draft. These actions also work after recovering a stale autosave.

In **Project → Compare revisions → Linked snapshots**, select a node or edge in either drawing. The views share pan, zoom and matching IDs. Shared nodes use their earlier positions so moving a node cannot masquerade as a network change. Check the position list for actual movement. The drawings support up to 150 nodes and 500 edges per side. Larger comparisons retain the numeric summary and bounded change lists.

### Keep a selection or landmark

1. Save your graph. Select an item or filter the graph to the set you want. Open **Project → Bookmarks and landmarks**.
2. Bookmark the selected node, edge or visible graph, then enter a note. A bookmark holds up to 500 node IDs and 500 edge IDs. The view shows both endpoints of a bookmarked edge. New edges do not automatically join a bookmark.
3. You can pin up to 500 nodes. The layout runs on the whole graph and then restores each pinned position. Nodes can overlap after repositioning. A manual drag moves a landmark for the next layout.
4. Name and save the current view. Apply it later to see the note and its original revision. Missing IDs stay in the bookmark, so undoing a deletion brings the member back. **Clear bookmark** changes the working view. Saved notes and pins remain in project bundles and library backups.

### Edit or combine graphs

Use **Edit or extract a selection** to filter nodes or edges by text or attribute. Check the selected count and collisions before applying an attribute to the set. Undo reverses the batch together. The first 100 matches are shown and a selection can contain 5,000 IDs. Export the selection JSON before leaving to retain a list of the omitted boundary links. Extracting nodes includes links between them. Extracting edges includes just those links and their endpoints.

Use **Merge projects** to preview another saved revision with matching graph settings. Matching uses IDs and data. Two identical labels can refer to distinct nodes. Review renames, metadata conflicts and any skips before making a separate draft. The downloadable log includes the output graph and the mapping to the two inputs. A draft can contain unsaved changes absent from the source revisions. Keep the log private.

After running Analytics or Structure, open **Inspect graph transformations** when loops or parallel links were removed. The download includes every removed loop and each merged group with its source weights. Distances use the minimum. Community strengths use the sum, including reciprocal links. Unweighted projections count a distinct pair once. The original graph is unchanged.
