import { expect, test } from "@playwright/test";

test("compare matched settings and independent families, change reference and resample endpoints", async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Experiments").click();
  await page.getByLabel("Experiment name").fill("Removal comparison");
  await page.getByLabel("Seed strategy").selectOption("paired");
  await page.getByLabel("Repetitions per cell").fill("4");
  await button("Preview design").click();
  await button("Queue experiment").click();
  await expect(
    page
      .getByRole("region", { name: "Experiment designer" })
      .getByRole("status"),
  ).toContainText("24 of 24 complete", { timeout: 60000 });
  await button("Compare results").click();
  const panel = page.getByRole("region", { name: "Comparative report" });
  await expect(panel).toContainText("intervals can extend beyond 0 and 1");
  const summary = panel.getByRole("table", { name: "Endpoint statistics" });
  const effects = panel.getByRole("table", {
    name: "Differences from reference",
  });
  await expect(summary.getByRole("row")).toHaveCount(7);
  await expect(summary.getByRole("img")).toHaveCount(6);
  await expect(
    effects.getByRole("cell", { name: "Paired", exact: true }),
  ).toHaveCount(1);
  await expect(
    effects.getByRole("cell", { name: "Welch", exact: true }),
  ).toHaveCount(4);
  await expect(panel).toContainText("15 possible pairs");
  await panel.getByLabel("Reference cell").selectOption("3");
  await expect(
    effects.getByRole("row", { name: /Watts–Strogatz · Random.*Paired/ }),
  ).toBeVisible();
  await panel.getByLabel("95% interval").selectOption("1000");
  await expect(panel).toContainText("Bootstrap seed 1");
  await expect(summary.getByRole("row")).toHaveCount(7);
  const shot = await page.screenshot({
    path: testInfo.outputPath("comparison.png"),
    fullPage: true,
  });
  await testInfo.attach("comparison", { body: shot, contentType: "image/png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  await button("Show runs").click();
  await expect(
    page.getByRole("table", { name: "Experiment runs" }).getByRole("row"),
  ).toHaveCount(25);
});

test("compare vaccination counts with one endpoint per repetition", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Experiments").click();
  await page.getByLabel("Template").selectOption("sir");
  await page.getByLabel("Seed strategy").selectOption("paired");
  await page.getByLabel("Nodes per graph").fill("10");
  await page.getByLabel("Vaccinated nodes").fill("0,9");
  await page.getByLabel("Probability per contact").fill("1");
  await page.getByRole("checkbox", { name: "Erdős–Rényi" }).uncheck();
  await page.getByRole("checkbox", { name: "Watts–Strogatz" }).uncheck();
  await page.getByRole("checkbox", { name: "Random" }).uncheck();
  await button("Preview design").click();
  await button("Queue experiment").click();
  await button("Compare results").click();
  const panel = page.getByRole("region", { name: "Comparative report" });
  await expect(
    panel.getByRole("heading", { name: "Fraction ever infectious" }),
  ).toBeVisible();
  const effects = panel.getByRole("table", {
    name: "Differences from reference",
  });
  await expect(
    effects.getByRole("cell", { name: "-0.9", exact: true }),
  ).toBeVisible();
  await expect(
    effects.getByRole("cell", { name: "—", exact: true }),
  ).toHaveCount(5);
  await expect(
    panel.getByRole("img", { name: /order, 0.1, 0.1/ }),
  ).toBeVisible();
});
