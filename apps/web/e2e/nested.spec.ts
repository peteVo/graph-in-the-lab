import { readFile } from "node:fs/promises";
import type { NestedReport } from "@graph-in-the-lab/contracts";
import { expect, test } from "@playwright/test";

test("separate process variation on each generated graph from differences between networks", async ({
  page,
  request,
}, info) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Experiments").click();
  await button("Nested repetitions").click();
  const nested = page.locator(".nested-experiment");
  await nested.getByLabel("Network family").selectOption("ws");
  await nested.getByLabel("Independent networks").fill("4");
  await nested.getByLabel("Runs per network").fill("3");
  await nested.getByLabel("Random removals").fill("8");
  await nested.getByLabel("Master seed").fill("12");
  await button("Measure variation").click();
  await expect(nested.getByRole("status")).toContainText(
    "4 independent networks · 12 runs",
  );
  await expect(nested.getByRole("row")).toHaveCount(5);
  const pending = page.waitForEvent("download");
  await button("Download variation report").click();
  const report = JSON.parse(
    await readFile(await (await pending).path(), "utf8"),
  ) as NestedReport;
  const reproduced = await request.post("/api/experiments/nested", {
    data: report.design,
  });
  expect(await reproduced.json()).toEqual(report);
  const means = report.networks.map(
    (n) => n.outcomes.reduce((sum, v) => sum + v.endpoint, 0) / 3,
  );
  const grand = means.reduce((a, b) => a + b) / 4;
  expect(report.grand_mean).toBeCloseTo(grand, 12);
  const between =
    means.reduce((s, n) => s + (n - grand) ** 2, 0) / 3 -
    report.within_variance / 3;
  expect(report.between_variance_raw).toBeCloseTo(between, 12);
  await nested.getByText("Outcomes, seeds and graph digests").click();
  await nested.getByText(/Network 1 · Graph seed/).click();
  const hash = report.networks[0].graph_sha256;
  await expect(nested.getByText("SHA-256 · " + hash)).toBeVisible();
  for (const lang of ["de", "vi", "en"]) {
    await page.locator("header.lab-header select").first().selectOption(lang);
    await expect(nested.getByText("SHA-256 · " + hash)).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  await page.screenshot({
    path: info.outputPath("variation.png"),
    fullPage: true,
  });
  await nested.getByLabel("Master seed").fill("13");
  await expect(nested.getByRole("status")).toHaveCount(0);
  await nested.getByLabel("Random removals").fill("20");
  await button("Measure variation").click();
  await expect(nested.getByLabel("Random removals")).toBeFocused();
});
