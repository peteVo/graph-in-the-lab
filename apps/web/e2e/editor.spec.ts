import type { GraphRevision } from "@graph-in-the-lab/contracts";
import { expect, test } from "@playwright/test";

test("edit, undo, redo, save and reopen from the keyboard-accessible table", async ({
  page,
  request,
}, testInfo) => {
  await page.goto("/");
  const fresh = page.getByRole("button", { name: "New graph" });
  await expect(fresh).toBeEnabled();
  await fresh.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Untitled graph" }),
  ).toBeVisible();

  const name = page.getByRole("textbox", { name: "Graph name" });
  await name.fill("Editor verification graph");
  await name.press("Enter");
  await page.getByRole("checkbox", { name: "Directed edges" }).check();
  await page.getByRole("checkbox", { name: "Edge weights" }).check();
  const add = page.getByRole("button", { name: "Add node" });
  await add.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  const data = page.getByRole("button", { name: "Data table" });
  await data.focus();
  await page.keyboard.press("Enter");

  const nodes = page.getByRole("table", { name: "Nodes" });
  const first = nodes.getByRole("button", { name: "Node 1" });
  const second = nodes.getByRole("button", { name: "Node 2" });
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  const connect = page.getByRole("button", { name: "Connect", exact: true });
  await connect.focus();
  await page.keyboard.press("Enter");
  await second.focus();
  await page.keyboard.press("Enter");

  const weight = page.getByRole("spinbutton", { name: "Weight" });
  await weight.fill("-0.25");
  await weight.press("Enter");
  const edges = page.getByRole("table", { name: "Edges" });
  await expect(
    edges.getByRole("columnheader", { name: "Source" }),
  ).toBeVisible();
  await expect(
    edges.getByRole("columnheader", { name: "Target" }),
  ).toBeVisible();
  await expect(
    edges.getByRole("cell", { name: "-0.25", exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Delete edge" }).click();
  await expect(edges).toHaveCount(0);
  await data.focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(
    edges.getByRole("cell", { name: "-0.25", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(edges).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(
    edges.getByRole("cell", { name: "-0.25", exact: true }),
  ).toBeVisible();

  const creation = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/graphs",
  );
  await page.getByRole("button", { name: "Save graph" }).click();
  const response = await creation;
  expect(response.status()).toBe(201);
  const snapshot: GraphRevision = await response.json();
  expect(snapshot.graph.edges[0].weight).toBe(-0.25);
  try {
    await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
    await fresh.click();
    const savedGraphs = page.getByRole("navigation", { name: "Saved graphs" });
    await savedGraphs
      .getByRole("button", { name: "Editor verification graph Rev 1" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Editor verification graph" }),
    ).toBeVisible();
    await data.click();
    await expect(nodes.getByRole("button", { name: "Node 2" })).toBeVisible();
    await expect(
      edges.getByRole("cell", { name: "-0.25", exact: true }),
    ).toBeVisible();
    const screenshot = await page.screenshot({
      path: testInfo.outputPath("data-table.png"),
      fullPage: true,
    });
    await testInfo.attach("data-table", {
      body: screenshot,
      contentType: "image/png",
    });
    await page.getByRole("button", { name: "Canvas", exact: true }).click();
    await page.getByRole("button", { name: "Fit graph" }).click();
    const weighted = await page.screenshot({
      path: testInfo.outputPath("weighted-canvas.png"),
    });
    await testInfo.attach("weighted-canvas", {
      body: weighted,
      contentType: "image/png",
    });
  } finally {
    await request.delete(`/api/graphs/${snapshot.id}`, {
      params: { expected_revision: 1 },
    });
  }
});

test("create and drag a canvas node, then undo or redo the new coordinates", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New graph" }).click();
  await expect(page.getByRole("button", { name: "Fit graph" })).toBeEnabled();
  const canvas = page.getByRole("region", { name: "Graph canvas" });
  const x = page.getByRole("spinbutton", { name: "X", exact: true });
  const y = page.getByRole("spinbutton", { name: "Y", exact: true });
  const box = await canvas.boundingBox();
  if (!box) throw new Error("The graph canvas has no viewport.");
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.dblclick(center.x, center.y);
  await expect(x).toBeVisible();
  await expect(y).toBeVisible();
  const initialX = await x.inputValue();
  const initialY = await y.inputValue();
  expect(Number(initialX)).toBeCloseTo(0, 1);
  expect(Number(initialY)).toBeCloseTo(0, 1);
  await canvas.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("0");
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + 55, center.y - 35, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () => Number(await x.inputValue()))
    .toBeGreaterThan(Number(initialX));
  await expect
    .poll(async () => Number(await y.inputValue()))
    .toBeGreaterThan(Number(initialY));
  const moved = await x.inputValue();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(x).toHaveValue(initialX);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(x).toHaveValue(moved);
});

test("the data table remains usable without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (type.startsWith("webgl")) return null;
      return Reflect.apply(getContext, this, [type, ...args]);
    } as typeof getContext;
  });
  await page.goto("/");
  await expect(page.getByText("WebGL is unavailable")).toBeVisible();
  await page.getByRole("button", { name: "Open data table" }).click();
  const nodes = page.getByRole("table", { name: "Nodes" });
  await nodes.getByRole("button", { name: "Maple" }).click();
  await expect(page.getByRole("textbox", { name: "Label" })).toHaveValue(
    "Maple",
  );
});
