import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("learn a detour and replay a failed crossing on paired trials", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Graph ML").click();
  await button("Navigation").click();
  const panel = page.getByRole("region", { name: "Graph learning" });
  await panel.getByLabel("Evaluation seed").fill("7");
  await button("Train Q-learning").click();
  await expect(panel.getByRole("alert")).toContainText(
    "different training and evaluation seeds",
  );
  await panel.getByLabel("Evaluation seed").fill("42");
  await panel.getByLabel(/Bridge failure/).fill("1");
  await button("Train Q-learning").click();
  const table = panel.getByRole("table", { name: "Policy comparison" });
  await expect(
    table.getByRole("row", { name: /Q-learning 6.00 4.00 100%/ }),
  ).toBeVisible();
  await expect(
    table.getByRole("row", { name: /Fewest hops -20.00 8.00 0%/ }),
  ).toBeVisible();
  await panel.getByRole("combobox", { name: "Policy" }).selectOption("1");
  await button("Next move").click();
  await button("Next move").click();
  await expect(panel.getByText(/Crossing failed/)).toContainText("-5 points");
  const shot = await panel.screenshot({
    path: testInfo.outputPath("navigation.png"),
  });
  await testInfo.attach("navigation", { body: shot, contentType: "image/png" });
  await button("Back").click();
  await expect(panel.getByText(/Step 1 of 8/)).toContainText("Bridge");
  await panel.getByRole("combobox", { name: "Trial" }).selectOption("99");
  await expect(button("Back")).toBeDisabled();
  await panel.getByText("Inspect action values and visits").click();
  await expect(
    panel.getByRole("table", { name: "Action values" }).getByRole("row"),
  ).toHaveCount(81);
  await panel.getByText("Inspect training returns").click();
  await expect(
    panel.getByRole("table", { name: "Training returns" }).getByRole("row"),
  ).toHaveCount(41);
  const file = page.waitForEvent("download");
  await button("Download navigation report").click();
  const report = JSON.parse(await readFile(await (await file).path(), "utf8"));
  expect(report.training_returns).toHaveLength(2000);
  expect(report.evaluations[1].trials).toHaveLength(100);
  await button("Use route graph").click();
  await expect(button("Graph ML")).toBeFocused();
  const saved = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/graphs",
  );
  await button("Save graph").click();
  expect((await (await saved).json()).graph).toEqual(report.graph);
});
