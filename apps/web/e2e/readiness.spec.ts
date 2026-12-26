import { expect, test } from "@playwright/test";
test("explain graph restrictions and identify the acting input", async ({
  page,
  request,
}, info) => {
  const name = "Readiness graph";
  const created = await request.post("/api/graphs", {
    data: {
      name,
      settings: {
        directed: true,
        weighted: true,
        multigraph: true,
        allow_self_loops: true,
      },
      nodes: [{ id: "a" }, { id: "b" }, { id: "c" }],
      edges: [
        { id: "left", source: "a", target: "b", weight: 1 },
        { id: "right", source: "a", target: "b", weight: 3 },
        { id: "loop", source: "b", target: "b", weight: -1 },
      ],
    },
  });
  const { id } = await created.json();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  try {
    await page.goto("/");
    await button(name + " Rev 1").click();
    await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
    await page.getByText("Graph readiness", { exact: true }).click();
    const checks = page.locator(".graph-readiness-body");
    await expect(checks).toContainText("Negative weights exclude Dijkstra");
    await expect(checks).toContainText("No path crosses weak components");
    await expect(checks).toContainText("Use a compatible copy");
    await expect(checks).toContainText("1 · loop");
    await page.screenshot({ path: info.outputPath("readiness.png") });
    await page.getByText("Graph readiness", { exact: true }).click();
    await button("Analytics").click();
    const input = page.locator(".active-input");
    await expect(input).toContainText("Saved revision 1 · Full graph");
    await page.getByLabel("Graph scope").selectOption("visible");
    await expect(input).toContainText("Filtered selection");
    await button("Close analytics").click();
    await button("Add node").click();
    await button("Algorithms").click();
    await expect(input).toContainText("Unsaved draft · Full graph · 4 / 3");
  } finally {
    await request.delete("/api/graphs/" + id, {
      params: { expected_revision: 1 },
    });
  }
});
