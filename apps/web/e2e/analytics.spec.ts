import { expect, test } from "@playwright/test";

test("analyze weighted paths, render degree counts, and rerun on visible nodes", async ({
  page,
  request,
}, testInfo) => {
  const saved = await request.post("/api/graphs", {
    data: {
      name: "Weighted analytics fixture",
      settings: { weighted: true, weight_unit: "km" },
      nodes: [
        { id: "a", label: "Included A" },
        { id: "b", label: "Included B" },
        { id: "c" },
        { id: "isolate" },
      ],
      edges: [
        { id: "ab", source: "a", target: "b", weight: 0.1 },
        { id: "bc", source: "b", target: "c", weight: 0.2 },
        { id: "ac", source: "a", target: "c", weight: 0.3 },
      ],
    },
  });
  expect(saved.ok()).toBe(true);
  const { id } = (await saved.json()) as { id: string };
  try {
    await page.goto("/");
    await page
      .getByRole("navigation", { name: "Saved graphs" })
      .getByRole("button", { name: /Weighted analytics fixture/ })
      .click();
    await page.getByRole("button", { name: "Analytics", exact: true }).click();
    await page.getByLabel("Path lengths").selectOption("distance");
    await page.getByRole("button", { name: "Analyze graph" }).click();
    const summary = page.getByRole("region", { name: "Network summary" });
    await expect(summary).toContainText("6 of 12");
    await expect(summary).toContainText("Distance unit is km");
    await expect(summary).toContainText("DiameterUnavailable");
    const plot = page.getByRole("list", { name: "Node counts by degree" });
    await expect(
      plot.getByRole("listitem", { name: "Degree 2, 3 nodes" }),
    ).toBeVisible();
    await expect(
      plot.getByRole("listitem", { name: "Degree 0, 1 nodes" }),
    ).toBeVisible();
    const table = page.getByRole("table", { name: "Node metrics" });
    const center = table.getByRole("row", { name: /Included B/ });
    await expect(
      center.getByRole("cell", { name: "0.166667", exact: true }),
    ).toHaveCount(1);
    await page.getByLabel("Sort by").selectOption("betweenness");
    await expect(table.getByRole("row").nth(1)).toContainText("Included B");

    const image = await page.screenshot({
      path: testInfo.outputPath("graph-analytics.png"),
      fullPage: true,
    });
    await testInfo.attach("graph-analytics", {
      body: image,
      contentType: "image/png",
    });
    await page.getByRole("button", { name: "Explore", exact: true }).click();
    await page.getByLabel("Search nodes").fill("Included");
    await page.getByLabel("Graph scope").selectOption("visible");
    await expect(
      page.getByText("Run the analysis again to update these results."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Analyze graph" }).click();
    await expect(summary).toContainText("2 of 2");
    await expect(summary).toContainText("2 nodes, 1 distinct edge");
    await expect(table.getByRole("row")).toHaveCount(3);
  } finally {
    await request.delete(`/api/graphs/${id}`, {
      params: { expected_revision: 1 },
    });
  }
});
