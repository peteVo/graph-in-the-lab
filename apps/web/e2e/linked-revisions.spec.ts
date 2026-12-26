import { expect, test } from "@playwright/test";

test("link shared graph selection and zoom across two saved revisions", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New graph" }).click();
  await page
    .getByLabel("Graph name", { exact: true })
    .fill("Linked view fixture");
  await page.getByLabel("Graph name", { exact: true }).press("Enter");
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await expect(page.getByText("Revision 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Project", exact: true }).click();
  await page.getByText("Compare revisions", { exact: true }).click();
  const linked = page.locator("details.linked-revisions");
  await expect(
    linked.getByText("Linked snapshots", { exact: true }),
  ).toBeVisible();
  await linked.locator("summary").click();
  const before = linked.locator('.linked-graph[data-side="before"]');
  const after = linked.locator('.linked-graph[data-side="after"]');
  await expect(before).toBeVisible();
  await expect(after).toBeVisible();
  await expect(before.locator('[role="button"]')).toHaveCount(1);
  await expect(
    after.locator('[role="button"][aria-label^="Added node"]'),
  ).toHaveCount(1);
  const commonNode = before.locator('[role="button"]').first();
  await commonNode.focus();
  await commonNode.press("Enter");
  await expect(
    before.locator('[role="button"][aria-pressed="true"]'),
  ).toHaveCount(1);
  await expect(
    after.locator('[role="button"][aria-pressed="true"]'),
  ).toHaveCount(1);
  await linked.getByRole("button", { name: "Zoom in" }).click();
  await expect(before).toHaveAttribute("data-zoom", "1.2");
  await expect(after).toHaveAttribute("data-zoom", "1.2");
  await linked.getByRole("button", { name: "Pan right" }).click();
  await expect(before).toHaveAttribute("data-pan-x", "16");
  await expect(after).toHaveAttribute("data-pan-x", "16");
  await linked
    .getByText("Inspect additions and removals", { exact: true })
    .click();
  await expect(
    linked.getByRole("heading", { name: "Added nodes" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
});
