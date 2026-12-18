import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("train, cancel, compare, save and reopen the selected CPU checkpoint", async ({
  page,
}, testInfo) => {
  test.skip(
    process.env.GRAPH_IN_THE_LAB_TEST_ML !== "1",
    "Runs with the optional CPU ML environment.",
  );
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const panel = page.getByRole("region", { name: "Graph learning" });
  await button("Graph ML").click();
  await button("Neural networks").click();
  await expect(panel.getByLabel("Device")).toHaveValue("cpu");
  await button("Train classifier").click();
  await button("Cancel training").click();
  await expect(panel.getByRole("status")).toHaveText("Training cancelled.");
  await panel
    .getByRole("combobox", { name: "Model", exact: true })
    .selectOption("sage", { timeout: 5000 });
  await button("Train classifier").click();
  await expect(panel.getByRole("status")).toContainText("GraphSAGE completed", {
    timeout: 90000,
  });
  await expect(
    panel.getByRole("img", { name: /Training and validation/ }),
  ).toBeVisible();
  await expect(
    panel
      .getByRole("table", { name: "validation model comparison" })
      .getByRole("row"),
  ).toHaveCount(5);
  await expect(
    panel.getByRole("table", { name: "test confusion matrix" }),
  ).toHaveCount(0);
  const screenshot = await panel.screenshot({
    path: testInfo.outputPath("training.png"),
  });
  await testInfo.attach("training", {
    body: screenshot,
    contentType: "image/png",
  });
  await button("Show test scores").click();
  await expect(
    panel
      .getByRole("table", { name: "test confusion matrix" })
      .getByRole("row"),
  ).toHaveCount(4);
  await panel.getByText("Inspect test predictions").click();
  await expect(
    panel
      .getByRole("table", { name: "Classifier predictions" })
      .getByRole("row"),
  ).toHaveCount(19);
  await panel.getByText("Inspect loss history").click();
  await expect(
    panel.getByRole("table", { name: "Loss history" }).getByRole("row"),
  ).toHaveCount(81);
  const file = page.waitForEvent("download");
  await button("Download checkpoint and scores").click();
  const data = JSON.parse(await readFile(await (await file).path(), "utf8"));
  expect(data.checkpoint["0.lin_l.weight"].shape).toEqual([16, 3]);
  expect(data.history[data.best_epoch - 1].validation).toBe(
    Math.min(
      ...data.history.map((item: { validation: number }) => item.validation),
    ),
  );
  await page.reload();
  await button("Graph ML").click();
  await button("Neural networks").click();
  await expect(panel.getByRole("status")).toContainText("GraphSAGE completed");
  await button("Use prediction graph").click();
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/graphs",
  );
  await button("Save graph").click();
  expect((await (await response).json()).graph.nodes).toEqual(data.graph.nodes);
});
