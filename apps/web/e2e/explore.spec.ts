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

for (const [rows, columns] of [
  [15, 16],
  [25, 40],
  [100, 100],
]) {
  const count = rows * columns;
  const baseline = count === 240;
  test(
    baseline
      ? "the browser stays responsive during a bounded force layout"
      : `render a sparse hierarchical layout with ${count} nodes`,
    async ({ page, request, browser }, testInfo) => {
      if (count === 10_000) test.slow();
      const name = `Layout CPU fixture ${count}`;
      const nodes = Array.from({ length: count }, (_, i) => ({ id: `n${i}` }));
      const edges = nodes.flatMap(({ id }, i) =>
        [i % columns ? i - 1 : -1, i - columns]
          .filter((j) => j >= 0)
          .map((j) => ({
            id: `e${i}-${j}`,
            source: nodes[j].id,
            target: id,
          })),
      );
      const positions = Object.fromEntries(
        nodes.map(({ id }, i) => [
          id,
          { x: i % columns, y: Math.floor(i / columns) },
        ]),
      );
      const saved = await request.post("/api/graphs", {
        data: { name, nodes, edges, positions },
      });
      expect(saved.ok()).toBe(true);
      const { id } = (await saved.json()) as { id: string };
      try {
        await page.goto("/");
        await page
          .getByRole("navigation", { name: "Saved graphs" })
          .getByRole("button", { name: `${name} Rev 1` })
          .click();
        await expect(page.getByRole("heading", { name })).toBeVisible();
        await expect(
          page.getByRole("button", { name: "Fit graph" }),
        ).toBeEnabled();
        await page
          .getByRole("button", { name: "Explore", exact: true })
          .click();
        await page
          .getByRole("combobox", { name: "Layout method" })
          .selectOption(baseline ? "force_directed" : "hierarchical");
        const canvas = page.getByRole("region", { name: "Graph canvas" });
        await expect(canvas).toHaveAttribute("aria-busy", "false", {
          timeout: 20000,
        });
        const apply = page.getByRole("button", { name: "Apply layout" });
        if (baseline) {
          const cancelled = page.waitForResponse(
            (r) =>
              r.request().method() === "DELETE" &&
              r.url().includes("/api/layouts/preview/"),
          );
          await apply.click();
          await page.getByRole("button", { name: "Cancel layout" }).click();
          expect(await (await cancelled).json()).toBe(true);
          await expect(apply).toBeEnabled();
          await expect(page.getByText(/Unsaved edits/)).toHaveCount(0);
        }
        const response = page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === "/api/layouts/preview",
        );
        const measurement = await page.evaluateHandle(() => {
          const start = performance.now();
          let previous = start;
          let frames = 0;
          let maxGapMs = 0;
          let done = false;
          function record() {
            const now = performance.now();
            frames++;
            maxGapMs = Math.max(maxGapMs, now - previous);
            previous = now;
            if (!done) requestAnimationFrame(record);
          }
          requestAnimationFrame(record);
          return () => {
            done = true;
            return { frames, elapsedMs: previous - start, maxGapMs };
          };
        });
        await apply.click();
        const result = await response;
        expect(result.ok()).toBe(true);
        await expect(apply).toBeEnabled();
        await expect(page.getByText(/Unsaved edits/)).toBeVisible();
        await expect(canvas).toHaveAttribute("aria-busy", "false", {
          timeout: 20000,
        });
        const stats = await measurement.evaluate(
          (stop) =>
            new Promise<ReturnType<typeof stop>>((resolve) => {
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve(stop())),
              );
            }),
        );
        await measurement.dispose();
        await page.screenshot({ path: testInfo.outputPath("layout.png") });
        await mkdir(testInfo.outputDir, { recursive: true });
        const report = testInfo.outputPath("layout-responsiveness.json");
        await writeFile(
          report,
          JSON.stringify(
            {
              browser: browser.version(),
              nodes: count,
              edges: edges.length,
              ...stats,
            },
            null,
            2,
          ),
        );
        await testInfo.attach("layout-responsiveness", {
          path: report,
          contentType: "application/json",
        });
        expect(stats.frames).toBeGreaterThan(2);
        if (baseline) expect(stats.maxGapMs).toBeLessThan(600);
        expect(Object.keys((await result.json()).positions)).toHaveLength(
          count,
        );
      } finally {
        await request.delete(`/api/graphs/${id}`, {
          params: { expected_revision: 1 },
        });
      }
    },
  );
}
