import type {
  CreateGraphResponse,
  PreviewGeneratorResponse,
} from "@graph-in-the-lab/contracts";
import { expect, test } from "@playwright/test";

test("preview a seeded graph, compare a repeat, and save it from the editor", async ({
  page,
  request,
}, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  const generator = page.getByRole("region", { name: "Network generator" });
  await generator
    .getByRole("combobox", { name: "Graph family" })
    .selectOption("erdos-renyi-edges");
  await generator
    .getByRole("spinbutton", { name: "Nodes", exact: true })
    .fill("8");
  const edgeCount = generator.getByRole("spinbutton", {
    name: "Edges",
    exact: true,
  });
  await edgeCount.fill("49");
  await generator.getByRole("spinbutton", { name: "Seed" }).fill("172");
  const preview = generator.getByRole("button", { name: "Preview graph" });
  await preview.click();
  await expect(generator.getByRole("alert")).toContainText(
    "8 nodes allow at most 28 edges",
  );
  await expect(
    page.getByRole("heading", { name: "Two communities" }),
  ).toBeVisible();
  await expect(
    generator.getByRole("button", { name: "Use this graph" }),
  ).toHaveCount(0);

  await edgeCount.fill("10");
  async function generate(): Promise<PreviewGeneratorResponse> {
    const pending = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/generators/preview",
    );
    await preview.click();
    const response = await pending;
    expect(response.ok()).toBe(true);
    await expect(
      generator.getByRole("button", { name: "Use this graph" }),
    ).toBeEnabled();
    return (await response.json()) as PreviewGeneratorResponse;
  }
  const first = await generate();
  expect(await generate()).toEqual(first);
  expect(first.attributes.generator_seed).toBe(172);
  expect(first.nodes).toHaveLength(8);
  expect(first.edges).toHaveLength(10);
  await expect(
    page.getByText("Generator preview", { exact: true }),
  ).toBeVisible();
  await expect(
    generator.getByText("Density 35.7%", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Save graph" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Fit graph" })).toBeEnabled();
  const screenshot = await page.screenshot({
    path: testInfo.outputPath("generator-preview.png"),
    fullPage: true,
  });
  await testInfo.attach("generator-preview", {
    body: screenshot,
    contentType: "image/png",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    generator.getByRole("button", { name: "Use this graph" }),
  ).toBeVisible();
  const mobile = await page.screenshot({
    path: testInfo.outputPath("generator-preview-mobile.png"),
    fullPage: true,
  });
  await testInfo.attach("generator-preview-mobile", {
    body: mobile,
    contentType: "image/png",
  });
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.getByRole("button", { name: "Data table" }).click();
  const edgeTable = page.getByRole("table", { name: "Edges" });
  await expect(edgeTable.getByRole("row")).toHaveCount(11);
  await expect(edgeTable.locator("tbody").getByRole("button")).toHaveCount(0);
  await generator.getByRole("button", { name: "Use this graph" }).click();
  await expect(generator).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Erdős–Rényi G(n,m)" }),
  ).toBeVisible();
  await expect(page.getByText(/Unsaved edits/)).toBeVisible();

  const creation = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/graphs",
  );
  await page.getByRole("button", { name: "Save graph" }).click();
  const response = await creation;
  expect(response.status()).toBe(201);
  const stored: CreateGraphResponse = await response.json();
  try {
    expect(stored.graph).toEqual(first);
    await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
  } finally {
    await request.delete(`/api/graphs/${stored.id}`, {
      params: { expected_revision: 1 },
    });
  }
});

test("the data table pages through a dense graph preview", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  const generator = page.getByRole("region", { name: "Network generator" });
  await generator
    .getByRole("combobox", { name: "Graph family" })
    .selectOption("complete");
  await generator
    .getByRole("spinbutton", { name: "Nodes", exact: true })
    .fill("12");
  await generator.getByRole("button", { name: "Preview graph" }).click();
  await expect(
    generator.getByText("Density 100.0%", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Data table" }).click();
  const edges = page.getByRole("table", { name: "Edges" });
  const pages = page.getByRole("group", { name: "Edges table pages" });
  await expect(edges.getByRole("row")).toHaveCount(51);
  await pages.getByRole("button", { name: "Next" }).click();
  await expect(pages).toContainText("Page 2 of 2");
  await expect(edges.getByRole("row")).toHaveCount(17);
  await expect(edges.getByText("e000066")).toBeVisible();
});
