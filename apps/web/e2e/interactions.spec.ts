import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("filter associations, inspect communities and export an annotated neighborhood", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 940 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Biology").click();
  await button("Preview example").click();
  await button("Explore interactions").click();
  const panel = page.getByRole("region", { name: "Interaction analysis" });
  await panel.getByLabel("Minimum confidence").fill("0.70");
  await button("Analyze interactions").click();
  await expect(panel.getByRole("status")).toContainText(
    "8 records · 10 observations · 2 communities",
  );
  await expect(
    panel.getByRole("table", { name: "Hub ranking" }).getByRole("row"),
  ).toHaveCount(9);
  await panel.getByText("Teaching example of enrichment").click();
  await expect(panel.getByRole("cell", { name: "0.05714" })).toHaveCount(2);
  const shot = await page.screenshot({
    fullPage: true,
    path: testInfo.outputPath("interactions.png"),
  });
  await testInfo.attach("interactions", {
    body: shot,
    contentType: "image/png",
  });
  const download = async (name: string) => {
    const started = page.waitForEvent("download");
    await button(name).click();
    return readFile(await (await started).path(), "utf8");
  };
  const report = JSON.parse(await download("Analysis JSON"));
  expect(report.enrichment[0].adjusted_p).toBeCloseTo(4 / 70, 12);
  expect(report.filters.minimum).toBe(0.7);
  expect((await download("Membership CSV")).split("\r\n")[1]).toBe(
    "demo.0,1,3,,1,1",
  );
  const search = panel.getByLabel("Find a record");
  await search.fill("unknown");
  await expect(panel.getByText(/No matching records/)).toBeVisible();
  await expect(button("Use filtered graph")).toHaveCount(0);
  await search.fill("bir");
  await panel.getByLabel("Neighborhood center").selectOption("demo.1");
  await button("Analyze interactions").click();
  await expect(panel.getByRole("status")).toContainText(
    "3 records · 3 observations",
  );
  const graph = JSON.parse(await download("Graph JSON"));
  expect(graph.nodes).toHaveLength(3);
  expect(graph.attributes.source_digest).toBe(
    report.graph.attributes.source_digest,
  );
  expect(JSON.parse(graph.attributes.interaction_filters).focus).toBe("demo.1");
  await button("Use filtered graph").click();
  const name = page.getByRole("textbox", { name: "Graph name" });
  await name.fill("Birch neighborhood");
  await name.press("Enter");
  await button("Save graph").click();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
  await page.reload();
  await button("Birch neighborhood Rev 1").click();
  await expect(
    page.getByRole("heading", { name: "Birch neighborhood" }),
  ).toBeVisible();
  await button("Biology").click();
  await button("Explore current graph").click();
  await button("Analyze interactions").click();
  await expect(panel.getByRole("status")).toContainText(
    "3 records · 3 observations",
  );
  await expect(panel.getByText(/Enrichment unavailable/)).toBeVisible();
});

test("exclude genetic observations, filter evidence and restore the source preview", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Biology").click();
  await page.getByLabel("Database").selectOption("biogrid");
  await button("Preview example").click();
  await button("Explore interactions").click();
  const panel = page.getByRole("region", { name: "Interaction analysis" });
  await expect(panel.getByLabel("Minimum confidence")).toHaveCount(0);
  await panel
    .getByRole("combobox", { name: "Evidence", exact: true })
    .selectOption("database");
  await button("Analyze interactions").click();
  await expect(panel.getByRole("status")).toContainText("4 observations");
  await expect(panel.getByText(/Excluded 1/)).toBeVisible();
  await button("Back to sources").click();
  await expect(button("Explore interactions")).toBeFocused();
  await expect(
    page.getByRole("region", { name: "Biology sources" }).getByRole("status"),
  ).toContainText("11 edges");
});
