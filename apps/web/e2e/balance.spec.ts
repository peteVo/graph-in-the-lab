import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("compare pathway feasibility, inspect the matrix and save a balanced graph", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Biology").click();
  await button("Pathway balance").click();
  await button("Compare flows").click();
  const panel = page.getByRole("region", { name: "Pathway balance" });
  const changed = panel.getByRole("region", { name: "Changed limits" });
  await expect(changed).toContainText("Infeasible");
  await expect(changed).toContainText("Maximum output 4");
  await expect(panel.getByRole("region", { name: "Reference" })).toContainText(
    "1.5 to 2",
  );
  await panel.getByText("Stoichiometric matrix and mass balance").click();
  await expect(
    panel
      .getByRole("table", { name: "Stoichiometric matrix" })
      .getByRole("row", { name: "Net mass 1 0 0 0 -1" }),
  ).toBeVisible();
  await panel.getByText("Explore directed paths").click();
  await expect(panel.getByText("A → Pair → B → Split → C")).toBeVisible();
  await expect(panel.getByText("A → Direct → C")).toBeVisible();
  const shot = await page.screenshot({
    fullPage: true,
    path: testInfo.outputPath("balance.png"),
  });
  await testInfo.attach("balance", { body: shot, contentType: "image/png" });
  await panel.getByLabel("From token").selectOption("C");
  await panel.getByLabel("To token").selectOption("A");
  await expect(
    panel.getByText("No directed path between these tokens."),
  ).toBeVisible();
  await panel.getByLabel("Demand for C").fill("4");
  await expect(button("Use pathway graph")).toHaveCount(0);
  await button("Compare flows").click();
  await expect(changed).toContainText("Feasible");
  await expect(changed).toContainText("A = 0 · B = 0 · C = 0");
  const started = page.waitForEvent("download");
  await button("Download pathway report").click();
  const report = JSON.parse(
    await readFile(await (await started).path(), "utf8"),
  );
  expect(report.comparison.solution.flux).toEqual({
    In: 4,
    Pair: 1,
    Split: 1,
    Direct: 2,
    Out: 4,
  });
  await button("Use pathway graph").click();
  await expect(
    page.getByRole("checkbox", { name: "Edge weights" }),
  ).toBeChecked();
  const saved = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/graphs",
  );
  await button("Save graph").click();
  const snapshot = await (await saved).json();
  expect(snapshot.graph.settings).toMatchObject({
    directed: true,
    weighted: true,
    weight_unit: "tokens per reaction",
  });
  expect(snapshot.graph.edges).toContainEqual(
    expect.objectContaining({
      source: "A",
      target: "Pair",
      weight: 2,
      attributes: { stoichiometry: -2 },
    }),
  );
});
