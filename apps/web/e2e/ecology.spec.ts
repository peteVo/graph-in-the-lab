import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("follow food loss rounds, inspect the surviving diet and handle complete loss", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Biology").click();
  await button("Food webs").click();
  const panel = page.getByRole("region", { name: "Food webs" });
  await button("Compare removals").click();
  await expect(panel.getByRole("status")).toContainText("3 of 6");
  await expect(panel.getByRole("listitem")).toHaveText([
    "Primary removal · Reed",
    "Secondary loss · Snail",
    "Secondary loss · Darter",
  ]);
  await panel.getByText("Species and diet").click();
  const diet = panel.getByRole("table", { name: "Species and diet" });
  await expect(
    diet.getByRole("row", { name: /Skimmer.*Mite, Snail.*survives/ }),
  ).toBeVisible();
  const shot = await panel.screenshot({
    path: testInfo.outputPath("cascade.png"),
  });
  await testInfo.attach("cascade", { body: shot, contentType: "image/png" });
  await panel.getByRole("checkbox", { name: "Moss" }).check();
  await expect(panel.getByRole("status")).toHaveCount(0);
  await button("Compare removals").click();
  await expect(panel.getByRole("status")).toContainText("0 of 6");
  await expect(panel.getByRole("cell", { name: "Undefined" })).toBeVisible();
  const started = page.waitForEvent("download");
  await button("Download ecology report").click();
  const data = JSON.parse(await readFile(await (await started).path(), "utf8"));
  expect(data.comparison).toEqual({
    survivors: [],
    richness: 0,
    persistence: 0,
    shannon: null,
  });
  expect(data.losses).toEqual([
    ["Moss", "Reed"],
    ["Mite", "Snail"],
    ["Darter", "Skimmer"],
  ]);
  await button("Use ecology graph").click();
  await expect(
    page.getByRole("checkbox", { name: "Directed edges" }),
  ).toBeChecked();
  await button("Save graph").click();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
});

test("inspect population samples and return both species to equilibrium", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Biology").click();
  await button("Food webs").click();
  const panel = page.getByRole("region", { name: "Food webs" });
  await panel.getByLabel("Ecology exercise").selectOption("pair");
  await button("Compare populations").click();
  const output = panel.getByLabel("Selected populations");
  await expect(output).toContainText("Time 0.0");
  await panel.getByRole("slider").press("End");
  await expect(output).toContainText("Time 20.0");
  const shot = await panel.screenshot({
    path: testInfo.outputPath("populations.png"),
  });
  await testInfo.attach("populations", {
    body: shot,
    contentType: "image/png",
  });
  await panel.getByText("Equations and all 201 samples").click();
  await expect(
    panel.getByRole("table", { name: "Population samples" }).getByRole("row"),
  ).toHaveCount(202);
  await panel.getByLabel("Initial prey").fill("1");
  await button("Compare populations").click();
  await expect(panel.getByText(/Prey 0.0000 · Predator 0.0000/)).toBeVisible();
  await panel.getByLabel("Ecology exercise").selectOption("web");
  await expect(panel.getByRole("slider")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Two communities" }),
  ).toBeVisible();
});
