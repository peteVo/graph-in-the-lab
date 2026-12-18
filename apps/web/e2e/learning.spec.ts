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
  await button("Neural networks").click();
  await expect(panel.getByText(/Neural networks need PyTorch/)).toBeVisible();
  await expect(button("Train classifier")).toHaveCount(0);
  await button("Baselines").click();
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

test("compare embeddings, export full vectors and save a walk projection", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Graph ML").click();
  const panel = page.getByRole("region", { name: "Graph learning" });
  await button("Embeddings").click();
  await panel.getByLabel("Explore q").fill("0.5");
  await button("Compare embeddings").click();
  await expect(panel.getByRole("status")).toContainText("54 nodes");
  await expect(panel.getByRole("img", { name: /by cluster/ })).toHaveCount(2);
  await expect(panel.locator("svg circle")).toHaveCount(108);
  await button("Walk contexts").click();
  await expect(button("Walk contexts")).toHaveAttribute("aria-pressed", "true");
  const shot = await panel.screenshot({
    path: testInfo.outputPath("embeddings.png"),
  });
  await testInfo.attach("embeddings", { body: shot, contentType: "image/png" });
  await panel.getByText("Inspect walk contexts coordinates").click();
  await expect(
    panel
      .getByRole("table", { name: "Projected coordinates" })
      .getByRole("row"),
  ).toHaveCount(55);
  const getFile = async (name: string) => {
    const file = page.waitForEvent("download");
    await button(name).click();
    return readFile(await (await file).path(), "utf8");
  };
  const csv = (await getFile("Download vectors CSV")).trim().split(/\r?\n/);
  const report = JSON.parse(await getFile("Download comparison JSON"));
  expect(report.request.q).toBe(0.5);
  expect(csv).toHaveLength(55);
  expect(csv[0]).toBe(
    "record_id,cluster,pc1,pc2,component_1,component_2,component_3,component_4",
  );
  const first = report.walk.graph.nodes[0];
  const pos = report.walk.graph.positions[first.id];
  expect(csv[1].split(",").slice(1).map(Number)).toEqual([
    first.attributes.cluster,
    pos.x,
    pos.y,
    ...[1, 2, 3, 4].map((i) => first.attributes["component_" + i]),
  ]);
  await panel.getByLabel("Split protocol").selectOption("transductive");
  await expect(panel.getByRole("status")).toHaveCount(0);
  await button("Compare embeddings").click();
  await expect(panel.getByRole("status")).toContainText("90 nodes");
  await expect(button("Spectral")).toHaveAttribute("aria-pressed", "true");
  await button("Walk contexts").click();
  const full = JSON.parse(await getFile("Download comparison JSON"));
  await button("Use walk contexts graph").click();
  await expect(button("Graph ML")).toBeFocused();
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/graphs",
  );
  await button("Save graph").click();
  const saved = (await (await response).json()).graph;
  expect(saved.attributes.embedding).toBe("walk-ppmi-1");
  expect(saved.positions).toEqual(full.walk.graph.positions);
  expect(saved.nodes).toEqual(full.walk.graph.nodes);
});
