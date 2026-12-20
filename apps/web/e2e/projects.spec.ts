import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("recover edits, save a named view, and transfer a project bundle and backup", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  const projectName = `Persistence study ${testInfo.repeatEachIndex + 1}`;
  await page.getByRole("button", { name: "New graph" }).click();
  const graphName = page.getByLabel("Graph name", { exact: true });
  await graphName.fill(projectName);
  await graphName.press("Enter");
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await expect(page.getByText(/Draft autosaved/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Recovered draft/)).toBeVisible();
  await expect(page.getByRole("heading", { name: projectName })).toBeVisible();
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Data table" }).click();
  await page.getByRole("button", { name: "Explore", exact: true }).click();
  await page.getByLabel("Search nodes").fill("persistent filter");
  await page.getByRole("button", { name: "Project", exact: true }).click();
  await page
    .getByLabel("Project description")
    .fill("A local study retained across sessions.");
  await page.getByRole("button", { name: "Save description" }).click();
  await expect(page.getByText("Description saved.")).toBeVisible();
  await page.getByLabel("View name").fill("Filtered table");
  await page.getByRole("button", { name: "Save current view" }).click();
  await expect(page.getByText("View saved.")).toBeVisible();
  await page.reload();
  const library = page.getByRole("navigation", { name: "Saved graphs" });
  await library.getByRole("button", { name: projectName }).click();
  await page.getByRole("button", { name: "Project", exact: true }).click();
  await expect(page.getByLabel("Project description")).toHaveValue(
    "A local study retained across sessions.",
  );
  await page.getByLabel("Saved views").selectOption("Filtered table");
  for (const [width, height] of [
    [1280, 900],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const screenshot = await page.screenshot({
      path: testInfo.outputPath(`project-settings-${width}.png`),
      fullPage: true,
    });
    await testInfo.attach(`project-settings-${width}`, {
      body: screenshot,
      contentType: "image/png",
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Apply view" }).click();
  await expect(
    page.getByRole("button", { name: "Data table" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Search nodes")).toHaveValue(
    "persistent filter",
  );

  await page.getByRole("button", { name: "Project", exact: true }).click();
  const bundleResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith("/bundle"),
  );
  const bundleDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export saved project" }).click();
  const bundle = await bundleDownload;
  const file = testInfo.outputPath(bundle.suggestedFilename());
  await bundle.saveAs(file);
  const contents = await readFile(file, "utf8");
  expect(contents).toBe(await (await bundleResponse).text());
  const exported = JSON.parse(contents) as {
    revisions: { graph: { nodes: unknown[] } }[];
    views: { name: string }[];
  };
  expect(exported.revisions[0].graph.nodes).toHaveLength(1);
  expect(exported.views[0].name).toBe("Filtered table");

  await page.getByText("Import and backup", { exact: true }).click();
  await page.getByLabel("Import project bundle").setInputFiles(file);
  await expect(library.getByRole("button", { name: projectName })).toHaveCount(
    2,
  );
  const backupDownload = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download library backup" }).click();
  const backup = await backupDownload;
  expect(backup.suggestedFilename()).toBe("graph-in-the-lab-backup.sqlite3");
  expect((await readFile(await backup.path())).subarray(0, 16).toString()).toBe(
    "SQLite format 3\0",
  );
});
