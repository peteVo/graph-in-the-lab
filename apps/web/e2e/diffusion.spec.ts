import { expect, test } from "@playwright/test";

test("exclude the bridge and replay a cascade, then check opinion averaging", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Simulate", exact: true }).click();
  const model = page.getByRole("combobox", { name: "Model", exact: true });
  await model.selectOption("cascade");
  const run = page.getByRole("button", { name: "Run simulation" });
  await page
    .getByRole("listbox", { name: "Initial nodes", exact: true })
    .selectOption("maple");
  await page.getByLabel("Exclude nodes").selectOption("cedar");
  await page.getByLabel("Attempt probability").fill("1");
  await page.getByLabel("Transitions").fill("5");
  await run.click();
  const seek = page.getByRole("slider", { name: "Simulation timeline" });
  await expect(seek).toHaveAttribute("max", "5");
  await seek.press("ArrowRight");
  const results = page.getByLabel("Diffusion metrics");
  await expect(results).toContainText("Newly active3");
  const table = page.getByRole("table", { name: "Diffusion by node" });
  await expect(
    table.getByRole("row", { name: "cedar Excluded" }),
  ).toBeVisible();
  await expect(
    table.getByRole("row", { name: "ash Newly active" }),
  ).toBeVisible();
  const legend = page.getByRole("group", { name: "Node color legend" });
  await expect(legend).toContainText("Newly active");
  await page.setViewportSize({ width: 1366, height: 940 });
  const image = await page.screenshot({
    path: testInfo.outputPath("cascade.png"),
    fullPage: true,
  });
  await testInfo.attach("cascade", { body: image, contentType: "image/png" });
  await seek.press("End");
  await expect(results).toContainText("Active nodes4");
  await expect(results).toContainText("Participants7");
  await page.getByRole("button", { name: "Back to setup" }).click();
  await model.selectOption("opinion");
  await page
    .getByRole("listbox", { name: "Initial nodes", exact: true })
    .selectOption("maple");
  await page.getByLabel("Self-weight").fill("0.5");
  await page.getByLabel("Transitions").fill("2");
  await run.click();
  await expect(seek).toHaveAttribute("max", "2");
  await seek.press("End");
  await expect(legend).toContainText("Opinion");
  await expect(table.getByRole("row", { name: "cedar 0.125" })).toBeVisible();
  await expect(results).toContainText("Participants8");
});

test("inspect threshold, walk and synchronization metrics", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Simulate", exact: true }).click();
  for (const [model, metric] of [
    ["threshold", "Active fraction"],
    ["walk", "Nodes visited"],
    ["phase", "Phase coherence"],
  ]) {
    await page
      .getByRole("combobox", { name: "Model", exact: true })
      .selectOption(model);
    await page.getByLabel("Transitions").fill("3");
    await page.getByRole("button", { name: "Run simulation" }).click();
    const timeline = page.getByRole("slider", { name: "Simulation timeline" });
    await expect(timeline).toHaveAttribute("max", "3");
    await timeline.press("End");
    await expect(page.getByLabel("Diffusion metrics")).toContainText(metric);
    await expect(
      page.getByRole("table", { name: "Diffusion by node" }).getByRole("row"),
    ).toHaveCount(9);
    await page.getByRole("button", { name: "Back to setup" }).click();
  }
});
