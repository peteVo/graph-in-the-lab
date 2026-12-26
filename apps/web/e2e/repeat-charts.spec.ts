import { expect, test } from "@playwright/test";

test("show paired changes, convergence and a practical threshold for a complete report", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Experiments").click();
  await page.getByLabel("Experiment name").fill("Repeated charts");
  await page.getByLabel("Seed strategy").selectOption("paired");
  await page.getByLabel("Repetitions per cell").fill("4");
  await button("Preview design").click();
  await button("Queue experiment").click();
  const designer = page.getByRole("region", { name: "Experiment designer" });
  await expect(designer.getByRole("status")).toContainText("complete", {
    timeout: 60000,
  });
  await button("Compare results").click();
  const report = page.getByRole("region", { name: "Comparative report" });
  await expect(
    report.getByRole("heading", { name: "Repeated experiment views" }),
  ).toBeVisible();
  await expect(
    report.getByRole("heading", { name: "Convergence by cell" }),
  ).toBeVisible();
  await expect(
    report.getByRole("heading", { name: "Practical threshold" }),
  ).toBeVisible();
  await expect(
    report.getByRole("table", {
      name: "Compare the threshold with the existing confidence interval",
    }),
  ).toBeVisible();
  await report.getByLabel("Practical threshold").fill("0.08");
  const cell = report.locator("details.repeat-cell").first();
  await cell.locator(":scope > summary").click();
  await expect(cell.getByRole("img")).toBeVisible();
  await cell.getByText("All repetition values and running summaries").click();
  await expect(cell.getByRole("table")).toBeVisible();
  const paired = report.locator("details.matched-differences").first();
  await paired.locator("summary").click();
  await expect(
    paired.getByRole("img", {
      name: "Difference by repetition with mean change",
    }),
  ).toBeVisible();
  await expect(
    paired.getByRole("table", { name: "Matched repetition differences" }),
  ).toBeVisible();
  await paired.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("paired.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
});
