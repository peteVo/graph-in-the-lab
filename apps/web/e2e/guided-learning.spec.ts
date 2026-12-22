import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";

const openBaselines = async (page: Page) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Graph ML").click();
  await button("Baselines").click();
  return {
    button,
    panel: page.getByRole("region", { name: "Graph learning" }),
  };
};

const downloadReport = async (
  page: Page,
  button: (name: string) => Locator,
) => {
  const download = page.waitForEvent("download");
  await button("Download baseline report").click();
  return JSON.parse(await readFile(await (await download).path(), "utf8"));
};

test("guided Iris activity reveals full-sample petal lengths on demand and exports its report", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  const { button, panel } = await openBaselines(page);
  await panel.getByLabel("Dataset").selectOption("iris");
  await button("Compare baselines").click();
  await expect(panel.getByRole("status")).toContainText(
    "89 train · 30 validation · 31 test",
  );
  await expect(
    panel.getByText("Describe Iris petal lengths", { exact: true }),
  ).toHaveCount(0);
  await button("Show test scores").click();
  await panel.getByText("Describe Iris petal lengths", { exact: true }).click();
  const summary = panel.getByRole("table", {
    name: "Iris petal length summaries in centimeters",
  });
  await expect(
    summary.getByRole("row", { name: /Iris-setosa 50 1.462 1.0 1.9/ }),
  ).toBeVisible();
  await expect(
    summary.getByRole("row", { name: /Iris-versicolor 50 4.260 3.0 5.1/ }),
  ).toBeVisible();
  await expect(
    summary.getByRole("row", { name: /Iris-virginica 50 5.552 4.5 6.9/ }),
  ).toBeVisible();
  const image = await panel.screenshot({
    path: testInfo.outputPath("iris-guided.png"),
  });
  await testInfo.attach("Iris guided summary", {
    body: image,
    contentType: "image/png",
  });
  const report = await downloadReport(page, button);
  expect(report.request).toEqual({
    dataset: "iris",
    protocol: "inductive",
    seed: 7,
  });
  expect(report.graph.attributes.source_hash).toBe(
    "36f668d1cbc29a8c2c1128c5d2f0d400fa04ed4dc62d12246f44ce9360360cc0",
  );
  expect(report.graph.nodes).toHaveLength(150);
  expect(report.graph.attributes.license).toContain("CC BY 4.0");
});

test("guided Wine activity exports the held-out baseline comparison", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  const { button, panel } = await openBaselines(page);
  await panel.getByLabel("Dataset").selectOption("wine");
  await button("Compare baselines").click();
  await expect(panel.getByRole("status")).toContainText(
    "105 train · 34 validation · 39 test",
  );
  const validation = panel.getByRole("table", { name: "Validation scores" });
  await expect(
    validation.getByRole("row", { name: /Training majority 34 41.2% 0.194/ }),
  ).toBeVisible();
  await expect(
    validation.getByRole("row", { name: /Nearest centroid 34 94.1% 0.943/ }),
  ).toBeVisible();
  await expect(
    validation.getByRole("row", { name: /Neighbor vote 34 97.1% 0.970/ }),
  ).toBeVisible();
  await button("Show test scores").click();
  const report = await downloadReport(page, button);
  expect(report.request).toEqual({
    dataset: "wine",
    protocol: "inductive",
    seed: 7,
  });
  expect(report.graph.attributes.source_hash).toBe(
    "6be6b1203f3d51df0b553a70e57b8a723cd405683958204f96d23d7cd6aea659",
  );
  expect(report.counts).toEqual({ train: 105, validation: 34, test: 39 });
  expect(
    report.baselines.find(
      (item: { method: string }) => item.method === "neighbor_vote",
    ).test,
  ).toMatchObject({
    count: 39,
    accuracy: 1,
    macro_f1: 1,
    confusion: [
      [13, 0, 0],
      [0, 15, 0],
      [0, 0, 11],
    ],
  });
  expect(Object.keys(report.baselines[0].predictions)).toHaveLength(73);
});
