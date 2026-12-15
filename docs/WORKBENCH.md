# Workbench guide

## First graph

1. Open **Help** and start a **New graph**. Use **Graph name** in the Inspector to name it.
2. Select **Add node** twice. Select a row in **Data table** to edit that node's properties in the Inspector.
3. Select **Connect**, then choose the source and target nodes. The guide opens the data table so both selections can be made from the keyboard.
4. Select **Save graph**. Reopen the project from the list on the left. Edits autosave to a recoverable draft in the same browser. [Project storage and recovery](PROJECT-STORAGE.md)

You can keep Help open while you work. Its keyboard, settings and analysis sections explain the controls in context.

## Navigation and display

Open **Commands** or press Ctrl+K (Command+K on macOS), then type part of a command or example name. Use the up and down arrow keys to change the selection, Enter to invoke it and Escape to close the palette.

Use **Theme** to select Light, Dark or System. The browser remembers the choice. The canvas and its categorical color palette follow the active theme. The data table provides the same graph editing workflow when WebGL is unavailable.

## Offline examples

- **Two communities** has a bridge between two groups. Find it with the canvas and explore its components.
- **Directed pathways** has a cycle and a sink. Compare incoming and outgoing neighborhoods.
- **Weighted routes** has a one-edge route that costs more than a two-edge route. Compare unweighted hops and weighted distances in Analytics.

All three graphs are synthetic and ship with the application. The workbench shell's onboarding and command strings are defined in the English catalog in `apps/web/src/editor/workbenchStrings.ts`.

The automated browser checks exercise the guided keyboard journey and representative desktop and mobile color pairs against the WCAG 2.2 contrast criteria. [Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
