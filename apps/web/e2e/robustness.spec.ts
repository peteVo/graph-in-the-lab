import { expect, test } from "@playwright/test";

test("remove and restore a bridge, inspect the curve and distinguish denominators", async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page.getByRole("button", { name: "Simulate", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Model", exact: true })
    .selectOption("robustness");
  const panel = page.getByRole("region", { name: "Robustness", exact: true });
  await panel
    .getByRole("combobox", { name: "Remove", exact: true })
    .selectOption("edge");
  await panel.getByLabel("Removal order").selectOption("betweenness");
  await panel.getByLabel("Ranking").selectOption("adaptive");
  await panel.getByLabel("Recovery").selectOption("reverse");
  await panel.getByLabel("Removals").fill("3");
  const run = panel.getByRole("button", { name: "Run simulation" });
  await run.click();
  await expect(panel.getByRole("status")).toHaveText(
    "completed · 6 of 6 transitions",
    { timeout: 20000 },
  );
  const slider = panel.getByRole("slider");
  await expect(slider).toHaveAttribute("max", "6");
  await slider.press("ArrowRight");
  const report = page.getByLabel("Robustness metrics");
  await expect(report).toContainText("Components2");
  await expect(report).toContainText("Largest component4");
  await expect(
    page.getByRole("table", { name: "Removed elements" }),
  ).toContainText("maple-cedar");
  await expect(page.getByText("10 edges", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("img", { name: /Percolation curve at step 1, 0.5/ }),
  ).toBeVisible();
  await page
    .getByLabel("Measure", { exact: false })
    .selectOption("efficiency_original");
  await page.setViewportSize({ width: 1366, height: 930 });
  const screen = await page.screenshot({
    path: testInfo.outputPath("bridge.png"),
    fullPage: true,
  });
  await testInfo.attach("bridge", { body: screen, contentType: "image/png" });
  await slider.press("End");
  await expect(report).toContainText("ConnectedYes");
  await expect(page.getByText("11 edges", { exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "Back to setup" }).click();
  await panel.getByLabel("Removal order").selectOption("degree");
  await panel.getByLabel("Removals").fill("1");
  await run.click();
  await expect(panel.getByRole("status")).toHaveText(
    "completed · 1 of 1 transitions",
    { timeout: 20000 },
  );
  await expect(slider).toHaveAttribute("max", "1");
  await slider.press("End");
  await expect(page.getByText("7 nodes", { exact: true })).toBeVisible();
  const denominators = page.getByRole("table", {
    name: "Original and remaining denominators",
  });
  await expect(
    denominators.getByRole("row", { name: /Original/ }),
  ).toContainText("0.5");
  await expect(
    denominators.getByRole("row", { name: /Remaining/ }),
  ).toContainText("0.571");
  await panel.getByRole("button", { name: "Close simulation" }).click();
  await expect(page.getByText("8 nodes", { exact: true })).toBeVisible();
});
