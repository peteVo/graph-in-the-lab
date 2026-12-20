import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the keyboard editor and table pass automated accessibility checks", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  await expect(page.getByRole("button", { name: "Fit graph" })).toBeEnabled();
  for (const view of ["Canvas", "Data table"]) {
    await page.getByRole("button", { name: view, exact: true }).press("Enter");
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect
      .soft(
        result.violations.map((rule) => [
          rule.id,
          rule.nodes.map((n) => [n.target, n.failureSummary]),
        ]),
      )
      .toEqual([]);
  }
});

test("reject cross-origin writes, confirm hiding, and keep imported labels inert", async ({
  page,
  request,
}) => {
  const name = "Privacy fixture";
  const rejected = await request.post("/api/graphs", {
    data: { name },
    headers: { Origin: "https://outside.invalid" },
  });
  expect(rejected.status()).toBe(403);
  const label = "<b>Text from a file</b>";
  const saved = await request.post("/api/graphs", {
    data: { name, nodes: [{ id: "a", label }] },
  });
  expect(saved.ok()).toBeTruthy();
  await page.goto("/");
  const project = page.getByRole("button", { name: /Privacy fixture Rev 1/ });
  const table = page.getByRole("button", { name: "Data table" });
  const { id } = (await saved.json()) as { id: string };
  await page.route(
    `**/api/graphs/${id}`,
    async (route) => {
      await expect(table).toBeDisabled();
      await route.continue();
    },
    { times: 1 },
  );
  await project.click();
  await expect(project).toHaveAttribute("aria-current", "page");
  await expect(table).toBeEnabled();
  await table.press("Enter");
  await expect(table).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: label })).toBeVisible();
  await page
    .getByRole("button", { name: "Project", exact: true })
    .press("Enter");
  const hide = page.getByRole("button", { name: "Hide project" });
  page.once("dialog", (dialog) => dialog.dismiss());
  await hide.press("Enter");
  await expect(project).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await hide.press("Enter");
  await expect(project).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "New graph" })).toBeEnabled();
  await expect(project).toHaveCount(0);
});
