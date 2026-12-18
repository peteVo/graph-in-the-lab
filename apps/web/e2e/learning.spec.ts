import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("compare validation baselines and inspect held-out Iris records without optional packages", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.route("**/api/ml/packages", (route) =>
    route.fulfill({ json: { torch: null, pyg: null } }),
  );
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Graph ML").click();
  const panel = page.getByRole("region", { name: "Graph learning" });
  await expect(
    panel.getByText(/All three baselines remain available/),
  ).toBeVisible();
  await panel.getByLabel("Dataset").selectOption("iris");
  await button("Compare baselines").click();
  await expect(panel.getByRole("status")).toContainText(
    "89 train · 30 validation · 31 test",
  );
  await expect(panel.getByText(/89 nodes and 304 edges/)).toBeVisible();
  const validation = panel.getByRole("table", { name: "Validation scores" });
  await expect(
    validation.getByRole("row", { name: /Neighbor vote 30 93.3%/ }),
  ).toBeVisible();
  await expect(panel.getByRole("table", { name: "Test scores" })).toHaveCount(
    0,
  );
  const shot = await panel.screenshot({
    path: testInfo.outputPath("baselines.png"),
  });
  await testInfo.attach("baselines", { body: shot, contentType: "image/png" });
  await button("Show test scores").click();
  await panel.getByText("Inspect test predictions").click();
  await expect(
    panel.getByRole("table", { name: "Held-out predictions" }).getByRole("row"),
  ).toHaveCount(32);
  await panel.getByText("Training statistics and source").click();
  await expect(
    panel.getByRole("table", { name: "Feature scaling" }).getByRole("row"),
  ).toHaveCount(5);
  const download = page.waitForEvent("download");
  await button("Download baseline report").click();
  const report = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  expect(report.request).toEqual({
    dataset: "iris",
    protocol: "inductive",
    seed: 7,
  });
  expect(report.graph.attributes.license).toContain("CC BY 4.0");
  expect(report.baselines[2].test.count).toBe(31);
  await panel.getByLabel("Split protocol").selectOption("transductive");
  await expect(button("Use dataset graph")).toHaveCount(0);
  await button("Compare baselines").click();
  await expect(panel.getByText(/150 nodes and 495 edges/)).toBeVisible();
  await expect(validation).toBeVisible();
  await button("Use dataset graph").click();
  await expect(button("Graph ML")).toBeFocused();
  const saved = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/graphs",
  );
  await button("Save graph").click();
  const graph = (await (await saved).json()).graph;
  expect(graph.nodes).toHaveLength(150);
  expect(graph.attributes.protocol).toBe("transductive");
  expect(graph.nodes[0].attributes).toMatchObject({
    sepal_length: 5.1,
    target: "Iris-setosa",
  });
});
