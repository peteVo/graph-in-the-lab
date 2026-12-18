import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("edit a causal DAG, condition on its collider and compare a chain", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 1000 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Graph ML").click();
  await button("Causal graphs").click();
  const panel = page.getByRole("region", { name: "Graph learning" });
  const study = button("Study causal graph");
  const status = panel.getByRole("status");
  await study.click();
  await expect(status).toContainText("A and C are d-separated");
  await expect(
    panel.getByText("PC estimate · 1 compatible DAG", { exact: true }),
  ).toBeVisible();
  const given = panel.getByRole("checkbox", { name: "B", exact: true });
  await given.check();
  await expect(status).toHaveCount(0);
  await study.click();
  await expect(status).toContainText("d-connected given B");
  await panel.getByLabel("Direction BC").selectOption("forward");
  await panel.getByLabel("Direction AC").selectOption("backward");
  await study.click();
  await expect(panel.getByRole("alert")).toContainText("cycle");
  await panel.getByLabel("Direction AC").selectOption("absent");
  await study.click();
  await expect(status).toContainText("d-separated given B");
  await expect(
    panel.getByText("PC estimate · 3 compatible DAGs"),
  ).toBeVisible();
  const shot = await panel.screenshot({
    path: testInfo.outputPath("causal.png"),
  });
  await testInfo.attach("causal", { body: shot, contentType: "image/png" });
  await panel.getByText(/Inspect .*conditional independence tests/).click();
  await expect(
    panel.getByRole("table", { name: "Partial correlations" }),
  ).toBeVisible();
  const file = page.waitForEvent("download");
  await button("Download model and samples").click();
  const report = JSON.parse(await readFile(await (await file).path(), "utf8"));
  expect(report.observations).toHaveLength(1000);
  expect(report.interventions[0][0]).toBe(2);
  expect(report.summaries[2].model_shift).toBe(2);
  expect(report.pairs[0].estimated).toBe("reversible");
  await button("Use specified DAG").click();
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/graphs",
  );
  await button("Save graph").click();
  expect((await (await response).json()).graph).toEqual(report.graph);
});
