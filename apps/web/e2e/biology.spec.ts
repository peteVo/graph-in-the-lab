import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("preview biological evidence offline and preserve source details in the project", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1400, height: 960 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Biology").click();
  const panel = page.getByRole("region", { name: "Biology sources" });
  await expect(panel.getByLabel("Use live source")).not.toBeChecked();
  await panel.getByLabel("Organism").selectOption("10090");
  await button("Preview example").click();
  await expect(panel.getByRole("status")).toContainText(
    "Example context · Mus musculus",
  );
  await expect(panel).toContainText("These records have no real species.");
  await panel.getByText("Source and identifier mapping").click();
  await expect(panel).toContainText("Original example before metadata SHA-256");
  await expect(
    panel.getByRole("table", { name: "Identifier mapping" }).getByRole("row"),
  ).toHaveCount(9);
  await panel.getByText("Source and identifier mapping").click();
  await panel.getByText("Evidence and confidence").click();
  const table = panel.getByRole("table", { name: "Evidence records" });
  await expect(table.getByRole("row")).toHaveCount(12);
  await expect(table.getByRole("cell", { name: "0.42" })).toBeVisible();
  const shot = await page.screenshot({
    fullPage: true,
    path: testInfo.outputPath("biology.png"),
  });
  await testInfo.attach("biology", { body: shot, contentType: "image/png" });
  await button("Use this graph").click();
  await expect(button("Biology")).toBeFocused();
  await button("Save graph").click();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
  await button("Project").click();
  const started = page.waitForEvent("download");
  await button("Export saved project").click();
  const contents = JSON.parse(
    await readFile(await (await started).path(), "utf8"),
  );
  expect(contents.revisions[0].graph.attributes).toMatchObject({
    source: "string",
    synthetic: true,
    taxon: "10090",
    source_version: "teaching-1",
    source_digest_scope: "original example graph before metadata",
    warnings: expect.stringContaining("only set the example context"),
    source_digest: expect.stringMatching(/^[0-9a-f]{64}$/),
    mapping: expect.stringContaining("Alder → demo.0"),
  });
});

test("switch sources, handle a live lookup error without transmitting the draft and recover offline", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Biology", exact: true }).click();
  const panel = page.getByRole("region", { name: "Biology sources" });
  const source = panel.getByLabel("Database");
  await source.selectOption("uniprot");
  await panel.getByLabel("Use live source").check();
  await panel.getByLabel("Primary accessions").fill("X00001");
  await page.route(
    "**/api/biology/preview",
    async (route) => {
      expect(route.request().postDataJSON()).toEqual({
        source: "uniprot",
        live: true,
        identifiers: ["X00001"],
        taxon: "9606",
      });
      await route.fulfill({ status: 429, json: { detail: "Try later." } });
    },
    { times: 1 },
  );
  await panel.getByRole("button", { name: "Query UniProtKB" }).click();
  await expect(panel.getByRole("alert")).toContainText("Try later.");
  for (const [db, expected] of [
    ["reactome", "4 nodes · 3 edges"],
    ["biogrid", "8 nodes · 11 edges"],
    ["uniprot", "8 nodes · 0 edges"],
  ]) {
    await source.selectOption(db);
    await expect(panel.getByLabel("Use live source")).not.toBeChecked();
    await panel.getByRole("button", { name: "Preview example" }).click();
    await expect(panel.getByRole("status")).toContainText(expected);
  }
  await panel.getByRole("button", { name: "Close biology" }).click();
  await expect(
    page.getByRole("heading", { name: "Two communities" }),
  ).toBeVisible();
});
