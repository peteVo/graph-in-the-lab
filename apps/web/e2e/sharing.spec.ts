import { expect, test } from "@playwright/test";

test("previews local revision, project, research and backup contents", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/");

  await page.getByRole("button", { name: "New graph" }).click();
  await page.getByLabel("Graph name", { exact: true }).fill("Contents preview");
  await page.getByLabel("Graph name", { exact: true }).press("Enter");
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await page.getByRole("button", { name: "Save graph", exact: true }).click();

  const revision = page.locator('[data-share-contents="revision"]');
  await revision.locator("summary").click();
  await expect(revision).toContainText(
    "Stores this graph snapshot in the local library",
  );
  await expect(revision).toContainText("No file is downloaded or uploaded");

  await page.getByRole("button", { name: "Project", exact: true }).click();
  const project = page.locator('[data-share-contents="project"]');
  await project.locator("summary").click();
  await expect(project).toContainText(
    "every saved graph revision and its saved views",
  );
  await expect(project).toContainText(
    "It excludes drafts, simulation runs, experiments and other projects",
  );

  await page.getByText("Import and backup", { exact: true }).click();
  const backup = page.locator('[data-share-contents="backup"]');
  await backup.locator("summary").click();
  await expect(backup).toContainText("complete local database");
  await expect(backup).toContainText("Keep the backup private");

  await page.getByRole("button", { name: "Experiments", exact: true }).click();
  await page.getByLabel("Experiment name").fill("Sharing contents");
  await page.getByRole("checkbox", { name: "Erdős–Rényi" }).uncheck();
  await page.getByRole("checkbox", { name: "Watts–Strogatz" }).uncheck();
  await page.getByLabel("Repetitions per cell").fill("2");
  await page
    .getByRole("button", { name: "Preview design", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Queue experiment", exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Experiment designer" })
      .getByRole("status"),
  ).toContainText("4 of 4 complete", { timeout: 60000 });
  await page
    .getByRole("button", { name: "Compare results", exact: true })
    .click();
  const research = page.locator('[data-share-contents="research"]');
  await research.locator("summary").click();
  await expect(research).toContainText(
    "Python and notebook reproduction files",
  );
  await expect(research).toContainText("The app does not run its code");
});
