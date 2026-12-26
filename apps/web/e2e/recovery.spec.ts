import { readFile } from "node:fs/promises";
import type {
  DisruptionDesign,
  DisruptionReport,
  GraphOutput,
} from "@graph-in-the-lab/contracts";
import { expect, test } from "@playwright/test";

const graph: GraphOutput = {
  schema_version: 1,
  name: "Repair recovery fixture",
  settings: {
    directed: false,
    weighted: false,
    multigraph: false,
    allow_self_loops: true,
    weight_unit: null,
  },
  nodes: ["a", "b", "c", "d"].map((id) => ({
    id,
    label: id.toUpperCase(),
    attributes: {},
  })),
  edges: [
    {
      id: "ab",
      source: "a",
      target: "b",
      weight: null,
      attributes: { region: "north" },
    },
    {
      id: "bc",
      source: "b",
      target: "c",
      weight: null,
      attributes: { region: "north" },
    },
    { id: "cd", source: "c", target: "d", weight: null, attributes: {} },
  ],
  positions: {
    a: { x: 0, y: 0 },
    b: { x: 1, y: 0 },
    c: { x: 2, y: 0 },
    d: { x: 3, y: 0 },
  },
  attributes: {},
};

test("compare restoration orders, expose subset draws and download the complete data", async ({
  page,
  request,
}, info) => {
  const created = await request.post("/api/graphs", { data: graph });
  expect(created.status()).toBe(201);
  const { id } = (await created.json()) as { id: string };
  try {
    const design: DisruptionDesign = {
      source: { id, revision: 1 },
      damage: ["ab", "bc"],
      seed: 39,
      draws: 5,
    };
    const fixture = await request.post("/api/experiments/failures/repairs", {
      data: design,
    });
    expect(fixture.ok()).toBeTruthy();
    const report = (await fixture.json()) as DisruptionReport;
    expect(report.reverse_repair.states.at(-1)?.reachable_pairs).toBe(
      report.original_pairs,
    );
    expect(report.degree_repair.states.at(-1)?.reachable_pairs).toBe(
      report.original_pairs,
    );
    expect(report.random_subsets).toHaveLength(5);

    await page.goto("/");
    await page.getByRole("button", { name: `${graph.name} Rev 1` }).click();
    await page
      .getByRole("button", { name: "Experiments", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Saved networks", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Compare removals", exact: true })
      .click();
    const panel = page.locator(".failure-case").first();
    const recovery = panel.locator("details.recovery-comparison");
    await recovery.locator(":scope > summary").click();
    await recovery.getByLabel("Choose edge attribute").selectOption("region");
    await recovery
      .getByLabel("Choose typed value")
      .selectOption("string:north");
    await expect(recovery).toContainText("Unclassified edges · 1");
    await recovery.getByLabel("Enter seed").fill("39");
    await recovery.getByLabel("Random subset draws").fill("5");
    const response = page.waitForResponse((item) =>
      item.url().endsWith("/api/experiments/failures/repairs"),
    );
    await recovery
      .getByRole("button", { name: "Compare repair orders" })
      .click();
    expect((await response).ok()).toBeTruthy();
    await expect(
      recovery.getByRole("heading", { name: "Damage curve" }),
    ).toBeVisible();
    await expect(
      recovery.getByRole("heading", { name: "Compare repair orders" }),
    ).toBeVisible();
    await expect(
      recovery.getByRole("img", { name: "Matched disruption and recovery" }),
    ).toBeVisible();
    await expect(
      recovery.getByRole("table", { name: "Connectivity score" }),
    ).toContainText("Area during repair");
    await expect(
      recovery.getByRole("table", { name: "Connectivity score" }),
    ).toContainText("Reverse repair");
    await recovery
      .locator("summary")
      .filter({ hasText: "Random placement reference" })
      .click();
    await expect(
      recovery
        .getByRole("table", { name: "Random placement reference" })
        .getByRole("row"),
    ).toHaveCount(6);
    const download = page.waitForEvent("download");
    await recovery
      .getByRole("button", { name: "Download comparison JSON" })
      .click();
    const jsonFile = await download;
    const exported = JSON.parse(
      await readFile(await jsonFile.path(), "utf8"),
    ) as { design: DisruptionDesign; report: DisruptionReport };
    expect(exported.design.damage).toEqual(["ab", "bc"]);
    expect(exported.report.random_subsets).toHaveLength(5);
    expect(exported.report.random_subsets).toEqual(report.random_subsets);
    expect(exported.report).toEqual(report);
    await recovery
      .getByLabel("Select one attribute value or enter an ordered edge list")
      .selectOption("ordered");
    await expect(
      recovery.getByRole("table", { name: "Connectivity score" }),
    ).toHaveCount(0);
    const order = recovery.getByRole("textbox", {
      name: "Ordered source edge IDs",
    });
    await order.fill("bc\nbc");
    await expect(recovery.getByRole("alert")).toContainText(
      "Duplicate edge ID bc",
    );
    await expect(
      recovery.getByRole("button", { name: "Compare repair orders" }),
    ).toBeDisabled();
    await order.fill("bc\nab");
    await recovery
      .getByRole("button", { name: "Compare repair orders" })
      .click();
    await recovery
      .locator("summary")
      .filter({ hasText: "Recovered pair difference" })
      .click();
    const row = recovery
      .getByRole("table", { name: "Recovered pair difference" })
      .getByRole("row")
      .nth(2);
    await expect(row.getByRole("cell")).toHaveText([
      "ab",
      "bc",
      "1",
      "2",
      "-1",
    ]);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(390);
    await page.screenshot({
      path: info.outputPath("recovery-mobile.png"),
      fullPage: true,
    });
  } finally {
    await request.delete(`/api/graphs/${id}`, {
      params: { expected_revision: 1 },
    });
  }
});
