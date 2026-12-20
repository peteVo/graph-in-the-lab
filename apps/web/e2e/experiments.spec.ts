import { expect, test } from "@playwright/test";

test("preview three families, resume after reload, replay and reproduce all endpoints", async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1366, height: 990 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Experiments").click();
  const panel = page.getByRole("region", { name: "Experiment designer" });
  await panel.getByLabel("Experiment name").fill("Three family trial");
  await panel.getByLabel("Nodes removed").fill("1:4:1");
  await button("Preview design").click();
  await expect(panel.getByRole("alert")).toContainText("32 runs");
  await panel.getByLabel("Nodes removed").fill("2:4:2");
  await button("Preview design").click();
  const table = panel.getByRole("table", { name: "Experiment runs" });
  await expect(table.getByRole("row")).toHaveCount(25);
  for (const family of ["Erdős–Rényi", "Watts–Strogatz", "Barabási–Albert"])
    await expect(table.getByRole("rowheader", { name: family })).toHaveCount(8);
  await button("Edit design").click();
  await expect(panel.getByLabel("Nodes removed")).toHaveValue("2:4:2");
  await panel.getByLabel("Nodes removed").fill("4");
  await button("Preview design").click();
  await panel.getByLabel("Start paused").check();
  await button("Queue experiment").click();
  await expect(table.getByText("paused", { exact: true })).toHaveCount(12);
  await page.reload();
  await button("Experiments").click();
  await page
    .getByRole("button", { name: /Three family trial.*Paused/ })
    .click();
  await button("Resume batch").click();
  const status = panel.getByRole("status");
  await expect(status).toContainText("12 of 12 complete", { timeout: 30000 });
  const screenshot = await page.screenshot({
    fullPage: true,
    path: testInfo.outputPath("experiment.png"),
  });
  await testInfo.attach("experiment", {
    body: screenshot,
    contentType: "image/png",
  });
  await button("Replay run 1").click();
  const slider = page.getByRole("slider", { name: "Simulation timeline" });
  await expect(slider).toHaveAttribute("max", "4");
  await slider.press("End");
  await expect(page.getByText("16 nodes", { exact: true })).toBeVisible();
  await button("Back to experiment").click();
  await panel.getByText("Plan and reproducibility").click();
  const hashes = panel.getByText(/output SHA-256/);
  await expect(hashes).toHaveCount(12);
  const outputs = await hashes.allTextContents();
  const rerun = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/experiments") && r.request().method() === "POST",
  );
  await button("Rerun plan").click();
  expect((await rerun).status()).toBe(201);
  await expect(
    page.getByRole("button", { name: /Three family trial/ }),
  ).toHaveCount(2);
  await expect(status).toContainText("12 of 12 complete", { timeout: 30000 });
  await expect(hashes).toHaveText(outputs);
  await button("Close experiments").click();
  await expect(button("Experiments")).toBeFocused();
  await expect(page.getByText("8 nodes", { exact: true })).toBeVisible();
});

test("sample paired classroom settings, cancel unfinished work and keep partial records", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Experiments", exact: true }).click();
  const panel = page.getByRole("region", { name: "Experiment designer" });
  await panel.getByLabel("Template").selectOption("sir");
  await panel.getByLabel("Seed strategy").selectOption("paired");
  await panel.getByLabel("Vaccinated nodes").fill("1,2");
  await panel.getByLabel("Probability per contact").fill("0:0.4:0.2");
  await panel.getByLabel("Sweep").selectOption("sample");
  await panel.getByLabel("Cells to sample").fill("4");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  const screenshot = await page.screenshot({
    fullPage: true,
    path: testInfo.outputPath("design.png"),
  });
  await testInfo.attach("design", {
    body: screenshot,
    contentType: "image/png",
  });
  await panel.getByRole("button", { name: "Preview design" }).click();
  await expect(panel).toContainText("4 cells × 2 repetitions · paired");
  await panel.getByLabel("Start paused").check();
  await panel.getByRole("button", { name: "Queue experiment" }).click();
  await panel.getByRole("button", { name: "Cancel unfinished" }).click();
  await expect(panel.getByRole("cell", { name: "cancelled" })).toHaveCount(8);
  await expect(panel.getByRole("cell", { name: "—", exact: true })).toHaveCount(
    8,
  );
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
});
