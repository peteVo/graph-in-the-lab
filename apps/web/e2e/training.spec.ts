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

test("rank missing links and compare predictions for whole unseen graphs", async ({
  page,
}, testInfo) => {
  test.skip(
    process.env.GRAPH_IN_THE_LAB_TEST_ML !== "1",
    "Runs with the optional CPU ML environment.",
  );
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const panel = page.getByRole("region", { name: "Graph learning" });
  const task = panel.getByRole("combobox", { name: "Prediction task" });
  const table = (name: string) => panel.getByRole("table", { name });
  const download = async () => {
    const file = page.waitForEvent("download");
    await button("Download checkpoint and scores").click();
    return JSON.parse(await readFile(await (await file).path(), "utf8"));
  };
  await button("Graph ML").click();
  await button("Neural networks").click();
  await task.selectOption("autoencoder");
  await button("Train autoencoder").click();
  await expect(panel.getByRole("status")).toContainText(
    "Link reconstruction completed",
    { timeout: 75000 },
  );
  await expect(table("Link ranking").getByRole("row")).toHaveCount(4);
  await expect(table("Ranked pairs").getByRole("row")).toHaveCount(139);
  const linkShot = await panel.screenshot({
    path: testInfo.outputPath("links.png"),
  });
  await testInfo.attach("links", { body: linkShot, contentType: "image/png" });
  await button("Show test scores").click();
  const links = await download();
  expect(links.result.graph.edges).toHaveLength(325);
  expect(links.result.test.candidates).toHaveLength(138);
  expect(links.result.graph.nodes[0].attributes.latent_8).toEqual(
    expect.any(Number),
  );
  await task.selectOption("graph_classifier");
  await button("Train classifier").click();
  await expect(panel.getByRole("status")).toContainText(
    "Graph classification completed",
    { timeout: 75000 },
  );
  await expect(
    table("Graph classification scores").getByRole("row", {
      name: /Max degree 100.0%/,
    }),
  ).toBeVisible();
  const choices = table("Graph predictions").getByRole("button");
  await expect(choices).toHaveCount(12);
  await choices.nth(1).click();
  const report = await download();
  const selected = report.result.validation.predictions[1].graph;
  await expect(choices.nth(1)).toHaveAttribute("aria-pressed", "true");
  const graphShot = await panel.screenshot({
    path: testInfo.outputPath("graphs.png"),
  });
  await testInfo.attach("graphs", {
    body: graphShot,
    contentType: "image/png",
  });
  await button("Use selected graph").click();
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/graphs",
  );
  await button("Save graph").click();
  expect((await (await response).json()).graph).toEqual(selected);
});
