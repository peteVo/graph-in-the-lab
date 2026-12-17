import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("compare update orders, step a signed circuit and hold a switch", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Biology").click();
  await button("Boolean circuits").click();
  const panel = page.getByRole("region", { name: "Boolean circuits" });
  await button("Run circuit").click();
  const table = panel.getByRole("table", { name: "Circuit attractors" });
  await expect(table.getByRole("row")).toHaveCount(4);
  await expect(
    table.getByRole("row", { name: /00, 11 Cycle Yes/ }),
  ).toBeVisible();
  await button("Next step").click();
  await expect(panel.getByLabel("Current circuit state")).toHaveText(
    "Step 1 · 11",
  );
  await panel.getByRole("slider").press("ArrowRight");
  await expect(panel.getByLabel("Current circuit state")).toHaveText(
    "Step 2 · 00",
  );
  const shot = await panel.screenshot({
    path: testInfo.outputPath("circuit.png"),
  });
  await testInfo.attach("circuit", { body: shot, contentType: "image/png" });
  await panel.getByLabel("Update rule").selectOption("asynchronous");
  await expect(table).toHaveCount(0);
  await panel.getByLabel("Seed").fill("3");
  await button("Run circuit").click();
  await expect(table.getByRole("row")).toHaveCount(3);
  await expect(table.getByRole("cell", { name: "Yes" })).toHaveCount(2);
  await panel.getByText("All state transitions").click();
  await expect(
    panel
      .getByRole("table", { name: "Circuit transitions" })
      .getByRole("row", { name: "00 10 or 01" }),
  ).toBeVisible();
  await panel.getByLabel("Hold switch").selectOption("A1");
  await button("Run circuit").click();
  await expect(table.getByRole("row")).toHaveCount(2);
  const started = page.waitForEvent("download");
  await button("Download circuit report").click();
  const report = JSON.parse(
    await readFile(await (await started).path(), "utf8"),
  );
  expect(report.trajectory).toEqual(Array(9).fill("10"));
  expect(report.query).toMatchObject({
    hold: "A1",
    seed: 3,
    update: "asynchronous",
  });
  expect(report.graph.edges[0].attributes.effect).toBe("inhibition");
  await button("Use signed graph").click();
  await expect(button("Biology")).toBeFocused();
  await expect(
    page.getByRole("checkbox", { name: "Directed edges" }),
  ).toBeChecked();
  await button("Save graph").click();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
});

test("view a three-switch circuit on a narrow screen and return to sources", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Biology").click();
  await button("Boolean circuits").click();
  const panel = page.getByRole("region", { name: "Boolean circuits" });
  await panel
    .getByRole("combobox", { name: "Circuit", exact: true })
    .selectOption("inputs");
  await panel.getByLabel("Initial state").selectOption("100");
  await button("Run circuit").click();
  await button("Next step").click();
  await expect(
    panel.getByRole("img", { name: /A activates C, B inhibits C. State 101/ }),
  ).toBeVisible();
  const shot = await panel.screenshot({
    path: testInfo.outputPath("mobile-circuit.png"),
  });
  await testInfo.attach("mobile-circuit", {
    body: shot,
    contentType: "image/png",
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await button("Biology sources").click();
  await expect(
    page.getByRole("heading", { name: "Two communities" }),
  ).toBeVisible();
});
