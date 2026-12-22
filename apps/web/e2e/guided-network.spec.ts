import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("measure and export the Vermont county network offline", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.goto("/");
  await page.getByText("Examples", { exact: true }).click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Vermont counties").click();
  await button("Analytics").click();
  await button("Analyze graph").click();
  const summary = page.getByRole("region", { name: "Network summary" });
  await expect(summary).toContainText("182 of 182");
  await expect(summary).toContainText("Diameter4");
  await page.screenshot({
    path: testInfo.outputPath("counties.png"),
    fullPage: true,
  });
  const artifact = page.waitForEvent("download");
  await button("Download analysis JSON").click();
  const { graph, analytics } = JSON.parse(
    await readFile(await (await artifact).path(), "utf8"),
  );
  expect(graph.nodes).toHaveLength(14);
  expect(graph.edges).toHaveLength(27);
  expect(graph.attributes.source_hash).toBe(
    "912ca408163016864fe64aaf667b53ad03a19ce4acbc586d3ac508395bdac980",
  );
  expect(analytics.paths.diameter).toBe(4);
  expect(analytics.paths.mean).toBeCloseTo(402 / 182, 10);
  expect(analytics.density).toBeCloseTo(27 / 91, 10);
  await button("Explore").click();
  await page.getByLabel("Search nodes").fill("Orange");
  await page.getByLabel("Graph scope").selectOption("visible");
  await expect(button("Download analysis JSON")).toHaveCount(0);
});
