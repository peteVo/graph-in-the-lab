import { expect, test } from "@playwright/test";

test("compare saved revisions and branch a named scenario from an earlier snapshot", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New graph" }).click();
  await page
    .getByLabel("Graph name", { exact: true })
    .fill("Revision scenario fixture");
  await page.getByLabel("Graph name", { exact: true }).press("Enter");
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/graphs",
  );
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  const parentId = (await (await saved).json()).id as string;
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await expect(page.getByText("Revision 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Project", exact: true }).click();
  await page.getByText("Compare revisions", { exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Saved revision comparison" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Nodes added (1)" }),
  ).toBeVisible();
  await page
    .getByRole("spinbutton", { name: "Branch from revision" })
    .fill("1");
  await page.getByLabel("Scenario name").fill("Remove bridge");
  await page
    .getByLabel("Rationale")
    .fill("Explore the intervention from the first saved state.");
  await page.getByRole("button", { name: "Create scenario draft" }).click();
  await expect(
    page.getByRole("heading", { name: "Remove bridge" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Project", exact: true }).click();
  const bundleResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith("/bundle"),
  );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export saved project" }).click();
  await download;
  const bundle = (await bundleResponse).json();
  const exported = (await bundle) as {
    revisions: { graph: { attributes: Record<string, unknown> } }[];
  };
  const attributes = exported.revisions[0].graph.attributes;
  expect(attributes.scenario_parent_project_id).toBe(parentId);
  expect(attributes.scenario_parent_revision).toBe(1);
  expect(attributes.scenario_rationale).toBe(
    "Explore the intervention from the first saved state.",
  );
});
