import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the separate site demonstrates a bridge and explains release status without external requests", async ({
  page,
}, info) => {
  test.skip(
    Boolean(process.env.GRAPH_IN_THE_LAB_PACKAGE_TEST_PORT),
    "The standalone site is never part of a desktop installation.",
  );
  const origin = "http://127.0.0.1:5175";
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== origin)
      unexpected.push(request.url());
  });
  page.on("pageerror", (error) => unexpected.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") unexpected.push(message.text());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin);
  await expect(page.locator(".brand img")).toHaveJSProperty("complete", true);
  expect(
    await page
      .locator(".brand img")
      .evaluate((image) => (image as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0);
  await expect(page.locator("#nodes circle")).toHaveCount(8);
  await expect(page.locator("#edges line")).toHaveCount(11);
  const toggle = page.getByRole("button", { name: "Remove the bridge" });
  await toggle.press("Enter");
  await expect(page.locator("#maple-cedar")).toHaveCSS("opacity", "0");
  await expect(page.locator("figcaption")).toContainText(
    "8 nodes · 10 edges · 2 components",
  );
  await page.getByRole("button", { name: "Restore the bridge" }).press("Space");
  await expect(page.locator("figcaption")).toContainText(
    "8 nodes · 11 edges · 1 component",
  );
  await page.getByRole("link", { name: "Tutorials" }).press("Enter");
  await page
    .getByText("Reproduce a network experiment", { exact: true })
    .press("Enter");
  await expect(page.getByText(/Check for 12 runs/)).toBeVisible();
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 840 });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: info.outputPath("site-" + width + ".png"),
      fullPage: true,
    });
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      axe.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
  for (const name of ["Downloads", "Privacy"]) {
    await page.getByRole("link", { name, exact: true }).press("Enter");
    await expect(page.locator("#" + name.toLowerCase())).toBeInViewport();
  }
  await expect(page.locator("#downloads")).toContainText(
    "No public build is available",
  );
  expect(unexpected).toEqual([]);
});

test("replay the bridge tutorial against the workbench analytics service", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Analytics").click();
  async function check(edges: number, components: number) {
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/api/analytics/preview"),
    );
    await button("Analyze graph").click();
    const result = await response;
    expect(result.ok()).toBe(true);
    expect(result.request().postDataJSON().graph.edges).toHaveLength(edges);
    expect((await result.json()).components).toHaveLength(components);
    await expect(
      page.locator("#component-summary-title").locator(".."),
    ).toContainText(components + " connected component");
  }
  await check(11, 1);
  await button("Data table").click();
  for (const [id, count] of [
    ["maple-cedar", 2],
    ["ash-maple", 1],
  ] as const) {
    await button(id).click();
    await button("Delete edge").click();
    await check(10, count);
    await button("Undo").click();
    await check(11, 1);
  }
});
