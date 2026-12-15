import { expect, test } from "@playwright/test";

test("follow a seeded SEIR trajectory with a protected bridge node", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Simulate", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Model", exact: true })
    .selectOption("seir");
  const panel = page.getByRole("region", { name: "SEIR", exact: true });
  await panel.getByLabel("Initially infectious").selectOption("maple");
  await panel.getByLabel("Probability per contact").fill("1");
  await panel.getByLabel("Infectious ticks").fill("1");
  await panel.getByLabel("Transitions").fill("6");
  await panel.getByText("Vaccination and isolation", { exact: true }).click();
  await panel.getByLabel("Vaccinate nodes").fill("1");
  await panel.getByLabel("Vaccination rule").selectOption("degree");
  await panel.getByLabel("Seed", { exact: true }).fill("94");
  await panel.getByRole("button", { name: "Run simulation" }).click();
  await expect(panel.getByRole("status")).toContainText("completed");
  const slider = panel.getByRole("slider");
  await expect(slider).toHaveAttribute("max", "6");
  const details = page.getByRole("complementary", { name: "Frame details" });
  await expect(
    details.getByRole("img", { name: /Compartment counts from tick 0 to 6/ }),
  ).toBeVisible();
  const states = details.getByRole("table", { name: "State by node" });
  await expect(states.getByRole("row", { name: "cedar V" })).toBeVisible();
  await expect(states.getByRole("row", { name: "maple I" })).toBeVisible();
  await slider.press("ArrowRight");
  await expect(states.getByRole("row", { name: "maple R" })).toBeVisible();
  await expect(states.getByRole("row", { name: "ash E" })).toBeVisible();
  const counts = details.getByLabel("Compartment counts", { exact: true });
  await expect(counts).toContainText("Exposed (E)3");
  await expect(counts).toContainText("New cases3");
  await expect(
    page.getByRole("group", { name: "Node color legend" }),
  ).toContainText("Vaccinated");
  await page.setViewportSize({ width: 1366, height: 930 });
  const image = await page.screenshot({
    path: testInfo.outputPath("seir.png"),
    fullPage: true,
  });
  await testInfo.attach("seir", { body: image, contentType: "image/png" });
  await slider.press("ArrowRight");
  await expect(states.getByRole("row", { name: "ash I" })).toBeVisible();
  await slider.press("End");
  await expect(counts).toContainText("Recovered (R)4");
  await expect(counts).toContainText("Susceptible (S)3");
  await page.reload();
  await page.getByRole("button", { name: "Simulate", exact: true }).click();
  await page.getByRole("button", { name: /SEIR.*Seed 94/ }).click();
  await expect(panel.getByRole("slider")).toHaveValue("0");
  await expect(states.getByRole("row", { name: "maple I" })).toBeVisible();
});
