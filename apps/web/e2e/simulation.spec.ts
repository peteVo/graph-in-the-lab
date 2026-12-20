import { expect, test } from "@playwright/test";

test("resume a saved job and replay its original graph without replacing a draft", async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
  const toggle = page.getByRole("button", { name: "Simulate", exact: true });
  await toggle.click();
  const panel = page.getByRole("region", { name: "Token walk" });
  await panel.getByLabel("Update rule").selectOption("event");
  await panel.getByLabel("Source node").selectOption("maple");
  await panel.getByLabel("Tokens", { exact: true }).fill("9");
  await panel.getByLabel("Transitions").fill("104");
  await panel.getByLabel("Seed").fill("37");
  await panel.getByLabel("Start paused").check();
  await panel.getByRole("button", { name: "Run simulation" }).click();
  await expect(panel.getByRole("status")).toContainText("paused");
  await page.reload();
  await page.getByRole("button", { name: "New graph" }).click();
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await expect(page.getByText(/Draft autosaved/)).toBeVisible();
  await toggle.click();
  await page.getByRole("button", { name: /Seed 37 · paused/ }).click();
  const details = page.getByRole("complementary", { name: "Frame details" });
  await expect(details).toContainText("Revision 1");
  await expect(
    page.getByRole("button", { name: "Add node", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("group", { name: "Node color legend" }),
  ).toContainText("Occupied");
  const table = details.getByRole("table", { name: "Tokens by node" });
  await expect(table.getByRole("row", { name: "maple 9" })).toBeVisible();
  await panel.getByRole("button", { name: "Resume job" }).click();
  await expect(panel.getByRole("status")).toHaveText(
    "completed · 104 of 104 transitions",
    { timeout: 20000 },
  );
  const timeline = panel.getByRole("slider", { name: "Simulation timeline" });
  await expect(timeline).toHaveAttribute("max", "104");
  await timeline.press("ArrowRight");
  await expect(table.getByRole("row", { name: "maple 8" })).toBeVisible();
  await panel.getByRole("button", { name: "Play replay" }).click();
  await expect
    .poll(async () => Number(await timeline.inputValue()))
    .toBeGreaterThan(1);
  await panel.getByRole("button", { name: "Pause replay" }).click();
  await timeline.press("End");
  await expect(timeline).toHaveValue("104");
  const counts = await table.getByRole("cell").allTextContents();
  expect(counts.map(Number).reduce((a, b) => a + b, 0)).toBe(9);
  for (const [width, height] of [
    [1280, 950],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
    const shot = await page.screenshot({
      fullPage: true,
      path: testInfo.outputPath(`replay-${width}.png`),
    });
    await testInfo.attach(`replay-${width}`, {
      body: shot,
      contentType: "image/png",
    });
  }
  await panel.getByRole("button", { name: "Close simulation" }).click();
  await expect(toggle).toBeFocused();
  await expect(page.getByText(/Draft autosaved/)).toBeVisible();
  await expect(page.getByText("1 node", { exact: true })).toBeVisible();
});

test("cancel a paused draft simulation and retain the initial frame", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Simulate", exact: true }).click();
  await page.getByLabel("Start paused").check();
  await page.getByRole("button", { name: "Run simulation" }).click();
  await page.getByRole("button", { name: "Cancel job" }).click();
  const panel = page.getByRole("region", { name: "Token walk" });
  await expect(panel.getByRole("status")).toContainText("cancelled");
  await expect(panel.getByRole("slider")).toHaveValue("0");
  await expect(page.getByText(/Draft snapshot/)).toBeVisible();
  await expect(panel.getByRole("button", { name: "Resume job" })).toHaveCount(
    0,
  );
});
