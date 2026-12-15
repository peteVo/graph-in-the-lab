import { readFile } from "node:fs/promises";
import type { GraphOutput } from "@graph-in-the-lab/contracts";
import { expect, test } from "@playwright/test";

test("map and preview CSV inputs, then download the imported graph as JSON", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Graph files", exact: true }).click();
  const files = page.getByRole("region", { name: "Graph files" });
  await files.getByRole("combobox", { name: "Format" }).selectOption("csv");
  await files
    .getByRole("combobox", { name: "File encoding" })
    .selectOption("cp1252");
  await files.getByLabel("Edge CSV file").setInputFiles({
    name: "edges.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("From,To,Score\nalpha,beta,0.8\n", "latin1"),
  });
  await files.getByLabel("Node CSV file (optional)").setInputFiles({
    name: "nodes.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "id,label,x,y\nalpha,Müller,0,0\nbeta,Béta,2,1\n",
      "latin1",
    ),
  });
  await files.getByRole("textbox", { name: "Source column" }).fill("From");
  await files.getByRole("textbox", { name: "Target column" }).fill("Unknown");
  await files
    .getByRole("textbox", { name: "Edge weight column" })
    .fill("Score");
  await files.getByRole("button", { name: "Preview import" }).click();
  await expect(
    files.getByRole("list", { name: "File diagnostics" }),
  ).toContainText("Unknown");
  await expect(
    files.getByRole("button", { name: "Use imported graph" }),
  ).toHaveCount(0);

  await files.getByRole("textbox", { name: "Target column" }).fill("To");
  await files.getByRole("button", { name: "Preview import" }).click();
  await expect(page.getByText("File preview", { exact: true })).toBeVisible();
  await expect(
    files.getByRole("button", { name: "Use imported graph" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Data table" }).click();
  await expect(
    page.getByRole("table", { name: "Nodes" }).getByText("Müller"),
  ).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Edges" }).getByText("0.8"),
  ).toBeVisible();
  const screenshot = await page.screenshot({
    path: testInfo.outputPath("csv-preview.png"),
    fullPage: true,
  });
  await testInfo.attach("csv-preview", {
    body: screenshot,
    contentType: "image/png",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = await page.screenshot({
    path: testInfo.outputPath("csv-preview-mobile.png"),
    fullPage: true,
  });
  await testInfo.attach("csv-preview-mobile", {
    body: narrow,
    contentType: "image/png",
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await files.getByRole("button", { name: "Use imported graph" }).click();
  await expect(
    page.getByRole("heading", { name: "Imported graph" }),
  ).toBeVisible();
  await expect(page.getByText(/Unsaved edits/)).toBeVisible();

  await page.getByRole("button", { name: "Graph files", exact: true }).click();
  await files.getByRole("button", { name: "Export", exact: true }).click();
  await files.getByRole("button", { name: "Prepare export" }).click();
  const download = page.waitForEvent("download");
  await files.getByRole("button", { name: "Download graph.json" }).click();
  const artifact = await download;
  expect(artifact.suggestedFilename()).toBe("graph.json");
  const path = await artifact.path();
  if (!path) throw new Error("The browser did not save the export.");
  const graph = JSON.parse(await readFile(path, "utf8")) as GraphOutput;
  expect(graph.nodes.map(({ label }) => label)).toEqual(["Müller", "Béta"]);
  expect(graph.positions.beta).toEqual({ x: 2, y: 1 });
  expect(graph.edges[0].weight).toBe(0.8);

  await files.getByRole("combobox", { name: "Format" }).selectOption("csv");
  await files.getByRole("button", { name: "Prepare export" }).click();
  await expect(
    files.getByRole("list", { name: "File diagnostics" }),
  ).toContainText("Graph name");
  await expect(
    files.getByRole("button", { name: "Download edges.csv" }),
  ).toBeVisible();
  await expect(
    files.getByRole("button", { name: "Download nodes.csv" }),
  ).toBeVisible();
});
