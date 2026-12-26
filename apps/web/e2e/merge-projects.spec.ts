import { expect, test } from "@playwright/test";

test("previews a saved revision merge and opens the result as a separate draft", async ({
  page,
}) => {
  await page.goto("/");

  await page.getByRole("button", { name: "New graph" }).click();
  await page.getByLabel("Graph name", { exact: true }).fill("Merge base");
  await page.getByLabel("Graph name", { exact: true }).press("Enter");
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await page.getByRole("button", { name: "Save graph", exact: true }).click();

  await page.getByRole("button", { name: "New graph" }).click();
  await page.getByLabel("Graph name", { exact: true }).fill("Merge source");
  await page.getByLabel("Graph name", { exact: true }).press("Enter");
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await page.getByRole("button", { name: "Save graph", exact: true }).click();

  await page
    .getByRole("navigation", { name: "Saved graphs" })
    .getByRole("button", { name: "Merge base" })
    .click();
  await page.getByRole("button", { name: "Project", exact: true }).click();
  const merge = page.locator(".merge-projects");
  await merge.locator("summary").click();
  await merge
    .getByLabel("Saved project")
    .selectOption({ label: "Merge source" });
  await merge.getByRole("button", { name: "Preview merge" }).click();
  await expect(merge).toContainText("1", { timeout: 30000 });
  await expect(merge).toContainText("Exact nodes kept once");
  await expect(merge).toContainText("Incoming nodes added");
  const logDownload = page.waitForEvent("download");
  await merge
    .getByRole("button", { name: "Download transformation log" })
    .click();
  expect((await logDownload).suggestedFilename()).toBe("graph-merge-log.json");
  await merge.getByRole("button", { name: "Create separate draft" }).click();
  await expect(page.getByRole("heading", { name: "Merge base" })).toBeVisible();
  const savedDraft = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/graphs",
  );
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  const graph = (await savedDraft).postDataJSON() as { nodes: unknown[] };
  // The shared label "Node 1" belongs to two distinct stable IDs.
  expect(graph.nodes).toHaveLength(3);
});
