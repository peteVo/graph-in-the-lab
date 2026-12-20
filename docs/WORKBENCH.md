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
