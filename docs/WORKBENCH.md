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
6. For two revisions of the same project, matching starts with the same IDs. Edge matching also requires identical endpoints. Turn off matching to inspect different failures independently. Separate projects always have independent selections.

The comparison supports up to 150 nodes and 500 edges in simple, loop-free, undirected, unweighted networks. The challenge requires a connected graph of 3 to 20 nodes and at least one pair without a direct edge. Each result describes the chosen graph under a single failure. Multiple simultaneous failures need their own experiment.

### Share and reopen the evidence

**Download study JSON** includes the selected graph snapshots with labels, attributes and positions, the study note, IDs and revisions, the target, baseline and each removal's results. It excludes unrelated projects and interactive selections. Keep private data local. Use **Open and verify a study** even in an empty library. The reader recalculates the results, checks the digests and opens a read-only comparison. The hashes check consistency. They cannot establish who authored the file. The maximum study size is 16 MiB.

Use **Project → Compare revisions** to review structural, attribute, weight, position and metadata changes. Creating a named scenario starts a new draft from the chosen revision. Saving it preserves the original project. The project bundle includes every revision of one project. Use a library backup only when you need the full local database. **Contents and privacy** gives the scope of each operation before you proceed.

## Interpret repeated runs

In **Experiments → Generated networks**, choose the paired seed strategy, run the experiment and select **Compare results**. Review the endpoint definition and counts of completed and missing runs for each setting. In the mean differences table, expand a paired comparison to see each matched change and its mean. Positive values mean the other setting produced a higher endpoint than the reference. Whether that is desirable depends on the outcome.

Use **Convergence by cell** to inspect how the cumulative mean and sample standard deviation evolve. The table supplies every plotted value. The **Practical threshold** is an endpoint fraction. For instance, 0.05 is five percentage points. Changing this value updates how the existing interval relates to that range. The experiment, estimates and confidence intervals stay fixed.
