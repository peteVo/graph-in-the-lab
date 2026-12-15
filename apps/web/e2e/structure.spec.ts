import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("compare communities, color the graph, and export seeded membership", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Structure", exact: true });
  await toggle.click();
  const panel = page.getByRole("region", { name: "Communities and structure" });
  await panel.getByRole("spinbutton", { name: "Seed" }).fill("19");
  await panel.getByRole("button", { name: "Analyze structure" }).click();
  const methods = panel.getByRole("table", { name: "Community methods" });
  await expect(methods.getByRole("row", { name: /Louvain/ })).toContainText(
    "2",
  );
  await expect(
    methods.getByRole("row", { name: /Label propagation/ }),
  ).toBeVisible();
  await expect(
    panel.getByRole("table", { name: "Partition agreement" }),
  ).toBeVisible();
  const legend = page.getByRole("group", { name: "Node color legend" });
  await expect(legend).toContainText("Group 1");
  await expect(legend).toContainText("Group 2");
  await panel.getByRole("checkbox", { name: "Color by community" }).uncheck();
  await expect(legend).toHaveCount(0);
  await panel.getByRole("checkbox", { name: "Color by community" }).check();
  await expect(legend).toBeVisible();
  await panel.getByText(/Node structure and bridges/).click();
  await expect(
    panel.getByRole("table", { name: "Projected bridges" }),
  ).toContainText("maple-cedar");
  await panel.getByText(/Node structure and bridges/).click();

  const [file] = await Promise.all([
    page.waitForEvent("download"),
    panel.getByRole("button", { name: "Download membership CSV" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("community-membership.csv");
  const rows = (await readFile(await file.path(), "utf8"))
    .trim()
    .split(/\r?\n/);
  expect(rows).toHaveLength(9);
  expect(rows[0]).toBe("node_id,method,community,seed,resolution,weight_mode");
  expect(rows.slice(1).every((row) => row.endsWith(",19,1,topology"))).toBe(
    true,
  );
  const screenshot = await page.screenshot({
    path: testInfo.outputPath("community-structure.png"),
    fullPage: true,
  });
  await testInfo.attach("community-structure", {
    body: screenshot,
    contentType: "image/png",
  });
  await panel.getByRole("button", { name: "Close structure" }).click();
  await expect(toggle).toBeFocused();
  await expect(legend).toHaveCount(0);
});
