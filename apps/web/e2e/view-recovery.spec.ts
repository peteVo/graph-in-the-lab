import { expect, test } from "@playwright/test";
import type { GraphRevision } from "@graph-in-the-lab/contracts";

const fixture = {
  name: "Landmark fixture",
  nodes: [
    { id: "gate", label: "Gate" },
    { id: "dock", label: "Dock" },
  ],
  positions: { gate: { x: 81, y: -43 }, dock: { x: 9, y: 2 } },
  edges: [{ id: "bridge", source: "gate", target: "dock" }],
};

test("a conflicting autosave can be compared after reload and kept separately", async ({
  page,
  request,
}, info) => {
  const source = { ...fixture, name: "Divergent draft" };
  const graph = (await (
    await request.post("/api/graphs", { data: source })
  ).json()) as GraphRevision;
  const path = "/api/graphs/" + graph.id;
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page
    .getByRole("navigation", { name: "Saved graphs" })
    .getByRole("button", { name: /Divergent draft/ })
    .click();
  await button("Add node").click();
  await expect(page.getByText(/Draft autosaved/)).toBeVisible();
  expect(
    (
      await request.put(path, {
        data: {
          expected_revision: 1,
          graph: { ...source, name: "Newer remote version" },
        },
      })
    ).ok(),
  ).toBe(true);
  await button("Save graph").click();
  const conflict = page.getByRole("region", {
    name: "A newer revision exists",
  });
  await expect(conflict).toContainText("Saved revision 2");
  await page.reload();
  await expect(conflict).toContainText("Your draft from revision 1");
  await conflict.getByText("Compare saved revision to draft").click();
  await expect(
    conflict.getByRole("heading", { name: "Nodes added (1)" }),
  ).toBeVisible();
  await conflict.getByText("Linked snapshots").click();
  await expect(conflict.locator(".linked-graph")).toHaveCount(2);
  await conflict.screenshot({ path: info.outputPath("conflict.png") });
  page.once("dialog", (dialog) => void dialog.dismiss());
  await button("Open latest revision").click();
  await expect(conflict).toBeVisible();
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/graphs",
  );
  await button("Keep both as separate projects").click();
  const copy = (await (await saved).json()) as GraphRevision;
  expect(copy.id).not.toBe(graph.id);
  expect(copy.graph.name).toBe("Copy of Divergent draft");
  expect(copy.graph.nodes).toHaveLength(3);
  const original = (await (await request.get(path)).json()) as GraphRevision;
  expect(original.revision).toBe(2);
  expect(original.graph.name).toBe("Newer remote version");
  expect(original.graph.nodes).toHaveLength(2);
  await expect(conflict).toHaveCount(0);
});

test("bookmark and pin a landmark, restore a table after playback and flag missing IDs", async ({
  page,
  request,
}, info) => {
  const source = (await (
    await request.post("/api/graphs", { data: fixture })
  ).json()) as GraphRevision;
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page
    .getByRole("navigation", { name: "Saved graphs" })
    .getByRole("button", { name: /Landmark fixture/ })
    .click();
  await button("Data table").click();
  const gate = page
    .getByRole("table", { name: "Nodes" })
    .getByRole("button", { name: "Gate" });
  await gate.click();
  await button("Algorithms").click();
  await expect(button("Canvas")).toHaveAttribute("aria-pressed", "true");
  await button("Return to previous graph view").click();
  await expect(gate).toHaveAttribute("aria-pressed", "true");
  await button("Project").click();
  await page.getByText("Bookmarks and landmarks", { exact: true }).click();
  await button("Pin gate").click();
  await button("Bookmark gate").click();
  await page.getByLabel("Selection note").fill("Revisit this crossing.");
  await page.getByLabel("View name").fill("Pinned crossing");
  await button("Save current view").click();
  await expect(page.getByText("View saved.")).toBeVisible();
  await page.reload();
  await page
    .getByRole("navigation", { name: "Saved graphs" })
    .getByRole("button", { name: /Landmark fixture/ })
    .click();
  await button("Project").click();
  await page.getByLabel("Saved views").selectOption("Pinned crossing");
  await button("Apply view").click();
  await expect(page.getByText("Revisit this crossing.")).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Nodes" }).getByRole("row"),
  ).toHaveCount(2);
  await page.getByLabel("Layout method").selectOption("grid");
  await button("Apply layout").click();
  await expect(page.getByText(/Unsaved edits/)).toBeVisible();
  await button("Save graph").click();
  await expect(page.getByText("Revision 2", { exact: true })).toBeVisible();
  const saved = (await (
    await request.get("/api/graphs/" + source.id)
  ).json()) as GraphRevision;
  expect(saved.graph.positions.gate).toEqual(fixture.positions.gate);
  expect(saved.graph.positions.dock).not.toEqual(fixture.positions.dock);
  await button("Explore").click();
  await gate.click();
  await button("Delete node").click();
  await expect(page.getByText(/Missing IDs gate/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: info.outputPath("missing.png"),
    fullPage: true,
  });
  await button("Undo").click();
  await expect(page.getByText(/Missing IDs gate/)).toHaveCount(0);
  await button("Clear bookmark").click();
  await expect(
    page.getByRole("table", { name: "Nodes" }).getByRole("row"),
  ).toHaveCount(3);
});

test("inspect removed loops and distance aggregation by source ID", async ({
  page,
  request,
}) => {
  const name = "Parallel routes";
  const saved = await request.post("/api/graphs", {
    data: {
      ...fixture,
      name,
      settings: { multigraph: true, weighted: true, allow_self_loops: true },
      edges: [
        { id: "long", source: "gate", target: "dock", weight: 9 },
        { id: "short", source: "dock", target: "gate", weight: 2 },
        { id: "turn", source: "gate", target: "gate", weight: 1 },
      ],
    },
  });
  expect(saved.ok()).toBe(true);
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Saved graphs" })
    .getByRole("button", { name: /Parallel routes/ })
    .click();
  await page.getByRole("button", { name: "Analytics", exact: true }).click();
  await page.getByLabel("Path lengths").selectOption("distance");
  await page.getByRole("button", { name: "Analyze graph" }).click();
  const log = page.locator(".projection-log");
  await log.locator("summary").click();
  await expect(log).toContainText("Removed loop · turn");
  await expect(log).toContainText(
    "long (dock – gate · 9), short (dock – gate · 2) ⇒ 2",
  );
  const download = page.waitForEvent("download");
  await log.getByRole("button").click();
  expect((await download).suggestedFilename()).toBe("projection.json");
});
