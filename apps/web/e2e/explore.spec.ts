import { mkdir, writeFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("explore a graph with keyboard filters, sorting, visual mappings and a layout", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Data table" }).click();
  const nodes = page.getByRole("table", { name: "Nodes" });
  await nodes.getByRole("button", { name: "Maple" }).click();
  await page
    .getByRole("button", { name: "Explore", exact: true })
    .press("Enter");
  const explore = page.getByRole("complementary", { name: "Explore graph" });
  await explore
    .getByRole("button", { name: "Show ego network" })
    .press("Enter");
  await expect(nodes.getByRole("row")).toHaveCount(6);
  await explore.getByRole("combobox", { name: "Radius" }).selectOption("0");
  await expect(nodes.getByRole("row")).toHaveCount(2);
  await explore.getByRole("button", { name: "Show component" }).click();
  await expect(nodes.getByRole("row")).toHaveCount(9);
  await explore.getByRole("searchbox", { name: "Search nodes" }).fill("cedar");
  await expect(nodes.getByRole("row")).toHaveCount(2);
  await expect(nodes.getByRole("button", { name: "Cedar" })).toBeVisible();
  await explore.getByRole("button", { name: "Clear filters" }).click();
  const sort = nodes.getByRole("button", { name: "Label", exact: true });
  await sort.press("Enter");
  await expect(nodes.locator("tbody tr").first()).toContainText("Ash");
  await sort.press("Enter");
  await expect(nodes.locator("tbody tr").first()).toContainText("Spruce");
  await explore
    .getByRole("combobox", { name: "Node color" })
    .selectOption("group");
  await explore
    .getByRole("combobox", { name: "Node size" })
    .selectOption("degree");
  await explore
    .getByRole("combobox", { name: "Layout method" })
    .selectOption("grid");
  const layout = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/layouts/preview",
  );
  await explore.getByRole("button", { name: "Apply layout" }).click();
  expect((await layout).ok()).toBe(true);
  await expect(page.getByText(/Unsaved edits/)).toBeVisible();
  await page.getByRole("button", { name: "Canvas", exact: true }).click();
  const legend = page.getByRole("group", { name: "Node color legend" });
  await expect(legend).toContainText("east");
  await expect(legend).toContainText("west");
  const screenshot = await page.screenshot({
    path: testInfo.outputPath("exploration.png"),
    fullPage: true,
  });
  await testInfo.attach("exploration", {
    body: screenshot,
    contentType: "image/png",
  });
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText(/Unsaved edits/)).toHaveCount(0);
});

test("the browser stays responsive during a bounded force layout", async ({
  page,
  request,
}, testInfo) => {
  const generated = await request.post("/api/generators/preview", {
    data: { kind: "grid", rows: 15, columns: 16, name: "Layout CPU fixture" },
  });
  expect(generated.ok()).toBe(true);
  const saved = await request.post("/api/graphs", {
    data: await generated.json(),
  });
  expect(saved.ok()).toBe(true);
  const { id } = (await saved.json()) as { id: string };
  try {
    await page.goto("/");
    await page
      .getByRole("navigation", { name: "Saved graphs" })
      .getByRole("button", { name: "Layout CPU fixture Rev 1" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Layout CPU fixture" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Fit graph" })).toBeEnabled();
    await page.getByRole("button", { name: "Explore", exact: true }).click();
    await page
      .getByRole("combobox", { name: "Layout method" })
      .selectOption("force_directed");
    const response = page.waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/layouts/preview",
    );
    const measured = page.evaluate(
      () =>
        new Promise<{ frames: number; elapsedMs: number; maxGapMs: number }>(
          (resolve) => {
            const start = performance.now();
            let previous = start;
            let frames = 0;
            let maxGapMs = 0;
            function record(now: number) {
              frames++;
              maxGapMs = Math.max(maxGapMs, now - previous);
              previous = now;
              if (now - start < 600) requestAnimationFrame(record);
              else resolve({ frames, elapsedMs: now - start, maxGapMs });
            }
            requestAnimationFrame(record);
          },
        ),
    );
    await page.getByRole("button", { name: "Apply layout" }).click();
    const [result, stats] = await Promise.all([response, measured]);
    await mkdir(testInfo.outputDir, { recursive: true });
    const report = testInfo.outputPath("layout-responsiveness.json");
    await writeFile(
      report,
      JSON.stringify({ nodes: 240, edges: 449, ...stats }, null, 2),
    );
    await testInfo.attach("layout-responsiveness", {
      path: report,
      contentType: "application/json",
    });
    expect(result.ok()).toBe(true);
    expect(stats.frames).toBeGreaterThan(2);
    expect(stats.maxGapMs).toBeLessThan(600);
    expect(Object.keys((await result.json()).positions)).toHaveLength(240);
  } finally {
    await request.delete(`/api/graphs/${id}`, {
      params: { expected_revision: 1 },
    });
  }
});
